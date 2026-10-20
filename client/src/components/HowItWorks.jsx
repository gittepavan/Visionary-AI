import React from 'react'
import { MousePointerClick, FileEdit, Sparkles } from 'lucide-react'

const steps = [
  {
    step: '01',
    title: 'Choose a tool',
    description: 'Select from our suite of specialized AI tools designed for writing, coding, visual generation, or career acceleration.',
    Icon: MousePointerClick,
  },
  {
    step: '02',
    title: 'Enter your content',
    description: 'Provide a topic, upload an image or document, or describe the exact concept you want to bring to life.',
    Icon: FileEdit,
  },
  {
    step: '03',
    title: 'Generate with AI',
    description: 'Our high-performance Gemini 2.5 and Cloudinary AI engines process your prompt in seconds with precision.',
    Icon: Sparkles,
  },
]

const HowItWorks = () => {
  return (
    <section className="py-20 sm:py-28 bg-slate-50/70 border-t border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-primary text-xs font-semibold uppercase tracking-wider mb-3">
            Workflow
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            How Visionary.ai Works
          </h2>
          <p className="mt-3 text-base text-slate-600 font-normal">
            Go from concept to production-ready output in three effortless steps.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
          {steps.map((item, idx) => (
            <div
              key={idx}
              className="relative bg-white rounded-2xl p-7 sm:p-8 border border-slate-200/80 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <span className="text-3xl font-extrabold text-indigo-100 font-mono">
                    {item.step}
                  </span>
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100/80 flex items-center justify-center text-primary">
                    <item.Icon className="w-6 h-6 stroke-[1.8]" />
                  </div>
                </div>

                <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                  {item.title}
                </h3>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed font-normal">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default HowItWorks
