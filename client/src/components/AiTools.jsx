import React from 'react'
import { AiToolsData } from '../assets/assets'
import { useNavigate } from 'react-router-dom'
import { useClerk, useUser } from '@clerk/clerk-react'
import { ArrowUpRight } from 'lucide-react'

const AiTools = () => {
  const navigate = useNavigate()
  const { user } = useUser()
  const { openSignIn } = useClerk()

  const handleToolClick = (path) => {
    if (user) {
      navigate(path)
    } else {
      openSignIn()
    }
  }

  return (
    <section id="tools" className="py-20 sm:py-28 bg-white border-t border-slate-200/60">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14 sm:mb-20">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-primary text-xs font-semibold uppercase tracking-wider mb-3">
            Productivity Suite
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight">
            Everything you need to create with AI
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed font-normal">
            Harness modern artificial intelligence across your everyday workflows. Write faster, visualize concepts, code effortlessly, and optimize professional documents.
          </p>
        </div>

        {/* 9 Suite Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {AiToolsData.map((tool, index) => (
            <div
              key={index}
              onClick={() => handleToolClick(tool.path)}
              className="group relative bg-white rounded-2xl p-6 sm:p-7 border border-slate-200/80 hover:border-primary/40 hover:shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary transition-transform duration-200 group-hover:scale-105">
                    <tool.Icon className="w-6 h-6 stroke-[1.8]" />
                  </div>
                  <div className="flex items-center gap-2">
                    {tool.isPro && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-indigo-100 text-primary border border-indigo-200">
                        PRO
                      </span>
                    )}
                    <div className="w-8 h-8 rounded-full bg-slate-50 group-hover:bg-primary group-hover:text-white flex items-center justify-center text-slate-400 transition-colors">
                      <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </div>
                  </div>
                </div>

                <h3 className="text-lg font-bold text-slate-900 group-hover:text-primary transition-colors tracking-tight">
                  {tool.title}
                </h3>
                <p className="mt-2 text-sm text-slate-500 leading-relaxed font-normal">
                  {tool.description}
                </p>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                <span className="font-mono text-[11px] text-slate-500">{tool.engine || 'Fast Gemini / CDN Engine'}</span>
                <span className="font-semibold text-primary group-hover:underline">
                  Launch Tool →
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default AiTools
