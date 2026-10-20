import React, { useEffect, useState } from 'react'
import { Protect, useClerk, useUser, useAuth } from '@clerk/clerk-react'
import {
  House,
  FolderOpen,
  FileText,
  SquarePen,
  Code2,
  Briefcase,
  Sparkles,
  Zap,
  Clock,
  Users,
  Gem,
  Settings as SettingsIcon,
  ShieldCheck,
  LogOut,
  Coins
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import Badge from './ui/Badge'
import axios from 'axios'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const primaryNav = [
  { to: '/ai', label: 'Dashboard', Icon: House },
  { to: '/ai/workspace', label: 'My Workspace', Icon: FolderOpen },
  { to: '/ai/documents', label: 'Document Intelligence', Icon: FileText },
  { to: '/ai/write-article', label: 'Research & Writing', Icon: SquarePen },
  { to: '/ai/quick-code', label: 'Developer Assistant', Icon: Code2 },
  { to: '/ai/career', label: 'Career Assistant', Icon: Briefcase, isPro: true },
  { to: '/ai/creative-studio', label: 'Creative Studio', Icon: Sparkles },
  { to: '/ai/workflows', label: 'AI Workflows', Icon: Zap, isPro: true },
  { to: '/ai/history', label: 'Usage & History', Icon: Clock },
]

const secondaryNav = [
  { to: '/ai/community', label: 'Community', Icon: Users },
  { to: '/ai/pricing', label: 'Pricing & Plans', Icon: Gem },
  { to: '/ai/settings', label: 'Settings', Icon: SettingsIcon },
  { to: '/ai/admin', label: 'Admin Dashboard', Icon: ShieldCheck, adminOnly: true },
]

const Sidebar = ({ sidebar, setSidebar }) => {
  const { user, isSignedIn } = useUser()
  const { signOut, openUserProfile } = useClerk()
  const { getToken } = useAuth()

  const [credits, setCredits] = useState(null)
  const [planTier, setPlanTier] = useState('free')

  useEffect(() => {
    let isMounted = true
    const fetchBalance = async () => {
      if (!isSignedIn) return
      try {
        const token = await getToken()
        const { data } = await axios.get('/api/payment/balance', {
          headers: { Authorization: `Bearer ${token}` }
        })
        if (data.success && isMounted) {
          setCredits(data.balance)
          setPlanTier(data.plan || 'free')
        }
      } catch (err) {
        // Fallback to user metadata
        if (isMounted) {
          const metaPlan = user?.publicMetadata?.plan || 'free'
          setPlanTier(metaPlan)
          setCredits(metaPlan === 'premium' ? 500 : 10)
        }
      }
    }

    fetchBalance()
    return () => { isMounted = false }
  }, [isSignedIn, getToken, user])

  const adminEmail = (import.meta.env.VITE_ADMIN_EMAIL || 'gittepavan443@gmail.com').toLowerCase().trim()
  const userEmails = (user?.emailAddresses || []).map(e => (typeof e === 'string' ? e : e.emailAddress || '').toLowerCase().trim())
  const isAdmin = userEmails.includes(adminEmail)
  const visibleSecondaryNav = secondaryNav.filter(item => !item.adminOnly || isAdmin)

  return (
    <aside
      className={`fixed sm:static top-16 bottom-0 left-0 z-50 sm:z-auto w-64 bg-white border-r border-slate-200/80 flex flex-col justify-between transition-transform duration-200 ease-in-out ${
        sidebar ? 'translate-x-0' : '-translate-x-full sm:translate-x-0'
      }`}
    >
      {/* Navigation List */}
      <div className="flex-1 py-5 px-3 overflow-y-auto space-y-5">
        <div>
          <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Productivity Suite
          </p>
          <nav className="space-y-1">
            {primaryNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/ai'}
                onClick={() => setSidebar(false)}
                className={({ isActive }) =>
                  `group flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all select-none ${
                    isActive
                      ? 'bg-indigo-50 text-primary font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <item.Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive
                            ? 'text-primary stroke-[2.2]'
                            : 'text-slate-400 group-hover:text-slate-600 stroke-[1.8]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {item.isPro && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-100/80 text-primary uppercase tracking-wider">
                          Pro
                        </span>
                      )}
                      {isActive && <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
                    </div>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div>
          <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Platform & Preferences
          </p>
          <nav className="space-y-1">
            {visibleSecondaryNav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebar(false)}
                className={({ isActive }) =>
                  `group flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all select-none ${
                    isActive
                      ? 'bg-indigo-50 text-primary font-semibold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-3 min-w-0">
                      <item.Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive
                            ? 'text-primary stroke-[2.2]'
                            : 'text-slate-400 group-hover:text-slate-600 stroke-[1.8]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {isActive && <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>

      {/* Bottom User Profile Section with Live Plan & Credits */}
      <div className="border-t border-slate-200/80 p-3 bg-slate-50/50">
        <div className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-100/70 transition-colors">
          <div
            onClick={openUserProfile}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1 mr-2"
          >
            <img
              src={user?.imageUrl}
              alt={user?.fullName || 'User avatar'}
              className="w-8 h-8 rounded-full ring-1 ring-slate-200 object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user?.fullName || 'Creator'}
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <Badge
                  variant={planTier === 'agency' ? 'warning' : planTier === 'premium' ? 'primary' : 'neutral'}
                  size="sm"
                >
                  {planTier === 'agency' ? 'Agency' : planTier === 'premium' ? 'Pro Plan' : 'Free Plan'}
                </Badge>

                {credits !== null && (
                  <NavLink
                    to="/ai/pricing"
                    onClick={(e) => e.stopPropagation()}
                    title="Available AI Credits (Click to top up)"
                    className="text-[10px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 px-1.5 py-0.5 rounded border border-amber-200 flex items-center gap-0.5 transition-colors cursor-pointer"
                  >
                    <Coins className="w-2.5 h-2.5 text-amber-600" />
                    <span>{credits}</span>
                  </NavLink>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={signOut}
            title="Sign out"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
