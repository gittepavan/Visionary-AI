import React from 'react'

export const EmptyState = ({
  icon: Icon,
  title,
  description,
  action,
  className = '',
}) => {
  return (
    <div
      className={`flex-1 flex flex-col items-center justify-center text-center p-8 min-h-[300px] ${className}`}
    >
      {Icon && (
        <div className="w-14 h-14 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-center text-slate-400 mb-4 shadow-2xs">
          <Icon className="w-7 h-7 stroke-[1.5]" />
        </div>
      )}
      {title && (
        <h4 className="text-base font-semibold text-slate-800 tracking-tight mb-1">
          {title}
        </h4>
      )}
      {description && (
        <p className="text-xs sm:text-sm text-slate-400 max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export default EmptyState
