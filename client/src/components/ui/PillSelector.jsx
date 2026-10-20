import React from 'react'

export const PillSelector = ({
  options = [],
  value,
  onChange,
  label,
  className = '',
  getKey = (item) => (typeof item === 'object' ? item.text || item.value : item),
  getLabel = (item) => (typeof item === 'object' ? item.text || item.label : item),
}) => {
  return (
    <div className={`w-full flex flex-col gap-2 ${className}`}>
      {label && (
        <span className="text-xs font-semibold tracking-wide text-slate-700">
          {label}
        </span>
      )}
      <div className="flex flex-wrap gap-2">
        {options.map((item) => {
          const itemKey = getKey(item)
          const itemLabel = getLabel(item)
          const isSelected =
            typeof value === 'object'
              ? getKey(value) === itemKey
              : value === item || value === itemKey

          return (
            <button
              key={itemKey}
              type="button"
              onClick={() => onChange(item)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-all duration-150 cursor-pointer select-none ${
                isSelected
                  ? 'bg-primary text-white border-primary shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {itemLabel}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default PillSelector
