import Razorpay from "razorpay";
import crypto from "crypto";
import sql from "../configs/db.js";

export const CREDIT_PLANS = [
  {
    id: "free",
    name: "Free Starter",
    tier: "Starter Tier",
    price: 0,
    currency: "INR",
    credits: 10,
    bonusCredits: 0,
    isPopular: false,
    badge: "Free Forever",
    description: "Essential credits to explore Visionary.ai core creation tools.",
    features: [
      "10 Free AI Generation Credits",
      "Access to Core Writing & Code Tools",
      "Standard Gemini 2.5 Flash Processing",
      "Community Showcase & Sharing",
      "Lifetime Account Access"
    ]
  },
  {
    id: "pro_500",
    name: "Pro Creator Pack",
    tier: "Pro Tier",
    price: 499, // ₹499 INR
    currency: "INR",
    credits: 500,
    bonusCredits: 50,
    isPopular: true,
    badge: "⭐ Most Popular",
    description: "Our best value package for serious developers and creators.",
    features: [
      "500 AI Credits (+50 Bonus = 550 Credits)",
      "Unlocks Pro Status & Community Badge",
      "Priority Gemini 2.5 Flash Processing",
      "Full Multi-Step Workflow Automation",
      "Document Intelligence & PDF Knowledge Chat",
      "Full AI Interview Prep & Roadmap Tools",
      "Instant Downloadable Tax Invoice (PDF)"
    ]
  },
  {
    id: "agency_2000",
    name: "Agency & Studio Pack",
    tier: "Agency Tier",
    price: 1499, // ₹1,499 INR
    currency: "INR",
    credits: 2000,
    bonusCredits: 250,
    isPopular: false,
    badge: "Maximum Power",
    description: "Engineered for high-volume agencies, studios, and production workloads.",
    features: [
      "2,000 AI Credits (+250 Bonus = 2,250 Credits)",
      "VIP Priority Queue & Maximum Throughput",
      "Batch Document Analysis & OCR Processing",
      "Unlimited Multi-Step Automated Workflows",
      "Full Community Showcase & Publishing Powers",
      "VIP 24/7 Dedicated Assistance",
      "Instant Downloadable Tax Invoice (PDF)"
    ]
  }
];

const getRazorpayInstance = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw new Error("Razorpay credentials (RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET) are missing.");
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
  });
};

// 1. Get All Active Credit Plans
export const getPlans = async (req, res) => {
  try {
    res.json({
      success: true,
      currency: "INR",
      currencySymbol: "₹",
      plans: CREDIT_PLANS
    });
  } catch (error) {
    console.error("getPlans error:", error);
    res.json({ success: false, message: error.message });
  }
};

// 2. Get User Credit Balance and Current Plan
export const getUserBalance = async (req, res) => {
  try {
    const { userId } = req.auth();
    const user = req.user;

    const [creditRow] = await sql`
      SELECT * FROM user_credits WHERE user_id = ${userId};
    `;

    const plan = req.plan || user?.publicMetadata?.plan || 'free';
    const freeUsage = req.free_usage || 0;

    let balance = 10 - freeUsage;
    if (balance < 0) balance = 0;

    if (creditRow) {
      balance = creditRow.credits_balance;
    } else if (plan === 'premium') {
      balance = 500;
    }

    res.json({
      success: true,
      balance,
      totalPurchased: creditRow?.total_purchased || 0,
      plan,
      freeUsage,
      maxFreeLimit: 10
    });
  } catch (error) {
    console.error("getUserBalance error:", error);
    res.json({ success: false, message: error.message });
  }
};

// 3. Create Razorpay Order
export const createOrder = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { planId } = req.body;

    const plan = CREDIT_PLANS.find((p) => p.id === planId);
    if (!plan) {
      return res.status(400).json({ success: false, message: "Invalid credit plan selected" });
    }

    if (plan.price <= 0) {
      return res.status(400).json({ success: false, message: "The Free Starter tier does not require payment." });
    }

    const user = req.user;
    const userEmail =
      user?.emailAddresses?.[0]?.emailAddress ||
      user?.primaryEmailAddress?.emailAddress ||
      "user@visionary.ai";
    const userName =
      (user?.firstName ? `${user.firstName} ${user.lastName || ""}`.trim() : user?.username) ||
      "Valued Creator";

    const razorpay = getRazorpayInstance();
    const receipt = `rcpt_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const amountInPaise = Math.round(plan.price * 100);
    const totalCredits = plan.credits + (plan.bonusCredits || 0);

    const orderOptions = {
      amount: amountInPaise,
      currency: "INR",
      receipt,
      notes: {
        userId,
        userEmail,
        userName,
        planId: plan.id,
        planName: plan.name,
        credits: totalCredits.toString()
      }
    };

    const order = await razorpay.orders.create(orderOptions);

    // Save pending record in PostgreSQL
    await sql`
      INSERT INTO payments (
        order_id,
        user_id,
        user_email,
        user_name,
        plan_id,
        plan_name,
        amount,
        currency,
        credits,
        status,
        receipt,
        notes
      ) VALUES (
        ${order.id},
        ${userId},
        ${userEmail},
        ${userName},
        ${plan.id},
        ${plan.name},
        ${plan.price},
        'INR',
        ${totalCredits},
        'pending',
        ${receipt},
        ${JSON.stringify({ notes: orderOptions.notes, orderDetails: { amountInPaise } })}::jsonb
      )
      ON CONFLICT (order_id) DO UPDATE SET status = 'pending', updated_at = NOW();
    `;

    res.json({
      success: true,
      order,
      keyId: process.env.RAZORPAY_KEY_ID,
      plan,
      userName,
      userEmail
    });
  } catch (error) {
    console.error("createOrder error:", error);
    res.json({ success: false, message: error.message });
  }
};

// 4. Verify Razorpay Payment Signature
export const verifyPayment = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Missing Razorpay verification payload (order_id, payment_id, or signature)"
      });
    }

    // Cryptographic HMAC SHA256 verification
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expectedSignature !== razorpay_signature) {
      await sql`
        UPDATE payments
        SET status = 'failed', updated_at = NOW()
        WHERE order_id = ${razorpay_order_id} AND user_id = ${userId};
      `;
      return res.status(400).json({
        success: false,
        message: "Cryptographic signature mismatch. Payment could not be validated."
      });
    }

    // Update payment record to completed
    const [payment] = await sql`
      UPDATE payments
      SET payment_id = ${razorpay_payment_id},
          razorpay_signature = ${razorpay_signature},
          status = 'completed',
          updated_at = NOW()
      WHERE order_id = ${razorpay_order_id} AND user_id = ${userId}
      RETURNING *;
    `;

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment record not found for this order ID."
      });
    }

    const creditsToAdd = parseInt(payment.credits, 10);

    // Update user_credits balance in Neon PostgreSQL
    const [userCredit] = await sql`
      INSERT INTO user_credits (user_id, credits_balance, total_purchased, updated_at)
      VALUES (${userId}, 10 + ${creditsToAdd}, ${creditsToAdd}, NOW())
      ON CONFLICT (user_id) DO UPDATE
      SET credits_balance = user_credits.credits_balance + ${creditsToAdd},
          total_purchased = user_credits.total_purchased + ${creditsToAdd},
          updated_at = NOW()
      RETURNING *;
    `;

    // Upgrade user in Clerk metadata
    const userPlanTier = payment.plan_id === 'agency_2000' ? 'agency' : 'premium';
    try {
      const { clerkClient } = await import('@clerk/express');
      await clerkClient.users.updateUserMetadata(userId, {
        publicMetadata: {
          plan: userPlanTier,
          credits: userCredit.credits_balance,
          lastPurchase: new Date().toISOString()
        },
        privateMetadata: {
          plan: userPlanTier,
          credits: userCredit.credits_balance
        }
      });
    } catch (clerkErr) {
      console.warn("Clerk metadata update warning:", clerkErr.message);
    }

    // Log to usage_events audit log
    try {
      await sql`
        INSERT INTO usage_events (user_id, module, operation, status, metadata)
        VALUES (
          ${userId},
          'payment',
          'razorpay_purchase',
          'success',
          ${JSON.stringify({
            orderId: razorpay_order_id,
            paymentId: razorpay_payment_id,
            plan: payment.plan_name,
            amount: payment.amount,
            currency: 'INR',
            credits: creditsToAdd
          })}::jsonb
        );
      `;
    } catch (logErr) {
      console.warn("Audit logging warning:", logErr.message);
    }

    res.json({
      success: true,
      message: `Payment successful! Added ${creditsToAdd} credits to your account.`,
      payment,
      creditsBalance: userCredit.credits_balance
    });
  } catch (error) {
    console.error("verifyPayment error:", error);
    res.json({ success: false, message: error.message });
  }
};

// 5. Get User Payment History (completed, pending, failed)
export const getPaymentHistory = async (req, res) => {
  try {
    const { userId } = req.auth();

    const history = await sql`
      SELECT 
        id,
        order_id,
        payment_id,
        plan_id,
        plan_name,
        amount,
        currency,
        credits,
        status,
        receipt,
        created_at,
        updated_at
      FROM payments
      WHERE user_id = ${userId}
      ORDER BY created_at DESC;
    `;

    res.json({
      success: true,
      history
    });
  } catch (error) {
    console.error("getPaymentHistory error:", error);
    res.json({ success: false, message: error.message });
  }
};

// 6. Get Single Invoice Details
export const getInvoice = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { orderId } = req.params;

    const [invoice] = await sql`
      SELECT * FROM payments
      WHERE order_id = ${orderId} AND user_id = ${userId};
    `;

    if (!invoice) {
      return res.status(404).json({ success: false, message: "Invoice not found" });
    }

    res.json({
      success: true,
      invoice
    });
  } catch (error) {
    console.error("getInvoice error:", error);
    res.json({ success: false, message: error.message });
  }
};
