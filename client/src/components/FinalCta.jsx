import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Sparkles } from 'lucide-react'
import { useClerk, useUser } from '@clerk/clerk-react'
import Button from './ui/Button'

const FinalCta = () => {
  const navigate = useNavigate()
  const { user } = useUser()
  const { openSignIn } = useClerk()

  const handleAction = () => {
    if (user) {
      navigate('/ai')
    } else {
      openSignIn()
    }
  }

  return (
    <section className="py-20 sm:py-28 bg-slate-50/80 border-t border-slate-200/60">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl bg-indigo-900 text-white p-8 sm:p-14 overflow-hidden shadow-xl text-center">
          {/* Subtle background glow */}
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 rounded-full bg-primary-600/30 blur-3xl pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-80 h-80 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none"></div>

          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-xs text-indigo-200 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-indigo-300" />
              <span>Start in less than 30 seconds</span>
            </div>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
              Ready to elevate your creative workflow?
            </h2>

            <p className="text-indigo-200 text-base sm:text-lg leading-relaxed font-normal">
              Join creators, engineers, and professionals building the future with Visionary.ai tools.
            </p>

            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button
                size="lg"
                variant="primary"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={handleAction}
                className="w-full sm:w-auto bg-white text-indigo-900 hover:bg-slate-100 hover:text-indigo-950 px-8 py-3.5"
              >
                Start Creating Free
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default FinalCta
