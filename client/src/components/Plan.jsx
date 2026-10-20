import React, { useState, useEffect } from 'react'
import { useUser, useClerk, useAuth } from '@clerk/clerk-react'
import {
  Check,
  Sparkles,
  CheckCircle2,
  Coins,
  ShieldCheck,
  FileDown,
  RefreshCw,
  Receipt
} from 'lucide-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import Button from './ui/Button'
import Badge from './ui/Badge'
import { generateInvoicePdf } from '../utils/generateInvoicePdf'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

// Dynamically load Razorpay checkout script
const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true)
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve(true)
    script.onerror = () => resolve(false)
    document.body.appendChild(script)
  })
}

const Plan = () => {
  const { user, isSignedIn } = useUser()
  const { openSignIn } = useClerk()
  const { getToken } = useAuth()

  // State
  const [plans, setPlans] = useState([])
  const [balance, setBalance] = useState(10)
  const [totalPurchased, setTotalPurchased] = useState(0)
  const [userPlan, setUserPlan] = useState('free')
  const [history, setHistory] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [processingPlanId, setProcessingPlanId] = useState(null)
  const [successPayment, setSuccessPayment] = useState(null)

  // Fetch plans, balance, and history
  const fetchBillingData = async () => {
    try {
      // 1. Fetch Plans
      const plansRes = await axios.get('/api/payment/plans')
      if (plansRes.data.success) {
        setPlans(plansRes.data.plans)
      }

      // 2. Fetch User Balance & History if signed in
      if (isSignedIn) {
        const token = await getToken()
        const headers = { Authorization: `Bearer ${token}` }

        const [balRes, histRes] = await Promise.all([
          axios.get('/api/payment/balance', { headers }),
          axios.get('/api/payment/history', { headers })
        ])

        if (balRes.data.success) {
          setBalance(balRes.data.balance)
          setTotalPurchased(balRes.data.totalPurchased || 0)
          setUserPlan(balRes.data.plan || 'free')
        }

        if (histRes.data.success) {
          setHistory(histRes.data.history || [])
        }
      }
    } catch (err) {
      console.error('fetchBillingData error:', err)
    }
  }

  useEffect(() => {
    fetchBillingData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn])

  // Handle Checkout with Razorpay
  const handlePurchasePlan = async (plan) => {
    if (!isSignedIn) {
      toast('Please sign in to purchase AI credits', { icon: '🔐' })
      openSignIn()
      return
    }

    try {
      setProcessingPlanId(plan.id)
      const isLoaded = await loadRazorpayScript()
      if (!isLoaded) {
        toast.error('Failed to connect to Razorpay Gateway. Check your internet connection.')
        return
      }

      const token = await getToken()
      const { data } = await axios.post(
        '/api/payment/create-order',
        { planId: plan.id },
        { headers: { Authorization: `Bearer ${token}` } }
      )

      if (!data.success) {
        toast.error(data.message || 'Could not initiate Razorpay order')
        return
      }

      const { order, keyId, userName, userEmail } = data

      // Razorpay Checkout Configuration
      const options = {
        key: keyId || import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_TnlfdnBEdspM2x',
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'Visionary.ai',
        description: `${plan.name} (${plan.credits + (plan.bonusCredits || 0)} AI Credits)`,
        image: 'https://cdn-icons-png.flaticon.com/512/8649/8649607.png',
        order_id: order.id,
        prefill: {
          name: userName,
          email: userEmail
        },
        theme: {
          color: '#4f46e5'
        },
        handler: async function (response) {
          try {
            toast.loading('Verifying Razorpay transaction...', { id: 'verify-toast' })
            const verifyRes = await axios.post(
              '/api/payment/verify-payment',
              {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature
              },
              { headers: { Authorization: `Bearer ${token}` } }
            )

            toast.dismiss('verify-toast')

            if (verifyRes.data.success) {
              toast.success(`Payment verified! ${verifyRes.data.creditsBalance} credits now available.`)
              setBalance(verifyRes.data.creditsBalance)
              setSuccessPayment(verifyRes.data.payment)
              if (user?.reload) await user.reload()
              fetchBillingData()
            } else {
              toast.error(verifyRes.data.message || 'Signature verification failed')
            }
          } catch (err) {
            toast.dismiss('verify-toast')
            toast.error('Verification error: ' + err.message)
          }
        },
        modal: {
          ondismiss: function () {
            toast('Payment checkout closed', { icon: 'ℹ️' })
            fetchBillingData() // Updates pending record status
          }
        }
      }

      const rzpInstance = new window.Razorpay(options)
      rzpInstance.on('payment.failed', function (resp) {
        toast.error(`Payment failed: ${resp.error?.description || 'Transaction unsuccessful'}`)
        fetchBillingData()
      })
      rzpInstance.open()
    } catch (err) {
      toast.error('Payment initialization error: ' + err.message)
    } finally {
      setProcessingPlanId(null)
    }
  }

  // Handle Download Invoice PDF
  const handleDownloadInvoice = (item) => {
    generateInvoicePdf(item, {
      fullName: user?.fullName,
      firstName: user?.firstName,
      email: user?.emailAddresses?.[0]?.emailAddress
    })
  }

  return (
    <section id="pricing" className="py-6 sm:py-10 bg-transparent">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Clean Header */}
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-primary text-xs font-semibold">
            <Coins className="w-3.5 h-3.5 text-primary" /> Simple, Credit-Based Pricing
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Pay only for what you use
          </h2>
          <p className="text-sm text-slate-500 font-normal">
            One-time credit packs with instant access. No recurring subscriptions, credits never expire.
          </p>
        </div>

        {/* Sleek User Balance Bar */}
        {isSignedIn && (
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs px-5 py-3 max-w-2xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary shrink-0">
                <Coins className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                  Available Balance
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xl font-extrabold text-slate-900">{balance}</span>
                  <span className="text-xs font-semibold px-2 py-0.2 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Credits
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span className="hidden sm:inline-block font-medium text-slate-600 capitalize">
                {userPlan === 'premium' ? 'Pro Tier' : 'Free Starter'}
              </span>
              <span className="hidden sm:inline-block text-slate-300">•</span>
              <button
                onClick={fetchBillingData}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                title="Refresh balance"
              >
                <RefreshCw className="w-3 h-3" /> Refresh
              </button>
            </div>
          </div>
        )}

        {/* 3 Focused Plan Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 max-w-5xl mx-auto items-stretch">
          {/* 1. Free Starter */}
          <div className="p-6 sm:p-7 bg-white rounded-3xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <Badge variant="neutral" size="sm">Free</Badge>
                <span className="text-xs text-slate-400 font-medium">Free Forever</span>
              </div>

              <h3 className="text-xl font-bold text-slate-900 tracking-tight">Free Starter</h3>
              <p className="text-xs text-slate-500 mt-1">
                Explore Visionary.ai core creation tools.
              </p>

              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">₹0</span>
                <span className="text-xs text-slate-400 font-normal">/ lifetime</span>
              </div>

              <div className="my-4 py-2 px-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center gap-2 text-xs font-bold text-slate-700">
                <Coins className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>10 Starter Credits</span>
              </div>

              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600 mt-4">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>10 free AI generation credits</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Access to core writing & code tools</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Fast Gemini AI processing</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>No credit card required</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100">
              <Button
                variant="outline"
                size="md"
                disabled={isSignedIn && userPlan === 'free'}
                className="w-full justify-center text-xs sm:text-sm font-semibold"
                onClick={() => (!isSignedIn ? openSignIn() : toast.success('You have Free Starter access!'))}
              >
                {isSignedIn && userPlan === 'free' ? '✓ Current Plan' : 'Get Started Free'}
              </Button>
            </div>
          </div>

          {/* 2. Pro Creator Pack (₹499) - MOST POPULAR */}
          <div className="p-6 sm:p-7 bg-white rounded-3xl border-2 border-primary shadow-lg ring-2 ring-primary/10 transition-all flex flex-col justify-between relative">
            <div className="absolute -top-3 right-6">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-3 py-0.5 text-white bg-primary rounded-full shadow-xs">
                <Sparkles className="w-3 h-3" /> Most Popular
              </span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Badge variant="primary" size="sm">Pro Tier</Badge>
                <span className="text-xs text-primary font-bold">+50 Bonus</span>
              </div>

              <h3 className="text-xl font-bold text-slate-900 tracking-tight">Pro Creator Pack</h3>
              <p className="text-xs text-slate-500 mt-1">
                Best value for active creators and developers.
              </p>

              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">₹499</span>
                <span className="text-xs text-slate-400 font-normal">one-time</span>
              </div>

              <div className="my-4 py-2 px-3 bg-indigo-50 rounded-xl border border-indigo-200 flex items-center justify-between text-xs font-bold text-primary">
                <span className="flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-primary shrink-0" />
                  550 AI Credits
                </span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-extrabold">
                  +50 BONUS
                </span>
              </div>

              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600 mt-4">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold text-slate-900">550 total credits included</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Unlocks all AI modules & tools</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Priority generation speed</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Downloadable PDF tax invoices</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100">
              <Button
                variant="primary"
                size="md"
                className="w-full justify-center text-xs sm:text-sm font-bold shadow-sm bg-primary hover:bg-primary/95"
                rightIcon={<Sparkles className="w-3.5 h-3.5" />}
                loading={processingPlanId === 'pro_500'}
                onClick={() => handlePurchasePlan(plans.find((p) => p.id === 'pro_500') || { id: 'pro_500', name: 'Pro Creator Pack', price: 499, credits: 500, bonusCredits: 50 })}
              >
                Buy 550 Credits (₹499)
              </Button>
            </div>
          </div>

          {/* 3. Agency Studio (₹1,499) */}
          <div className="p-6 sm:p-7 bg-white rounded-3xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <Badge variant="neutral" size="sm">Agency</Badge>
                <span className="text-xs text-slate-600 font-semibold">+250 Bonus</span>
              </div>

              <h3 className="text-xl font-bold text-slate-900 tracking-tight">Agency Studio</h3>
              <p className="text-xs text-slate-500 mt-1">
                High-volume processing for power users and teams.
              </p>

              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">₹1,499</span>
                <span className="text-xs text-slate-400 font-normal">one-time</span>
              </div>

              <div className="my-4 py-2 px-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs font-bold text-slate-800">
                <span className="flex items-center gap-1.5">
                  <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  2,250 AI Credits
                </span>
                <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-extrabold">
                  +250 BONUS
                </span>
              </div>

              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-600 mt-4">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold text-slate-900">2,250 total credits included</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Highest priority queue speed</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Batch OCR & workflow automation</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Priority 24/7 support & invoices</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100">
              <Button
                variant="outline"
                size="md"
                className="w-full justify-center text-xs sm:text-sm font-semibold hover:bg-slate-50"
                loading={processingPlanId === 'agency_2000'}
                onClick={() => handlePurchasePlan(plans.find((p) => p.id === 'agency_2000') || { id: 'agency_2000', name: 'Agency Studio Pack', price: 1499, credits: 2000, bonusCredits: 250 })}
              >
                Buy 2,250 Credits (₹1,499)
              </Button>
            </div>
          </div>
        </div>

        {/* Clean Trust & Security Strip */}
        <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-8 text-xs text-slate-500 pt-1">
          <div className="flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Secure Razorpay Checkout (UPI, Cards, NetBanking)</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium">
            <Check className="w-4 h-4 text-emerald-600" />
            <span>Credits Never Expire</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium">
            <Receipt className="w-4 h-4 text-emerald-600" />
            <span>Instant PDF Tax Invoices</span>
          </div>
        </div>

        {/* SECTION: Billing & Payment History */}
        {isSignedIn && history.length > 0 && (
          <div className="space-y-3 pt-6 border-t border-slate-200/80 max-w-5xl mx-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-primary" /> Payment History
                </h3>
                <p className="text-xs text-slate-400">
                  Past credit purchases and downloadable tax receipts.
                </p>
              </div>
              <button
                onClick={fetchBillingData}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> Refresh
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="py-2.5 px-4">Date</th>
                      <th className="py-2.5 px-4">Package</th>
                      <th className="py-2.5 px-4">Credits</th>
                      <th className="py-2.5 px-4">Amount</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4 text-right">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {history.map((item, idx) => {
                      const isCompleted = item.status === 'completed'
                      const isPending = item.status === 'pending'
                      return (
                        <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                          <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                            {new Date(item.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric'
                            })}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                            {item.plan_name}
                          </td>
                          <td className="py-3 px-4 font-semibold text-primary">
                            +{item.credits}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">
                            ₹{Number(item.amount).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4">
                            {isCompleted && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                Completed
                              </span>
                            )}
                            {isPending && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                                Pending
                              </span>
                            )}
                            {!isCompleted && !isPending && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                                Failed
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {isCompleted ? (
                              <button
                                onClick={() => handleDownloadInvoice(item)}
                                className="inline-flex items-center gap-1 text-xs px-2 py-1 text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200 transition-all font-medium cursor-pointer"
                                title="Download Tax Invoice PDF"
                              >
                                <FileDown className="w-3.5 h-3.5" />
                                <span>PDF</span>
                              </button>
                            ) : (
                              <span className="text-slate-400 italic">N/A</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Payment Success & Instant Invoice Download */}
        {successPayment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-2xs animate-fade-in">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-200 space-y-5 text-center">
              <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto shadow-sm">
                <CheckCircle2 className="w-9 h-9" />
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  Transaction Verified
                </span>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-2">Payment Successful!</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Thank you! Your account has been credited and upgraded via Razorpay.
                </p>
              </div>

              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 text-left space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Package Purchased:</span>
                  <span className="font-bold text-slate-800">{successPayment.plan_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Credits Added:</span>
                  <span className="font-bold text-primary">+{successPayment.credits} Credits</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Amount Paid:</span>
                  <span className="font-bold text-slate-900">₹{Number(successPayment.amount).toLocaleString('en-IN')} (INR)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment ID:</span>
                  <span className="font-mono text-slate-600 truncate max-w-[170px]">{successPayment.payment_id}</span>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <Button
                  variant="primary"
                  size="md"
                  className="w-full justify-center text-xs font-bold"
                  leftIcon={<FileDown className="w-4 h-4" />}
                  onClick={() => handleDownloadInvoice(successPayment)}
                >
                  Download Official Tax Invoice (PDF)
                </Button>

                <Button
                  variant="outline"
                  size="md"
                  className="w-full justify-center text-xs font-semibold"
                  onClick={() => setSuccessPayment(null)}
                >
                  Continue to Workspace
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

export default Plan
