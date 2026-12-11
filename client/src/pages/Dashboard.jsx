import React, { useEffect, useState } from 'react'
import {
  Gem,
  Sparkles,
  FolderOpen,
  ArrowRight,
  Zap,
  FileText,
  Code2,
  Briefcase,
  BookOpen,
  ChevronRight,
  Coins,
  ShieldCheck,
  Lock,
  Unlock,
  CheckCircle2,
  RefreshCw,
  X,
  CreditCard,
  Crown,
  BarChart3,
  AlertCircle,
  Activity
} from 'lucide-react'
import { useAuth, useUser } from '@clerk/clerk-react'
import { useNavigate } from 'react-router-dom'
import CreationItem from '../components/CreationItem'
import { Card, EmptyState, Button } from '../components/ui'
import api from '../utils/api'
import toast from 'react-hot-toast'

const Dashboard = () => {
  const [creations, setCreations] = useState([])
  const [recentOps, setRecentOps] = useState([])
  const [stats, setStats] = useState(null)
  const [billing, setBilling] = useState({ balance: 10, plan: 'free', totalPurchased: 0 })
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [lockedModalModule, setLockedModalModule] = useState(null)

  const { getToken } = useAuth()
  const { user } = useUser()
  const navigate = useNavigate()

  const getDashboardData = async () => {
    try {
      setLoading(true)
      setErrorMsg('')
      const token = await getToken()
      const headers = { Authorization: `Bearer ${token}` }

      const [creationsRes, statsRes, balanceRes, opsRes] = await Promise.all([
        api.get('/api/user/get-user-creations', { headers }).catch(() => ({ data: { success: false } })),
        api.get('/api/history/stats?days=30', { headers }).catch(() => ({ data: { success: false } })),
        api.get('/api/payment/balance', { headers }).catch(() => ({ data: { success: false } })),
        api.get('/api/history/events?limit=8', { headers }).catch(() => ({ data: { success: false } }))
      ])

      if (!creationsRes.data?.success && !statsRes.data?.success && !balanceRes.data?.success) {
        setErrorMsg('Unable to reach backend telemetry services right now. Please retry.')
      }

      if (creationsRes.data?.success) {
        setCreations(creationsRes.data.creations || [])
      }
      if (statsRes.data?.success) {
        setStats(statsRes.data.stats || null)
      }
      if (opsRes.data?.success) {
        setRecentOps(opsRes.data.history || [])
      }
      if (balanceRes.data?.success) {
        setBilling({
          balance: balanceRes.data.balance,
          plan: balanceRes.data.plan || 'free',
          totalPurchased: balanceRes.data.totalPurchased || 0
        })
      } else if (statsRes.data?.stats) {
        setBilling({
          balance: statsRes.data.stats.creditsBalance ?? 10,
          plan: statsRes.data.stats.plan || 'free',
          totalPurchased: 0
        })
      }
    } catch (error) {
      setErrorMsg(error.message || 'Error loading dashboard')
      toast.error(error.message || 'Error loading dashboard')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      const token = await getToken()
      const { data } = await api.delete(`/api/user/delete-creation/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setCreations((prev) => prev.filter((item) => item.id !== id))
        toast.success('Creation deleted successfully')
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      toast.error(error.message)
    }
  }

  useEffect(() => {
    getDashboardData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Resolve user plan tier & permissions
  const rawPlan = billing.plan || stats?.plan || user?.publicMetadata?.plan || 'free'
  const isAgency = rawPlan === 'agency'
  const isPro = rawPlan === 'premium' || rawPlan === 'pro' || isAgency
  const currentPlanName = isAgency ? 'Agency Studio' : isPro ? 'Pro Creator' : 'Free Starter'
  const availableCredits = billing.balance ?? stats?.creditsBalance ?? 10

  // All application modules with their access level & credit cost
  const platformModules = [
    {
      id: 'writing',
      title: 'Research & Writing',
      desc: 'Generate articles, essays & blog posts in seconds.',
      icon: FileText,
      path: '/ai/write-article',
      cost: '1 Credit',
      planRequired: 'free',
      color: 'text-indigo-600 bg-indigo-50 border-indigo-100',
      badge: 'All Plans',
      badgeVariant: 'neutral'
    },
    {
      id: 'quick-code',
      title: 'Developer Assistant',
      desc: 'Write clean code, debug issues & create unit tests.',
      icon: Code2,
      path: '/ai/quick-code',
      cost: '1 Credit',
      planRequired: 'free',
      color: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      badge: 'All Plans',
      badgeVariant: 'neutral'
    },
    {
      id: 'documents',
      title: 'Document Intelligence',
      desc: 'Chat with PDFs & documents to get instant answers.',
      icon: BookOpen,
      path: '/ai/documents',
      cost: '1 Credit',
      planRequired: 'free',
      color: 'text-blue-600 bg-blue-50 border-blue-100',
      badge: 'All Plans',
      badgeVariant: 'neutral'
    },
    {
      id: 'creative-studio',
      title: 'Creative Studio',
      desc: 'Create AI images, remove backgrounds & generate artwork.',
      icon: Sparkles,
      path: '/ai/creative-studio',
      cost: '2 Credits',
      planRequired: 'free',
      color: 'text-pink-600 bg-pink-50 border-pink-100',
      badge: 'All Plans',
      badgeVariant: 'neutral'
    },
    {
      id: 'career',
      title: 'Career & Interview Coach',
      desc: 'Review resumes, prep for interviews & build roadmaps.',
      icon: Briefcase,
      path: '/ai/career',
      cost: '2 Credits',
      planRequired: 'premium',
      color: 'text-purple-600 bg-purple-50 border-purple-100',
      badge: isPro ? 'Unlocked' : '🔒 Pro Plan',
      badgeVariant: isPro ? 'success' : 'primary'
    },
    {
      id: 'workflows',
      title: 'Workflow Automation',
      desc: 'Automate multi-step AI tasks with 1 click.',
      icon: Zap,
      path: '/ai/workflows',
      cost: '3 Credits',
      planRequired: 'premium',
      color: 'text-amber-600 bg-amber-50 border-amber-100',
      badge: isPro ? 'Unlocked' : '🔒 Pro Plan',
      badgeVariant: isPro ? 'success' : 'primary'
    },
    {
      id: 'workspace',
      title: 'Workspace & File Hub',
      desc: 'Manage your saved projects, files & creations.',
      icon: FolderOpen,
      path: '/ai/workspace',
      cost: 'Free',
      planRequired: 'free',
      color: 'text-cyan-600 bg-cyan-50 border-cyan-100',
      badge: 'All Plans',
      badgeVariant: 'neutral'
    }
  ]

  const handleModuleClick = (mod) => {
    if (mod.planRequired === 'premium' && !isPro) {
      setLockedModalModule(mod)
      return
    }
    navigate(mod.path)
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-8">
      {/* Welcome Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/70 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <Sparkles className="w-4 h-4" /> Visionary.ai Dashboard
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Welcome back{user?.firstName ? `, ${user.firstName}` : ''} 👋
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Credit-based AI productivity suite. Check your available credits and feature access below.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<BarChart3 className="w-3.5 h-3.5" />}
            onClick={() => navigate('/ai/history')}
          >
            Analytics
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={getDashboardData}
          >
            Sync
          </Button>
          <Button
            size="sm"
            variant="primary"
            leftIcon={<Coins className="w-3.5 h-3.5" />}
            onClick={() => navigate('/ai/pricing')}
          >
            Top Up Credits
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={getDashboardData}
            className="font-bold underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* PRIMARY BANNER: Active Plan & Available Credits Hub */}
      <div className="bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute -right-16 -bottom-16 w-64 h-64 bg-primary/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -top-16 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            {/* Plan Tier Badge */}
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                isAgency
                  ? 'bg-amber-400 text-slate-950 shadow-sm'
                  : isPro
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-white/10 text-indigo-200 border border-white/15'
              }`}>
                {isAgency ? <Crown className="w-3.5 h-3.5" /> : isPro ? <Sparkles className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                {currentPlanName} Plan
              </span>

              <span className="text-xs text-indigo-200 font-medium">
                {isAgency
                  ? '• All 7 Modules Unlocked + VIP Priority Queue'
                  : isPro
                  ? '• All 7 Modules Unlocked + Gemini 2.5 Flash Speed'
                  : '• 5 Core Modules Active • Upgrade for Workflows & Career Coach'}
              </span>
            </div>

            {/* Available Credits Highlight */}
            <div className="flex items-baseline gap-3 pt-1">
              <span className="text-4xl sm:text-5xl font-black tracking-tight text-white flex items-center gap-2">
                <Coins className="w-8 h-8 sm:w-10 sm:h-10 text-amber-400 shrink-0" />
                {availableCredits}
              </span>
              <div className="flex flex-col">
                <span className="text-sm font-bold text-indigo-200 uppercase tracking-wider">
                  Available Credits
                </span>
                <span className="text-xs text-indigo-300/80">
                  {availableCredits > 0 ? '✓ Ready for AI generation' : '⚠️ Credits low — Top up to continue'}
                </span>
              </div>
            </div>

            {/* Credit Cost Guide */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-indigo-200/90 pt-1">
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Writing & Code: <strong>1 credit</strong>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span> Visuals & Career: <strong>2 credits</strong>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span> Workflows: <strong>3 credits</strong>
              </span>
            </div>
          </div>

          {/* Quick CTA Actions */}
          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/ai/pricing')}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-100 active:bg-slate-200 text-slate-900 font-extrabold text-sm shadow-xl hover:shadow-2xl hover:scale-[1.02] transition-all cursor-pointer border border-white/20 select-none group"
            >
              <Coins className="w-4 h-4 text-indigo-600 shrink-0 group-hover:rotate-12 transition-transform" />
              <span className="text-slate-900 font-extrabold tracking-tight">
                {isAgency ? 'Buy More Credits (₹499)' : isPro ? 'Buy More Credits (₹499)' : 'Upgrade to Pro Creator (₹499)'}
              </span>
              <ArrowRight className="w-4 h-4 text-slate-900 shrink-0 group-hover:translate-x-0.5 transition-transform" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/ai/pricing')}
              className="text-xs font-semibold text-indigo-200 hover:text-white flex items-center justify-center gap-1.5 py-1 transition-colors cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Razorpay UPI / Cards • PDF Tax Invoices</span>
            </button>
          </div>
        </div>
      </div>

      {/* Statistics Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Creations */}
        <Card className="p-5 flex items-center justify-between hover:border-slate-300 transition-colors">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Creations
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
              {loading ? '—' : stats?.totalCreations ?? creations.length}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">Articles, code & images</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary">
            <Sparkles className="w-5 h-5" />
          </div>
        </Card>

        {/* Workspace Projects */}
        <Card className="p-5 flex items-center justify-between hover:border-slate-300 transition-colors">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Workspace Projects
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
              {loading ? '—' : stats?.totalProjects ?? 0}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">Organized libraries</p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <FolderOpen className="w-5 h-5" />
          </div>
        </Card>

        {/* Available Credits Card */}
        <Card
          onClick={() => navigate('/ai/pricing')}
          className="p-5 flex items-center justify-between hover:border-indigo-300 transition-colors cursor-pointer group"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 group-hover:text-primary transition-colors">
              Available Credits
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight flex items-baseline gap-1.5">
              <span>{availableCredits}</span>
              <span className="text-xs font-semibold text-emerald-600">Live</span>
            </h2>
            <p className="text-[11px] text-primary font-medium mt-0.5 flex items-center gap-1">
              <span>Top up anytime</span>
              <ChevronRight className="w-3 h-3" />
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 group-hover:scale-105 transition-transform">
            <Coins className="w-5 h-5" />
          </div>
        </Card>

        {/* Active Plan Card */}
        <Card
          onClick={() => navigate('/ai/pricing')}
          className="p-5 flex items-center justify-between hover:border-slate-300 transition-colors cursor-pointer group"
        >
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Active Tier
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-primary mt-1 tracking-tight">
              {currentPlanName}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {isPro ? 'All 7 modules active' : 'Click to unlock Pro tools'}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
            <Gem className="w-5 h-5" />
          </div>
        </Card>
      </div>

      {/* Module Activity & Usage Trends Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total AI Operations', value: stats?.totalAiOperations ?? creations.length, sub: `${stats?.creditsUsed ?? 0} credits logged` },
          { label: 'Documents Processed', value: stats?.totalDocumentsProcessed ?? stats?.totalFiles ?? 0, sub: `${stats?.totalRagChats ?? 0} RAG answers` },
          { label: 'Resume & Career ML', value: (stats?.totalResumeAnalyses ?? 0) + (stats?.totalCareerPredictions ?? 0), sub: `${stats?.totalResumeAnalyses ?? 0} ATS • ${stats?.totalCareerPredictions ?? 0} ML` },
          { label: 'Code Audits', value: stats?.totalCodeAnalyses ?? 0, sub: 'Static ESLint/AST scans' },
          { label: 'Workflow Runs', value: stats?.totalWorkflows ?? 0, sub: stats?.workflowStats?.successRatePct !== null && stats?.workflowStats?.successRatePct !== undefined ? `${stats.workflowStats.successRatePct}% success rate` : 'Multi-step pipelines' },
        ].map((metric) => (
          <Card key={metric.label} className="p-4 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{metric.label}</span>
            <div className="text-xl font-extrabold text-slate-900">
              {loading ? <span className="inline-block w-10 h-6 bg-slate-100 rounded animate-pulse" /> : metric.value}
            </div>
            <p className="text-[11px] text-slate-500">{metric.sub}</p>
          </Card>
        ))}
      </div>

      {/* Usage Trend & Recent AI Operations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-primary" /> 30-Day Activity Trend
            </h3>
            <button
              type="button"
              onClick={() => navigate('/ai/history')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Open Full Analytics →
            </button>
          </div>

          {loading ? (
            <div className="h-28 rounded-xl bg-slate-100 animate-pulse" />
          ) : !(stats?.usageOverTime?.length) ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No AI activity recorded in the last 30 days yet.
            </div>
          ) : (
            <div className="space-y-2">
              {(() => {
                const recent = stats.usageOverTime.slice(-7)
                const maxOps = Math.max(1, ...recent.map((r) => r.operations || 0))
                return recent.map((d) => (
                  <div key={d.day} className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-mono text-slate-600">{d.day}</span>
                      <span className="font-semibold text-slate-800">{d.operations} ops</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{ width: `${Math.max(5, Math.round((d.operations / maxOps) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))
              })()}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-emerald-600" /> Recent AI Operations
            </h3>
            <button
              type="button"
              onClick={() => navigate('/ai/history')}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              View Audit Trail →
            </button>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-9 rounded-lg bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : recentOps.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No recent operations yet. Try any AI module below.
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {recentOps.slice(0, 6).map((op, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{op.title || op.prompt}</div>
                    <div className="text-[10px] text-slate-500 font-mono uppercase">
                      {op.module} • {op.status}
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {new Date(op.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* ALL MODULES & FEATURE ACCESS GRID */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <span>Platform Modules</span>
              <span className="text-xs font-normal text-slate-400">
                ({platformModules.length} Tools)
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click any tool below to start creating.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" /> 5 Free Tools
            </span>
            <span className="inline-flex items-center gap-1 text-primary bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
              <Sparkles className="w-3.5 h-3.5" /> 2 Pro Tools
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {platformModules.map((mod) => {
            const isModuleLocked = mod.planRequired === 'premium' && !isPro

            return (
              <div
                key={mod.id}
                onClick={() => handleModuleClick(mod)}
                className={`p-5 bg-white rounded-2xl border transition-all cursor-pointer flex flex-col justify-between group relative ${
                  isModuleLocked
                    ? 'border-slate-200 hover:border-primary/60 hover:shadow-md'
                    : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <div className={`p-2.5 rounded-xl border ${mod.color} group-hover:scale-105 transition-transform`}>
                      <mod.icon className="w-5 h-5" />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200/60">
                        {mod.cost}
                      </span>
                      {isModuleLocked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                          <Lock className="w-3 h-3" /> Pro
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <Unlock className="w-3 h-3" /> Ready
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 group-hover:text-primary transition-colors">
                    {mod.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {mod.desc}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  {isModuleLocked ? (
                    <span className="text-primary font-bold flex items-center gap-1">
                      <span>Unlock Tool</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  ) : (
                    <span className="text-slate-600 font-semibold group-hover:text-slate-900 flex items-center gap-1">
                      <span>Open Tool</span>
                      <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  )}
                  <span className="text-[11px] text-slate-400 font-medium">
                    {mod.planRequired === 'premium' ? 'Pro Only' : 'Free Tier'}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Recent Workspace Creations Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Recent Workspace Creations</h2>
          <button
            onClick={() => navigate('/ai/workspace')}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer flex items-center gap-1"
          >
            <span>Open Library</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : creations.length === 0 ? (
          <EmptyState
            title="No creations yet"
            description="Your generated articles, code snippets, summaries, and creative visuals will appear here."
            actionLabel="Start Writing"
            onAction={() => navigate('/ai/write-article')}
          />
        ) : (
          <div className="space-y-2.5">
            {creations.slice(0, 8).map((item) => (
              <CreationItem key={item.id} item={item} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </div>

      {/* FEATURE LOCK MODAL FOR FREE TIER USERS */}
      {lockedModalModule && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full p-6 sm:p-7 space-y-5 animate-in fade-in zoom-in-95 duration-200 relative">
            <button
              onClick={() => setLockedModalModule(null)}
              className="absolute top-5 right-5 p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary">
              <Lock className="w-6 h-6 text-primary" />
            </div>

            <div>
              <div className="inline-flex items-center gap-1 text-[11px] font-bold text-primary bg-indigo-50 px-2.5 py-0.5 rounded-full uppercase tracking-wider mb-2">
                <Sparkles className="w-3 h-3" /> Pro Feature Gate
              </div>
              <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                Unlock {lockedModalModule.title}
              </h3>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {lockedModalModule.title} is an advanced intelligence feature available exclusively on the <strong>Pro Creator</strong> (₹499) and <strong>Agency Studio</strong> (₹1,499) plans.
              </p>
            </div>

            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-2 text-xs text-slate-700">
              <span className="font-bold text-slate-900 block mb-1">Upgrading to Pro Creator Pack gives you:</span>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span><strong>550 AI Credits</strong> (500 + 50 Bonus Credits)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Full Multi-Step Workflow Automation Pipeline</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>AI Mock Interview Coach & 8-Week Skill Roadmap</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Instant Downloadable Tax Invoice (PDF)</span>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button
                variant="outline"
                size="md"
                className="flex-1 justify-center text-xs font-semibold"
                onClick={() => setLockedModalModule(null)}
              >
                Maybe Later
              </Button>
              <Button
                variant="primary"
                size="md"
                className="flex-1 justify-center text-xs font-bold shadow-md bg-primary hover:bg-primary/95"
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
                onClick={() => {
                  setLockedModalModule(null)
                  navigate('/ai/pricing')
                }}
              >
                Upgrade Plan (₹499)
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Dashboard
