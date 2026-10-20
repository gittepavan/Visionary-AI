import React from 'react'
import { Sparkles, Loader2 } from 'lucide-react'

export const LoadingIndicator = ({
  message = 'Processing with AI...',
  subtext = 'This usually takes a few seconds.',
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center p-8 min-h-[260px] animate-fade-in ${className}`}
    >
      <div className="relative mb-5">
        <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary shadow-xs">
          <Sparkles className="w-6 h-6 animate-pulse text-primary" />
        </div>
        <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white shadow-xs border border-slate-200 flex items-center justify-center">
          <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />
        </div>
      </div>
      <h4 className="text-sm sm:text-base font-semibold text-slate-800 tracking-tight">
        {message}
      </h4>
      {subtext && (
        <p className="text-xs text-slate-400 mt-1 max-w-xs">{subtext}</p>
      )}
    </div>
  )
}

export default LoadingIndicator
