import { clerkClient } from "@clerk/express";
import sql from "../configs/db.js";

// Parse configured administrator emails from environment (never hardcoded)
export const getConfiguredAdminEmails = () => {
    const raw = process.env.ADMIN_EMAIL || "";
    return raw
        .split(",")
        .map((email) => email.toLowerCase().trim())
        .filter(Boolean);
};

export const extractUserEmails = (user) => {
    return (user?.emailAddresses || [])
        .map((e) => (typeof e === "string" ? e : e.emailAddress || "").toLowerCase().trim())
        .filter(Boolean);
};

export const isUserConfiguredAdminEmail = (user) => {
    const adminEmails = getConfiguredAdminEmails();
    if (adminEmails.length === 0) return false;
    const userEmails = extractUserEmails(user);
    return userEmails.some((email) => adminEmails.includes(email));
};

export const hasVerifiedAdminRole = (user) => {
    return user?.privateMetadata?.role === "admin" || user?.publicMetadata?.role === "admin";
};

// Helper to deduct credits atomically from user's balance
export const deductUserCredits = async (userId, cost = 1) => {
    try {
        const numericCost = Math.max(0, parseInt(cost, 10) || 0);
        if (numericCost === 0) {
            const [row] = await sql`
                SELECT credits_balance FROM user_credits WHERE user_id = ${userId};
            `;
            return row?.credits_balance ?? 0;
        }

        const [updated] = await sql`
            UPDATE user_credits
            SET credits_balance = credits_balance - ${numericCost},
                updated_at = NOW()
            WHERE user_id = ${userId} AND credits_balance >= ${numericCost}
            RETURNING credits_balance;
        `;

        let newBalance;
        if (updated) {
            newBalance = updated.credits_balance;
        } else {
            const [fallbackUpdated] = await sql`
                UPDATE user_credits
                SET credits_balance = GREATEST(0, credits_balance - ${numericCost}),
                    updated_at = NOW()
                WHERE user_id = ${userId}
                RETURNING credits_balance;
            `;
            newBalance = fallbackUpdated?.credits_balance ?? 0;
        }

        // Sync with Clerk metadata in background
        clerkClient.users.updateUserMetadata(userId, {
            publicMetadata: { credits: newBalance },
            privateMetadata: { credits: newBalance }
        }).catch(() => {});

        return newBalance;
    } catch (err) {
        console.error("deductUserCredits error:", err.message);
        return 0;
    }
};

// Main Authentication Middleware
export const auth = async (req, res, next) => {
    try {
        const { userId, has } = await req.auth();
        if (!userId) {
            return res.json({ success: false, message: "Unauthorized access" });
        }

        const user = await clerkClient.users.getUser(userId);

        // Fetch or initialize credit ledger from PostgreSQL
        let creditRow;
        try {
            const rows = await sql`
                SELECT * FROM user_credits WHERE user_id = ${userId};
            `;
            if (rows.length > 0) {
                creditRow = rows[0];
            } else {
                const inserted = await sql`
                    INSERT INTO user_credits (user_id, credits_balance, total_purchased, updated_at)
                    VALUES (${userId}, 10, 0, NOW())
                    ON CONFLICT (user_id) DO UPDATE SET updated_at = NOW()
                    RETURNING *;
                `;
                creditRow = inserted[0];
            }
        } catch (dbErr) {
            console.warn("User credits DB retrieval warning:", dbErr.message);
            creditRow = { credits_balance: 10, total_purchased: 0 };
        }

        const isPro = (await has({ plan: 'premium' })) || 
                      user?.publicMetadata?.plan === 'premium' || 
                      user?.publicMetadata?.plan === 'pro' || 
                      user?.privateMetadata?.plan === 'premium' || 
                      (creditRow?.total_purchased || 0) > 0;

        const isAgency = user?.publicMetadata?.plan === 'agency' || 
                         (creditRow?.credits_balance || 0) > 1500;

        const plan = isAgency ? 'agency' : isPro ? 'premium' : 'free';

        req.plan = plan;
        req.user = user;
        req.credits_balance = creditRow?.credits_balance ?? 10;
        req.free_usage = Math.max(0, 10 - req.credits_balance);

        next();
    } catch (error) {
        console.error("Auth middleware error:", error);
        res.json({ success: false, message: error.message || "Authentication failed" });
    }
};

// Middleware to enforce Plan and Credit requirements
export const requireFeatureAccess = ({ requiredPlan = 'free', creditCost = 1 } = {}) => {
    return async (req, res, next) => {
        try {
            const userPlan = req.plan || 'free';
            const userCredits = req.credits_balance ?? 0;

            // 1. Check Plan requirement
            if (requiredPlan === 'premium' && userPlan === 'free') {
                return res.json({
                    success: false,
                    requiresUpgrade: true,
                    message: "This advanced feature is exclusive to Pro and Agency plans. Please upgrade your plan on the Pricing page to unlock it."
                });
            }

            if (requiredPlan === 'agency' && userPlan !== 'agency') {
                return res.json({
                    success: false,
                    requiresUpgrade: true,
                    message: "This enterprise feature requires an Agency Studio plan."
                });
            }

            // 2. Check Credit balance
            if (userCredits < creditCost) {
                return res.json({
                    success: false,
                    outOfCredits: true,
                    message: `Insufficient credits (${userCredits} available, ${creditCost} required). Please top up credits on the Pricing page to continue.`,
                    credits: userCredits,
                    required: creditCost
                });
            }

            next();
        } catch (err) {
            console.error("requireFeatureAccess error:", err);
            res.json({ success: false, message: err.message });
        }
    };
};

export const adminAuth = async (req, res, next) => {
    try {
        const { userId } = await req.auth();
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized: Sign in required" });
        }

        const user = await clerkClient.users.getUser(userId);
        const isConfiguredAdmin = isUserConfiguredAdminEmail(user);
        const hasAdminRole = hasVerifiedAdminRole(user);

        if (!hasAdminRole && !isConfiguredAdmin) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: Administrator privileges are required."
            });
        }

        // Auto-sync admin role to Clerk metadata if matched via ADMIN_EMAIL
        if (isConfiguredAdmin && (user?.publicMetadata?.role !== 'admin' || user?.privateMetadata?.role !== 'admin')) {
            clerkClient.users.updateUserMetadata(userId, {
                publicMetadata: {
                    ...(user.publicMetadata || {}),
                    role: 'admin'
                },
                privateMetadata: {
                    ...(user.privateMetadata || {}),
                    role: 'admin'
                }
            }).catch(err => console.warn("Clerk admin role sync notice:", err.message));
        }

        req.adminUser = user;
        next();
    } catch (error) {
        console.error("adminAuth error:", error.message);
        res.status(403).json({ success: false, message: "Admin authorization failed" });
    }
};