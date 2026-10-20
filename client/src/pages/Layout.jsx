import React, { useState, useEffect } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { assets } from '../assets/assets'
import { Menu, X, Sparkles, Search, Bell, Shield, ChevronRight, Gem } from 'lucide-react'
import Sidebar from '../components/Sidebar'
import CommandPalette from '../components/CommandPalette'
import { SignIn, UserButton, useUser } from '@clerk/clerk-react'

const routeTitles = {
  '/ai': 'Global Dashboard',
  '/ai/workspace': 'My Workspace & Knowledge',
  '/ai/documents': 'Document Intelligence',
  '/ai/write-article': 'Research & Writing',
  '/ai/quick-code': 'Developer Assistant',
  '/ai/career': 'Career Assistant',
  '/ai/creative-studio': 'Creative Studio',
  '/ai/workflows': 'Workflow Automation',
  '/ai/history': 'Usage & History',
  '/ai/community': 'Community Showcase',
  '/ai/pricing': 'Pricing & Plans',
  '/ai/settings': 'Platform Settings',
  '/ai/admin': 'Admin Dashboard'
}

const Layout = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [sidebar, setSidebar] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const { user } = useUser()

  // Global keyboard shortcut: Ctrl+K / Cmd+K opens Command Palette
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsSearchOpen(prev => !prev)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const currentTitle = routeTitles[location.pathname] || 'Visionary.ai Workspace'

  return user ? (
    <div className="flex flex-col h-screen overflow-hidden bg-[#F8FAFC]">
      {/* Top Application Bar */}
      <nav className="w-full px-4 sm:px-6 h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 flex items-center justify-between shrink-0 z-40">
        <div className="flex items-center gap-3 sm:gap-6">
          <img
            className="cursor-pointer h-7 sm:h-8 w-auto object-contain transition-opacity hover:opacity-85"
            src={assets.logo}
            alt="Visionary.ai"
            onClick={() => navigate('/')}
          />

          {/* Breadcrumb path */}
          <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <span className="hover:text-slate-600 cursor-pointer" onClick={() => navigate('/ai')}>Workspace</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-slate-800 font-semibold">{currentTitle}</span>
          </div>
        </div>

        {/* Center / Right controls */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Quick search shortcut */}
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200/70 border border-slate-200/60 text-xs text-slate-500 transition-all cursor-pointer shadow-2xs"
            title="Search AI tools, documents, and actions (⌘K / Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5 text-indigo-600" />
            <span>Search workspace...</span>
            <kbd className="px-1.5 py-0.5 rounded bg-white text-[10px] text-slate-400 font-mono shadow-2xs border border-slate-200/60">⌘K</kbd>
          </button>

          {/* User Button */}
          <UserButton
            afterSignOutUrl="/"
            appearance={{
              elements: {
                userButtonAvatarBox: 'w-8 h-8 rounded-full ring-1 ring-slate-200'
              }
            }}
          />

          {/* Mobile menu toggle */}
          <button
            onClick={() => setSidebar(!sidebar)}
            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 sm:hidden cursor-pointer"
          >
            {sidebar ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </nav>

      {/* Main Workspace Body */}
      <div className="flex-1 w-full flex overflow-hidden">
        <Sidebar sidebar={sidebar} setSidebar={setSidebar} />
        <main className="flex-1 overflow-hidden bg-[#F8FAFC]">
          <Outlet />
        </main>
      </div>

      {/* Global Command Palette / Search Modal */}
      <CommandPalette isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />
    </div>
  ) : (
    <div className="flex items-center justify-center h-screen bg-[#F8FAFC]">
      <SignIn />
    </div>
  )
}

export default Layout
