import React, { useState, useEffect, useRef } from 'react'
import { assets } from '../assets/assets'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  ArrowRight,
  LayoutDashboard,
  Menu,
  X,
  Sparkles,
  ChevronDown,
  Coins,
  Search,
  Palette,
  FileText,
  Code2,
  Briefcase,
  Zap,
  Layers,
  Compass,
  FileSpreadsheet
} from 'lucide-react'
import { useClerk, UserButton, useUser, useAuth } from '@clerk/clerk-react'
import axios from 'axios'
import Button from './ui/Button'
import CommandPalette from './CommandPalette'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

// AI Tools Catalog for Mega Menu
const AI_MODULES = [
  {
    title: 'Creative Studio',
    desc: 'Image Gen, HD BG & Object Removal',
    path: '/ai/creative-studio',
    icon: Palette,
    color: 'text-pink-600 bg-pink-50 border-pink-100'
  },
  {
    title: 'Research & Writing',
    desc: 'Deep analytical articles & summarizer',
    path: '/ai/write-article',
    icon: FileText,
    color: 'text-indigo-600 bg-indigo-50 border-indigo-100'
  },
  {
    title: 'Developer Assistant',
    desc: 'Code generation, refactoring & tests',
    path: '/ai/quick-code',
    icon: Code2,
    color: 'text-purple-600 bg-purple-50 border-purple-100'
  },
  {
    title: 'Career Assistant PRO',
    desc: 'ATS resume review & AI mock interview',
    path: '/ai/career',
    icon: Briefcase,
    color: 'text-emerald-600 bg-emerald-50 border-emerald-100'
  },
  {
    title: 'Document Intelligence',
    desc: 'Multi-file OCR & interactive PDF chat',
    path: '/ai/documents',
    icon: FileSpreadsheet,
    color: 'text-blue-600 bg-blue-50 border-blue-100'
  },
  {
    title: 'Workflow Automation',
    desc: 'Autonomous multi-step AI pipelines',
    path: '/ai/workflows',
    icon: Zap,
    color: 'text-amber-600 bg-amber-50 border-amber-100'
  }
]

const Navbar = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useUser()
  const { openSignIn } = useClerk()
  const { getToken } = useAuth()

  // State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [toolsDropdownOpen, setToolsDropdownOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [credits, setCredits] = useState(null)
  const dropdownRef = useRef(null)

  const isHome = location.pathname === '/'

  // Fetch user credit balance
  useEffect(() => {
    let isMounted = true

    const fetchBalance = async () => {
      if (!user) return
      try {
        const token = await getToken()
        if (!token) return
        const { data } = await axios.get('/api/payment/balance', {
          headers: { Authorization: `Bearer ${token}` }
        })
        if (isMounted && data.success) {
          setCredits(data.balance)
        }
      } catch (err) {
        // Fallback gracefully
        if (isMounted && user?.publicMetadata?.credits) {
          setCredits(user.publicMetadata.credits)
        }
      }
    }

    fetchBalance()
    return () => {
      isMounted = false
    }
  }, [user, getToken])

  // Global Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setToolsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleNavClick = (href, route) => {
    setMobileMenuOpen(false)
    setToolsDropdownOpen(false)
    if (isHome && href.startsWith('#')) {
      const element = document.querySelector(href)
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }
    navigate(route || '/')
  }

  const handleToolClick = (toolPath) => {
    setToolsDropdownOpen(false)
    setMobileMenuOpen(false)
    if (!user) {
      openSignIn()
      return
    }
    navigate(toolPath)
  }

  return (
    <>
      <nav className="sticky top-0 left-0 right-0 z-50 backdrop-blur-xl bg-white/85 border-b border-slate-200/80 transition-all shadow-[0_2px_15px_-4px_rgba(0,0,0,0.03)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* 1. Brand Logo & Status Indicator */}
          <div className="flex items-center gap-3">
            <img
              src={assets.logo}
              alt="Visionary.ai Logo"
              className="h-7 sm:h-8 w-auto cursor-pointer object-contain transition-transform hover:scale-102"
              onClick={() => navigate('/')}
            />
            <div className="hidden sm:flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-100/90 border border-slate-200/80 text-[11px] font-semibold text-slate-600">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>v2.5</span>
            </div>
          </div>

          {/* 2. Desktop Navigation Center Menu */}
          <div className="hidden md:flex items-center gap-1">
            <button
              onClick={() => handleNavClick('#hero', '/')}
              className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-xl transition-colors cursor-pointer"
            >
              Home
            </button>

            {/* AI Tools Mega Dropdown */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setToolsDropdownOpen(!toolsDropdownOpen)}
                onMouseEnter={() => setToolsDropdownOpen(true)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-xl transition-all cursor-pointer ${
                  toolsDropdownOpen
                    ? 'text-primary bg-indigo-50/80 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
              >
                <span>AI Tools</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    toolsDropdownOpen ? 'rotate-180 text-primary' : 'text-slate-400'
                  }`}
                />
              </button>

              {/* Floating Mega Menu */}
              {toolsDropdownOpen && (
                <div
                  onMouseLeave={() => setToolsDropdownOpen(false)}
                  className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-[540px] bg-white/95 backdrop-blur-2xl rounded-2xl border border-slate-200/90 shadow-2xl p-4 z-50 animate-fade-in"
                >
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Visionary.ai Core Suites
                    </span>
                    <span className="text-[11px] font-medium text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                      Powered by Gemini 2.5
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {AI_MODULES.map((module, idx) => {
                      const Icon = module.icon
                      return (
                        <div
                          key={idx}
                          onClick={() => handleToolClick(module.path)}
                          className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-all cursor-pointer group border border-transparent hover:border-slate-200/70"
                        >
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${module.color} transition-transform group-hover:scale-105`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="overflow-hidden">
                            <h4 className="text-xs font-bold text-slate-900 group-hover:text-primary transition-colors truncate">
                              {module.title}
                            </h4>
                            <p className="text-[11px] text-slate-500 leading-tight line-clamp-1 mt-0.5">
                              {module.desc}
                            </p>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between px-1">
                    <span className="text-xs text-slate-500">
                      {user ? '10+ Free creation tools available' : 'Sign in to access all tools'}
                    </span>
                    <button
                      onClick={() => {
                        setToolsDropdownOpen(false)
                        navigate(user ? '/ai' : '/#tools')
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-indigo-800 transition-colors cursor-pointer"
                    >
                      <span>Open Workspace</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => handleNavClick('#community', user ? '/ai/community' : '/#community')}
              className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5"
            >
              <span>Community</span>
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
            </button>

            <button
              onClick={() => handleNavClick('#pricing', '/#pricing')}
              className="px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 rounded-xl transition-colors cursor-pointer"
            >
              Pricing
            </button>
          </div>

          {/* 3. Quick Search Trigger (⌘K) */}
          <div className="hidden lg:flex items-center">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-100/80 hover:bg-slate-200/60 border border-slate-200/70 text-xs text-slate-500 hover:text-slate-800 transition-all cursor-pointer shadow-2xs"
              title="Quick search tools & documents (⌘K / Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-indigo-600" />
              <span>Search...</span>
              <kbd className="px-1.5 py-0.5 rounded bg-white text-[10px] font-mono text-slate-400 border border-slate-200 shadow-2xs">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* 4. Right Actions (Live Credits, Dashboard & User Avatar) */}
          <div className="hidden md:flex items-center gap-2.5">
            {user ? (
              <>
                {/* Live Credit Chip */}
                <button
                  onClick={() => navigate('/ai/pricing')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50/80 hover:bg-indigo-100/80 border border-indigo-200/80 text-xs font-bold text-primary transition-all shadow-2xs cursor-pointer group"
                  title="Available AI Credits. Click to top up."
                >
                  <Coins className="w-3.5 h-3.5 text-primary group-hover:scale-110 transition-transform" />
                  <span>{credits !== null ? credits : '...'}</span>
                  <span className="text-[10px] font-semibold text-indigo-700 hidden sm:inline">Credits</span>
                  <span className="w-3.5 h-3.5 rounded-full bg-indigo-200/80 text-primary text-[10px] flex items-center justify-center font-black ml-0.5 leading-none group-hover:bg-primary group-hover:text-white transition-colors">
                    +
                  </span>
                </button>

                {/* Dashboard Button */}
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<LayoutDashboard className="w-3.5 h-3.5" />}
                  onClick={() => navigate('/ai')}
                  className="shadow-sm font-semibold text-xs py-1.5"
                >
                  Dashboard
                </Button>

                {/* User Avatar */}
                <UserButton
                  afterSignOutUrl="/"
                  appearance={{
                    elements: {
                      userButtonAvatarBox: 'w-8 h-8 rounded-full ring-2 ring-slate-200 shadow-2xs'
                    }
                  }}
                />
              </>
            ) : (
              <>
                <button
                  onClick={openSignIn}
                  className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 transition-colors cursor-pointer"
                >
                  Sign In
                </button>
                <Button
                  variant="primary"
                  size="sm"
                  rightIcon={<Sparkles className="w-3.5 h-3.5" />}
                  onClick={openSignIn}
                  className="shadow-sm font-semibold text-xs py-1.5"
                >
                  Get Started Free
                </Button>
              </>
            )}
          </div>

          {/* 5. Mobile Hamburger Button */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 -mr-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl md:hidden transition-colors cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* 6. Mobile Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-slate-200 bg-white/95 backdrop-blur-xl px-5 pt-3 pb-6 space-y-4 animate-fade-in">
            {/* Mobile Search */}
            <button
              onClick={() => {
                setMobileMenuOpen(false)
                setIsSearchOpen(true)
              }}
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500"
            >
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-slate-400" />
                <span>Search tools & documents...</span>
              </div>
              <kbd className="px-1.5 py-0.5 rounded bg-white text-[10px] font-mono text-slate-400 border border-slate-200">
                ⌘K
              </kbd>
            </button>

            {/* Mobile Nav Links */}
            <div className="flex flex-col space-y-1">
              <button
                onClick={() => handleNavClick('#hero', '/')}
                className="px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 rounded-xl"
              >
                Home
              </button>
              <button
                onClick={() => handleNavClick('#tools', user ? '/ai' : '/#tools')}
                className="px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 rounded-xl flex items-center justify-between"
              >
                <span>AI Tools</span>
                <span className="text-[10px] bg-indigo-50 text-primary font-bold px-2 py-0.5 rounded-full border border-indigo-100">
                  6 Suites
                </span>
              </button>
              <button
                onClick={() => handleNavClick('#community', user ? '/ai/community' : '/#community')}
                className="px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 rounded-xl"
              >
                Community Showcase
              </button>
              <button
                onClick={() => handleNavClick('#pricing', '/#pricing')}
                className="px-3 py-2 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50 rounded-xl"
              >
                Pricing & Credit Packs
              </button>
            </div>

            {/* Mobile AI Tools Quick Grid */}
            <div className="pt-2 border-t border-slate-100">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block px-1 mb-2">
                Quick Tool Launch
              </span>
              <div className="grid grid-cols-2 gap-2">
                {AI_MODULES.slice(0, 4).map((mod, i) => {
                  const Icon = mod.icon
                  return (
                    <button
                      key={i}
                      onClick={() => handleToolClick(mod.path)}
                      className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-100 text-left hover:bg-slate-100"
                    >
                      <Icon className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span className="text-xs font-semibold text-slate-800 truncate">{mod.title}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Mobile Footer CTAs */}
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
              {user ? (
                <>
                  <div className="flex items-center justify-between p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100">
                    <div className="flex items-center gap-2">
                      <Coins className="w-4 h-4 text-primary" />
                      <span className="text-xs font-bold text-slate-900">
                        {credits !== null ? credits : '...'} Credits
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        setMobileMenuOpen(false)
                        navigate('/ai/pricing')
                      }}
                      className="text-xs font-bold text-primary hover:underline"
                    >
                      Top Up +
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <Button
                      variant="primary"
                      size="md"
                      className="w-full justify-center text-xs font-bold"
                      leftIcon={<LayoutDashboard className="w-4 h-4" />}
                      onClick={() => {
                        setMobileMenuOpen(false)
                        navigate('/ai')
                      }}
                    >
                      Go to Dashboard
                    </Button>
                    <UserButton afterSignOutUrl="/" />
                  </div>
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false)
                      openSignIn()
                    }}
                    className="w-full py-2.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-xl border border-slate-200 cursor-pointer"
                  >
                    Sign In
                  </button>
                  <Button
                    variant="primary"
                    size="md"
                    className="w-full justify-center text-xs font-bold"
                    rightIcon={<Sparkles className="w-4 h-4" />}
                    onClick={() => {
                      setMobileMenuOpen(false)
                      openSignIn()
                    }}
                  >
                    Get Started Free
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Global Command Palette Triggered from Navbar */}
      <CommandPalette isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </>
  )
}

export default Navbar
