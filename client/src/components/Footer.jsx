import React from 'react'
import { assets } from '../assets/assets'
import { useNavigate } from 'react-router-dom'
import { Sparkles, ShieldCheck } from 'lucide-react'

const Footer = () => {
  const navigate = useNavigate()

  return (
    <footer className="w-full bg-white border-t border-slate-200/80 text-slate-600 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 lg:gap-12">
          {/* Brand Column */}
          <div className="md:col-span-1 space-y-4">
            <img
              alt="Visionary.ai Logo"
              className="h-8 w-auto object-contain cursor-pointer"
              src={assets.logo}
              onClick={() => navigate('/')}
            />
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-xs">
              All-in-one AI productivity platform for creative generation, research & writing, developer assistance, and career acceleration.
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Enterprise Grade Security</span>
            </div>
          </div>

          {/* AI Tools */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3 sm:mb-4">
              AI Tools
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <button
                  onClick={() => navigate('/ai/creative-studio')}
                  className="hover:text-primary transition-colors cursor-pointer text-left"
                >
                  Creative Studio
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/ai/write-article')}
                  className="hover:text-primary transition-colors cursor-pointer text-left"
                >
                  Research & Writing
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/ai/quick-code')}
                  className="hover:text-primary transition-colors cursor-pointer text-left"
                >
                  Developer Assistant
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/ai/career')}
                  className="hover:text-primary transition-colors cursor-pointer text-left inline-flex items-center gap-1.5"
                >
                  <span>Career Assistant</span>
                  <span className="text-[9px] font-extrabold uppercase px-1 py-0.2 rounded bg-indigo-100 text-primary">
                    PRO
                  </span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/ai/documents')}
                  className="hover:text-primary transition-colors cursor-pointer text-left"
                >
                  Document Intelligence
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/ai/workflows')}
                  className="hover:text-primary transition-colors cursor-pointer text-left inline-flex items-center gap-1.5"
                >
                  <span>AI Workflows</span>
                  <span className="text-[9px] font-extrabold uppercase px-1 py-0.2 rounded bg-indigo-100 text-primary">
                    PRO
                  </span>
                </button>
              </li>
            </ul>
          </div>

          {/* Platform */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3 sm:mb-4">
              Platform
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm">
              <li>
                <button
                  onClick={() => navigate('/ai')}
                  className="hover:text-primary transition-colors cursor-pointer text-left"
                >
                  Workspace Dashboard
                </button>
              </li>
              <li>
                <button
                  onClick={() => navigate('/ai/community')}
                  className="hover:text-primary transition-colors cursor-pointer text-left"
                >
                  Community Showcase
                </button>
              </li>
              <li>
                <a
                  href="#pricing"
                  className="hover:text-primary transition-colors cursor-pointer text-left block"
                >
                  Pricing & Plans
                </a>
              </li>
              <li>
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60 mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                  Systems Operational
                </span>
              </li>
            </ul>
          </div>

          {/* Trust & Highlights */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-3 sm:mb-4">
              Technology
            </h4>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              Powered by Google Gemini 2.5 Flash, Cloudinary CDN, and Clerk Authentication for high speed and reliability.
            </p>
            <div className="pt-2">
              <button
                onClick={() => navigate('/ai')}
                className="inline-flex items-center gap-2 text-xs font-semibold text-primary hover:text-primary-hover transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Launch Application Workspace
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-slate-100 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© 2026 Visionary.ai. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <span className="hover:text-slate-600 transition-colors cursor-pointer">Privacy Policy</span>
            <span className="hover:text-slate-600 transition-colors cursor-pointer">Terms of Service</span>
            <span className="hover:text-slate-600 transition-colors cursor-pointer">Security</span>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer
