import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Sparkles,
  Wand2,
  Shield,
  Zap,
  CheckCircle2,
  Copy,
  Check,
  Image as ImageIcon,
  FileText,
  Code2,
  FileCheck,
  Lock,
  Coins,
  Clock,
  ShieldCheck,
  SquarePen,
  Briefcase,
} from 'lucide-react'
import { useClerk, useUser } from '@clerk/clerk-react'
import Button from './ui/Button'
import { assets } from '../assets/assets'

const Hero = () => {
  const navigate = useNavigate()
  const { user } = useUser()
  const { openSignIn } = useClerk()

  const [activeTab, setActiveTab] = useState('image')
  const [selectedStyle, setSelectedStyle] = useState('Realistic')
  const [copiedPrompt, setCopiedPrompt] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)

  const handlePrimaryAction = () => {
    if (user) {
      navigate('/ai')
    } else {
      openSignIn()
    }
  }

  const handleExplore = () => {
    const el = document.getElementById('tools')
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' })
    } else {
      navigate('/ai')
    }
  }

  const handleCopyPrompt = (text) => {
    navigator.clipboard?.writeText(text.replace(/^"|"$/g, ''))
    setCopiedPrompt(true)
    setTimeout(() => setCopiedPrompt(false), 2000)
  }

  const handleSimulateGenerate = () => {
    setIsGenerating(true)
    setTimeout(() => setIsGenerating(false), 800)
  }

  const tabConfigs = {
    image: {
      name: 'Creative Studio',
      shortName: 'Creative',
      icon: Sparkles,
      tag: 'Creative Studio',
      prompt: '"Cyberpunk city street at dusk, neon reflections, 8k cinematic shot"',
      styles: ['Realistic', 'Cinematic 8K', 'Cyberpunk', 'Digital Art'],
      badge: 'High Quality 768px',
      time: 'Execution: 1.2s',
      path: '/ai/creative-studio',
      cta: 'Open Creative Studio →',
    },
    article: {
      name: 'Research & Writing',
      shortName: 'Writing',
      icon: SquarePen,
      tag: 'Research & Writing',
      prompt: '"Write an executive analysis on Autonomous AI Agents and the future of engineering"',
      styles: ['Authoritative', 'Technical', 'Conversational', 'SEO Ready'],
      badge: '890 Words • 3m Read',
      time: 'Execution: 1.4s',
      path: '/ai/write-article',
      cta: 'Open Research & Writing →',
    },
    code: {
      name: 'Developer Assistant',
      shortName: 'Developer',
      icon: Code2,
      tag: 'Developer Assistant',
      prompt: '"Create an async PostgreSQL connection pool with automatic retry backoff in Node.js"',
      styles: ['TypeScript', 'Node.js', 'Python', 'React Hook'],
      badge: 'TypeScript • 0 Errors',
      time: 'Execution: 0.9s',
      path: '/ai/quick-code',
      cta: 'Open Developer Assistant →',
    },
    career: {
      name: 'Career Assistant',
      shortName: 'Career',
      icon: Briefcase,
      tag: 'Career Assistant PRO',
      isPro: true,
      prompt: '"Analyze Senior Software Engineer resume against Staff AI Engineer requirements"',
      styles: ['FAANG Standard', 'Executive', 'Startup Tech'],
      badge: 'ATS Score 96%',
      time: 'Execution: 1.6s',
      path: '/ai/career',
      cta: 'Launch Career Assistant →',
    },
    docs: {
      name: 'Document Intelligence',
      shortName: 'Documents',
      icon: FileText,
      tag: 'Document Intelligence',
      prompt: '"Analyze quarterly financial report and extract risk factors and operating margin trends"',
      styles: ['Key Insights', 'Executive Brief', 'Deep Q&A'],
      badge: 'RAG Search • PDF Ready',
      time: 'Execution: 1.1s',
      path: '/ai/documents',
      cta: 'Open Document Intelligence →',
    },
  }

  const current = tabConfigs[activeTab] || tabConfigs.image

  return (
    <section id="hero" className="relative pt-32 pb-20 sm:pt-40 sm:pb-28 overflow-hidden bg-slate-50/60">
      {/* Subtle background ambient mesh */}
      <div className="absolute inset-0 pointer-events-none -z-10 flex items-center justify-center">
        <div className="w-[600px] h-[350px] bg-indigo-100/50 rounded-full blur-3xl opacity-70 -translate-y-12"></div>
        <div className="w-[400px] h-[300px] bg-purple-100/40 rounded-full blur-3xl opacity-60 translate-x-32"></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        {/* Release Pill Badge */}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200/90 shadow-2xs mb-6 sm:mb-8 animate-fade-in">
          <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse"></span>
          <span className="text-xs font-semibold text-slate-700">Next-Gen AI Platform</span>
          <span className="text-slate-300">|</span>
          <span className="text-xs text-slate-500 font-medium hidden sm:inline">Google Gemini & Cloudinary Powered</span>
        </div>

        {/* Main Hero Headline */}
        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-slate-900 leading-[1.12] max-w-4xl mx-auto">
          Create smarter with <span className="text-primary inline-block">Visionary AI.</span>
        </h1>

        {/* Subtitle */}
        <p className="mt-5 sm:mt-6 text-base sm:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed font-normal">
          An all-in-one productivity suite built for modern creators. Generate high-impact articles, clean code snippets, studio-quality images, and job-ready resumes in seconds.
        </p>

        {/* Action Buttons */}
        <div className="mt-8 sm:mt-10 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
          <Button
            size="lg"
            variant="primary"
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={handlePrimaryAction}
            className="w-full sm:w-auto px-8"
          >
            Start Creating Free
          </Button>

          <Button
            size="lg"
            variant="outline"
            leftIcon={<Wand2 className="w-4 h-4 text-slate-500" />}
            onClick={handleExplore}
            className="w-full sm:w-auto px-8"
          >
            Explore AI Tools
          </Button>
        </div>

        {/* Trust Badges - Credit Based Platform Guarantees */}
        <div className="mt-10 sm:mt-12 flex flex-wrap items-center justify-center gap-3 sm:gap-4 text-xs sm:text-sm text-slate-600 font-medium">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/90 shadow-2xs">
            <Coins className="w-4 h-4 text-indigo-600 shrink-0" />
            <span className="font-semibold text-slate-800">10 Free Credits</span>
            <span className="text-slate-400 text-xs hidden sm:inline">• On Signup</span>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/90 shadow-2xs">
            <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-semibold text-slate-800">Credits Never Expire</span>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/90 shadow-2xs">
            <Zap className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="font-semibold text-slate-800">Instant Gemini 2.5 Processing</span>
          </div>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200/90 shadow-2xs">
            <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
            <span className="font-semibold text-slate-800">No Credit Card Required</span>
          </div>
        </div>

        {/* Sleek Interactive Studio Showcase Deck (Replaces Fake Browser Window) */}
        <div className="mt-14 sm:mt-16 max-w-5xl mx-auto">
          {/* Floating Category Navigation Pill Bar */}
          <div className="flex items-center justify-center mb-6">
            <div className="inline-flex items-center gap-1.5 p-1.5 rounded-2xl bg-white border border-slate-200/90 shadow-lg shadow-slate-200/50 overflow-x-auto max-w-full">
              {Object.entries(tabConfigs).map(([key, config]) => {
                const IconComponent = config.icon
                const isActive = activeTab === key
                return (
                  <button
                    key={key}
                    onClick={() => {
                      setActiveTab(key)
                      setSelectedStyle(config.styles[0])
                    }}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-primary text-white shadow-md shadow-indigo-500/20 scale-[1.02]'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                    }`}
                  >
                    <IconComponent className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                    <span>{config.name}</span>
                    {config.isPro && (
                      <span className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md ${
                        isActive ? 'bg-white/20 text-white' : 'bg-indigo-100 text-primary border border-indigo-200'
                      }`}>
                        PRO
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Studio Stage Canvas Container */}
          <div className="relative rounded-3xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-200/60 overflow-hidden text-left transition-all">
            {/* Stage Top Bar */}
            <div className="px-5 sm:px-7 py-3.5 bg-slate-50/90 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary">
                  {React.createElement(current.icon, { className: 'w-4 h-4' })}
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span>{current.name}</span>
                    {current.isPro && (
                      <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-indigo-100 text-primary">
                        PRO SUITE
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 font-medium">
                    {current.tag} • Google Gemini 2.5 Flash
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-medium text-slate-600 shadow-2xs">
                  <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>{current.time}</span>
                </div>
                <button
                  onClick={() => navigate(current.path)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer active:scale-95"
                >
                  <span>Launch Tool</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Interactive Canvas Body */}
            <div className="p-5 sm:p-7 bg-slate-50/40">
              {/* CREATIVE STUDIO VIEW */}
              {activeTab === 'image' && (
                <div className="space-y-4">
                  <div className="relative group rounded-2xl overflow-hidden border border-slate-200/80 bg-slate-950 aspect-16/9 sm:aspect-21/9 shadow-inner">
                    <img
                      src={assets.cyberpunk_preview}
                      alt="Cyberpunk city street neon AI generated render"
                      className="w-full h-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    {/* Top Badges */}
                    <div className="absolute top-4 left-4 flex items-center gap-2">
                      <div className="px-3 py-1 rounded-full bg-slate-900/80 backdrop-blur-md text-xs font-medium text-white border border-white/20 flex items-center gap-1.5 shadow-md">
                        <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Studio Render Generated</span>
                      </div>
                      <div className="px-2.5 py-1 rounded-full bg-emerald-500/80 backdrop-blur-md text-[11px] font-semibold text-white border border-white/20">
                        8K UHD • Cloudinary CDN
                      </div>
                    </div>
                    {/* Bottom Prompt Overlay Card */}
                    <div className="absolute bottom-4 left-4 right-4 p-3.5 rounded-xl bg-slate-900/85 backdrop-blur-md border border-white/15 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
                      <div className="space-y-1">
                        <div className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Active Prompt</div>
                        <p className="text-xs sm:text-sm font-mono text-slate-200 line-clamp-1">{current.prompt}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleCopyPrompt(current.prompt)}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {copiedPrompt ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedPrompt ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          onClick={() => navigate(current.path)}
                          className="px-3 py-1 rounded-lg bg-primary hover:bg-indigo-700 text-xs font-semibold text-white transition-colors cursor-pointer"
                        >
                          Open Studio →
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Preset Style Selector Chips */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Preset Styles:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {current.styles.map((style) => (
                          <button
                            key={style}
                            onClick={() => setSelectedStyle(style)}
                            className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                              selectedStyle === style
                                ? 'bg-primary text-white shadow-xs font-semibold'
                                : 'bg-white hover:bg-slate-100 text-slate-600 border border-slate-200/80'
                            }`}
                          >
                            {style}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="text-xs text-slate-400 font-mono">1024 × 576 Aspect Ratio</div>
                  </div>
                </div>
              )}

              {/* ARTICLE WRITER VIEW */}
              {activeTab === 'article' && (
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-indigo-100 text-primary uppercase">
                        EDITORIAL READY
                      </span>
                      <span className="text-xs text-slate-500 font-mono">890 Words • 3 min read</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {current.styles.map((s) => (
                        <button
                          key={s}
                          onClick={() => setSelectedStyle(s)}
                          className={`px-2.5 py-0.5 rounded text-xs transition-colors cursor-pointer ${
                            selectedStyle === s
                              ? 'bg-primary text-white font-semibold'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                      The Autonomous Agent Revolution: Redefining Software Engineering in 2026
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      AI is shifting from passive autocompletion to proactive, goal-oriented autonomous agent pipelines. In modern engineering teams, autonomous multi-agent systems now orchestrate architecture planning, self-healing test suites, and continuous deployment workflows with zero friction.
                    </p>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 border-t border-slate-100">
                    <div className="flex flex-wrap gap-2">
                      <span className="px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-slate-700">✓ Multi-Agent Orchestration</span>
                      <span className="px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-slate-700">✓ Automated Markdown Outline</span>
                      <span className="px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200 text-slate-700">✓ SEO Optimized Headers</span>
                    </div>
                    <button
                      onClick={() => navigate(current.path)}
                      className="text-primary font-semibold hover:underline flex items-center gap-1"
                    >
                      Open Research & Writing →
                    </button>
                  </div>
                </div>
              )}

              {/* QUICK CODE VIEW */}
              {activeTab === 'code' && (
                <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5 font-mono text-xs shadow-xl space-y-3">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800 text-slate-400">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-emerald-400"></div>
                      <span className="text-slate-200 font-semibold">dbPoolManager.ts</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-indigo-400">TypeScript 5.4</span>
                    </div>
                    <span className="text-emerald-400 text-[11px] font-sans font-medium flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> 0 Compiler Errors
                    </span>
                  </div>

                  <pre className="text-slate-300 leading-relaxed whitespace-pre-wrap text-[11px] sm:text-xs">
                    <span className="text-purple-400">import</span> &#123; Pool, PoolConfig &#125; <span className="text-purple-400">from</span> <span className="text-emerald-300">'pg'</span>;<br/>
                    <br/>
                    <span className="text-slate-500">// Initialize Neon PostgreSQL connection pool with auto-reconnect</span><br/>
                    <span className="text-blue-400">const</span> poolConfig: PoolConfig = &#123;<br/>
                    &nbsp;&nbsp;connectionString: process.env.DATABASE_URL,<br/>
                    &nbsp;&nbsp;ssl: &#123; rejectUnauthorized: <span className="text-amber-400">false</span> &#125;,<br/>
                    &nbsp;&nbsp;max: <span className="text-amber-400">20</span>, idleTimeoutMillis: <span className="text-amber-400">30000</span><br/>
                    &#125;;<br/>
                    <br/>
                    <span className="text-blue-400">export const</span> db = <span className="text-purple-400">new</span> Pool(poolConfig);
                  </pre>

                  <div className="pt-2 flex items-center justify-between border-t border-slate-800 text-slate-400 font-sans text-xs">
                    <span>Generated in <strong>0.9s</strong> via Gemini 2.5 Flash</span>
                    <button
                      onClick={() => navigate(current.path)}
                      className="text-indigo-400 hover:text-indigo-300 font-semibold"
                    >
                      Open Developer Assistant →
                    </button>
                  </div>
                </div>
              )}

              {/* CAREER SUITE PRO VIEW */}
              {activeTab === 'career' && (
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-4 border-b border-slate-100">
                    <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 text-center flex flex-col items-center justify-center">
                      <div className="text-xs text-slate-500 font-semibold uppercase tracking-wider mb-1">ATS Match Score</div>
                      <div className="text-3xl font-extrabold text-primary flex items-baseline gap-1">
                        96<span className="text-sm font-normal text-slate-400">/ 100</span>
                      </div>
                      <span className="mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        Top 5% Candidate
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 sm:col-span-2">
                      <div className="text-xs font-bold text-slate-800 uppercase tracking-wide">Target Role Comparison:</div>
                      <div className="text-xs text-slate-600">Staff AI Engineer @ Top Tech / FAANG Standard</div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-700">✓ System Architecture</span>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-700">✓ React & Node.js</span>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-700">✓ Vector RAG Pipelines</span>
                        <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] text-slate-700">✓ Cloud PostgreSQL</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
                    <div>
                      💡 <strong>AI Career Tip:</strong> Highlight quantification metrics in your recent production deployments for +4% ATS boost.
                    </div>
                    <button
                      onClick={() => navigate(current.path)}
                      className="text-primary font-semibold hover:underline flex items-center gap-1"
                    >
                      Open Career Assistant PRO →
                    </button>
                  </div>
                </div>
              )}

              {/* DOCUMENT AI VIEW */}
              {activeTab === 'docs' && (
                <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-indigo-100 text-primary uppercase">
                        RAG PDF VECTOR SEARCH
                      </span>
                      <span className="text-xs text-slate-500 font-mono">Q3-Earnings-Report.pdf • 24 Pages</span>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      99.4% Semantic Accuracy
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-800">Verified Strategic Findings:</div>
                    <ul className="text-xs sm:text-sm text-slate-600 space-y-1.5 leading-relaxed">
                      <li className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold">•</span>
                        <span>Gross margins expanded by <strong>240 bps YoY</strong> driven by cloud serverless efficiency.</span>
                      </li>
                      <li className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold">•</span>
                        <span>Enterprise customer retention climbed to <strong>118% NRR</strong> with zero recorded security incidents.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">Verified Citations:</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[11px] text-slate-700">Page 4 (Sec 2.1)</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[11px] text-slate-700">Page 11 (Margins)</span>
                    </div>
                    <button
                      onClick={() => navigate(current.path)}
                      className="text-primary font-semibold hover:underline flex items-center gap-1"
                    >
                      Open Document Intelligence →
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
