import React from 'react'
import { Cpu, Zap, Sliders, ShieldCheck, Layers, Database } from 'lucide-react'

const features = [
  {
    title: 'Powerful AI Models',
    description: 'Engineered with Google Gemini 2.5 Flash and specialized vision models for sharp accuracy and coherent results.',
    Icon: Cpu,
  },
  {
    title: 'Fast Generation',
    description: 'Optimized cloud pipelines deliver code, articles, and high-resolution visuals in seconds without throttling.',
    Icon: Zap,
  },
  {
    title: 'Simple, Focused Workflow',
    description: 'Clean single-purpose workspaces designed to eliminate clutter and keep you focused on creation.',
    Icon: Sliders,
  },
  {
    title: 'Enterprise Authentication',
    description: 'End-to-end security powered by Clerk. Your session tokens, API keys, and assets stay strictly private.',
    Icon: ShieldCheck,
  },
  {
    title: 'All-In-One Unified Suite',
    description: 'No need for multiple disparate subscriptions. Access text, visual, and code generation in a single dashboard.',
    Icon: Layers,
  },
  {
    title: 'Serverless Cloud Architecture',
    description: 'Backed by Neon PostgreSQL serverless database and Cloudinary CDN for instant media transformations and zero-latency persistence.',
    Icon: Database,
  },
]

const Features = () => {
  return (
    <section className="py-20 sm:py-28 bg-white border-t border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-primary text-xs font-semibold uppercase tracking-wider mb-3">
            Key Advantages
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Built for speed, reliability, and precision
          </h2>
          <p className="mt-3 text-base text-slate-600 font-normal">
            Everything you need in a modern production-ready SaaS platform.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feat, i) => (
            <div
              key={i}
              className="p-6 sm:p-7 rounded-2xl border border-slate-200/80 bg-white shadow-xs hover:border-indigo-100 hover:shadow-md transition-all duration-200"
            >
              <div className="w-11 h-11 rounded-xl bg-indigo-50 text-primary flex items-center justify-center mb-5 border border-indigo-100">
                <feat.Icon className="w-5 h-5 stroke-[1.8]" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                {feat.title}
              </h3>
              <p className="mt-2 text-sm text-slate-500 leading-relaxed font-normal">
                {feat.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default Features
