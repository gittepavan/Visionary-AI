import React, { useState } from 'react'
import { X, ShieldCheck, Lock, CreditCard, Sparkles, CheckCircle2, Loader2, ArrowRight } from 'lucide-react'
import { useAuth, useUser } from '@clerk/clerk-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import Button from './ui/Button'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const PaymentModal = ({ isOpen, onClose, onSuccess }) => {
  const { user } = useUser()
  const { getToken } = useAuth()

  const [cardName, setCardName] = useState(user?.fullName || 'John Doe')
  const [cardNumber, setCardNumber] = useState('')
  const [expiry, setExpiry] = useState('')
  const [cvv, setCvv] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  if (!isOpen) return null

  // Format Card Number with space every 4 digits
  const handleCardNumberChange = (e) => {
    let val = e.target.value.replace(/\D/g, '').substring(0, 16)
    val = val.replace(/(\d{4})(?=\d)/g, '$1 ')
    setCardNumber(val)
  }

  // Format Expiry as MM/YY
  const handleExpiryChange = (e) => {
    let val = e.target.value.replace(/\D/g, '').substring(0, 4)
    if (val.length >= 3) {
      val = `${val.substring(0, 2)}/${val.substring(2, 4)}`
    }
    setExpiry(val)
  }

  // Fill test card details
  const handleAutoFillDemo = () => {
    setCardName(user?.fullName || 'Pavan Gitte')
    setCardNumber('4242 4242 4242 4242')
    setExpiry('12/28')
    setCvv('123')
    toast.success('Test Debit Card details applied!')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    const rawNum = cardNumber.replace(/\s/g, '')
    if (rawNum.length < 15) {
      toast.error('Please enter a valid card number (or click Auto-fill Test Card)')
      return
    }

    if (expiry.length < 5) {
      toast.error('Please enter a valid expiry date (MM/YY)')
      return
    }

    if (cvv.length < 3) {
      toast.error('Please enter a 3-digit CVV')
      return
    }

    try {
      setLoading(true)
      const token = await getToken()

      const { data } = await axios.post(
        '/api/user/upgrade-plan',
        { plan: 'premium' },
        { headers: { Authorization: `Bearer ${token}` } }
      )

      if (data.success) {
        // Reload Clerk user session so publicMetadata updates
        if (user?.reload) {
          await user.reload()
        }
        setSuccess(true)
        toast.success('Payment authorized! Welcome to Pro!')
        if (onSuccess) onSuccess()
      } else {
        toast.error(data.message || 'Payment processing failed')
      }
    } catch (error) {
      toast.error(error.message || 'Payment failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-2xs animate-fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden">
        {/* Top Header */}
        <div className="p-6 pb-4 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">
                Secure Checkout
              </h3>
              <p className="text-xs text-slate-500">256-Bit SSL Encrypted Sandbox</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {success ? (
          /* Payment Success State */
          <div className="p-8 text-center space-y-6">
            <div className="w-16 h-16 rounded-3xl bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-9 h-9 stroke-[2.2]" />
            </div>

            <div className="space-y-2">
              <h4 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                Payment Authorized! 🎉
              </h4>
              <p className="text-sm text-slate-500 max-w-xs mx-auto leading-relaxed">
                Your account has been upgraded to <strong className="text-slate-800">Visionary.ai Pro</strong>. All tool usage limits are now unlimited.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 text-left space-y-2 text-xs text-slate-600">
              <div className="flex justify-between font-semibold text-slate-900">
                <span>Plan:</span>
                <span className="text-primary">Visionary Pro (Monthly)</span>
              </div>
              <div className="flex justify-between">
                <span>Amount:</span>
                <span>$19.00 / month</span>
              </div>
              <div className="flex justify-between">
                <span>Status:</span>
                <span className="text-emerald-600 font-semibold">Active • Unlimited</span>
              </div>
            </div>

            <Button
              variant="primary"
              size="lg"
              className="w-full justify-center"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={() => {
                onClose()
                window.location.reload()
              }}
            >
              Start Creating with Pro
            </Button>
          </div>
        ) : (
          /* Checkout Form */
          <div className="p-6 sm:p-7 space-y-5">
            {/* Interactive Virtual Card Preview */}
            <div className="relative rounded-2xl bg-gradient-to-tr from-slate-900 via-indigo-950 to-indigo-900 text-white p-5 sm:p-6 shadow-md border border-slate-700/50">
              <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-2">
                  {/* EMV Chip */}
                  <div className="w-9 h-7 rounded bg-amber-300/80 border border-amber-400 flex items-center justify-center shadow-2xs">
                    <div className="w-6 h-4 border border-amber-500/50 rounded-xs"></div>
                  </div>
                  {/* Contactless symbol */}
                  <div className="text-slate-400 text-xs font-mono font-bold tracking-widest pl-1">
                    )))
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                    Debit Card
                  </span>
                </div>
              </div>

              {/* Formatted Number Display */}
              <div className="font-mono text-lg sm:text-xl font-bold tracking-widest text-slate-100 mb-4 select-none">
                {cardNumber || '•••• •••• •••• ••••'}
              </div>

              <div className="flex justify-between items-end text-xs">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Cardholder
                  </span>
                  <span className="font-semibold text-slate-200 tracking-wide uppercase truncate max-w-[180px] block">
                    {cardName || 'YOUR NAME'}
                  </span>
                </div>

                <div className="text-right">
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                    Expires
                  </span>
                  <span className="font-semibold text-slate-200 font-mono tracking-wider">
                    {expiry || 'MM/YY'}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Demo Auto-fill Pill */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-indigo-50/80 border border-indigo-100/90 text-xs">
              <div className="flex items-center gap-2 text-slate-700">
                <Sparkles className="w-4 h-4 text-primary shrink-0" />
                <span className="font-medium">Sandbox Mode:</span>
                <span className="text-slate-500 hidden sm:inline">Use test debit card</span>
              </div>
              <button
                type="button"
                onClick={handleAutoFillDemo}
                className="text-xs font-bold text-primary hover:text-primary-hover hover:underline cursor-pointer"
              >
                Auto-fill Test Card →
              </button>
            </div>

            {/* Card Details Inputs */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Cardholder Name
                </label>
                <input
                  type="text"
                  placeholder="Cardholder Name"
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white text-sm text-slate-900 rounded-xl border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none font-medium"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  Card Number
                </label>
                <div className="relative flex items-center">
                  <CreditCard className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="4242 4242 4242 4242"
                    value={cardNumber}
                    onChange={handleCardNumberChange}
                    maxLength={19}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-white text-sm text-slate-900 rounded-xl border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none font-mono font-medium"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Expiration Date
                  </label>
                  <input
                    type="text"
                    placeholder="MM/YY"
                    value={expiry}
                    onChange={handleExpiryChange}
                    maxLength={5}
                    className="w-full px-3.5 py-2.5 bg-white text-sm text-slate-900 rounded-xl border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none font-mono font-medium text-center"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Security Code (CVV)
                  </label>
                  <input
                    type="password"
                    placeholder="123"
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').substring(0, 4))}
                    maxLength={4}
                    className="w-full px-3.5 py-2.5 bg-white text-sm text-slate-900 rounded-xl border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none font-mono font-medium text-center"
                    required
                  />
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={loading}
                  className="w-full justify-center shadow-md font-semibold"
                >
                  Pay $19.00 & Upgrade to Premium
                </Button>
              </div>
            </form>

            <div className="flex items-center justify-center gap-2 text-xs text-slate-400 pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Instant activation • Cancel anytime from your account</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default PaymentModal
