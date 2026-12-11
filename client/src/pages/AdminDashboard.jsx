import React, { useEffect, useState } from 'react'
import {
  ShieldCheck,
  Users,
  Activity,
  Server,
  Database,
  Layers,
  Sparkles,
  AlertTriangle,
  RefreshCw,
  Search,
  Lock,
  Coins,
  Receipt,
  ArrowLeft,
  KeyRound,
  CheckCircle2,
  Clock,
  HardDrive,
  Cpu,
  FileText,
  Workflow,
  Trash2
} from 'lucide-react'
import { useAuth, useUser } from '@clerk/clerk-react'
import { useNavigate } from 'react-router-dom'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { Card, Button } from '../components/ui'
import AdminFeedbackAnalytics from '../components/AdminFeedbackAnalytics'

const AdminDashboard = () => {
  const { getToken } = useAuth()
  const { user } = useUser()
  const navigate = useNavigate()

  const [overview, setOverview] = useState(null)
  const [feedbackAnalytics, setFeedbackAnalytics] = useState(null)
  const [adminWindowDays, setAdminWindowDays] = useState(30)
  const [usersList, setUsersList] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [unauthorized, setUnauthorized] = useState(false)
  const [isAdminAccess, setIsAdminAccess] = useState(true)
  const [canClaimAdmin, setCanClaimAdmin] = useState(false)
  const [userSearch, setUserSearch] = useState('')
  const [isClaiming, setIsClaiming] = useState(false)
  const [userToDelete, setUserToDelete] = useState(null)
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDeleteUser = async () => {
    if (!userToDelete) return
    try {
      setIsDeleting(true)
      const token = await getToken()
      const { data } = await api.delete(`/api/admin/users/${userToDelete.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        toast.success(data.message || 'User account deleted successfully.')
        setUsersList(prev => prev.filter(u => u.id !== userToDelete.id))
        setUserToDelete(null)
        fetchAdminData()
      } else {
        toast.error(data.message || 'Failed to delete user account.')
      }
    } catch (err) {
      console.error("Delete user error:", err)
      toast.error(err.response?.data?.message || err.message || 'Failed to delete user')
    } finally {
      setIsDeleting(false)
    }
  }

  const fetchAdminData = async (daysOverride = adminWindowDays) => {
    try {
      setLoading(true)
      const token = await getToken()
      const headers = { Authorization: `Bearer ${token}` }

      const statusRes = await api.get('/api/admin/status', { headers }).catch(() => ({
        data: { success: false, isAdmin: false, canClaimAdmin: false }
      }))

      const serverIsAdmin = Boolean(statusRes.data?.isAdmin)
      const serverCanClaim = Boolean(statusRes.data?.canClaimAdmin)
      setIsAdminAccess(serverIsAdmin || serverCanClaim)
      setCanClaimAdmin(serverCanClaim)

      if (!serverIsAdmin && !serverCanClaim) {
        setUnauthorized(true)
        return
      }

      const [overRes, usersRes, logsRes, fbRes] = await Promise.all([
        api.get(`/api/admin/overview?days=${daysOverride}`, { headers }).catch(err => ({
          data: { success: false, status: err.response?.status, message: err.response?.data?.message || err.message }
        })),
        api.get('/api/admin/users', { headers }).catch(() => ({ data: { success: false, users: [] } })),
        api.get('/api/admin/audit-logs', { headers }).catch(() => ({ data: { success: false, logs: [] } })),
        api.get(`/api/admin/feedback-analytics?days=${daysOverride}`, { headers }).catch(() => ({ data: { success: false } }))
      ])

      if (overRes.data?.status === 403 || overRes.data?.message?.includes('Forbidden')) {
        setUnauthorized(true)
        return
      }

      setUnauthorized(false)
      if (overRes.data?.success) setOverview(overRes.data.overview)
      if (usersRes.data?.success) setUsersList(usersRes.data.users || [])
      if (logsRes.data?.success) setAuditLogs(logsRes.data.logs || [])
      if (fbRes.data?.success) setFeedbackAnalytics(fbRes.data)
    } catch (err) {
      console.error("Admin fetch error:", err)
      if (err.response?.status === 403) setUnauthorized(true)
    } finally {
      setLoading(false)
    }
  }

  const handleClaimAdmin = async () => {
    try {
      setIsClaiming(true)
      const token = await getToken()
      const { data } = await api.post(
        '/api/admin/claim-role',
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      )

      if (data.success) {
        toast.success(data.message || 'Administrator privileges activated!')
        setUnauthorized(false)
        await fetchAdminData()
      } else {
        toast.error(data.message || 'Unable to claim administrator privileges.')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Authorization failed')
    } finally {
      setIsClaiming(false)
    }
  }

  useEffect(() => {
    fetchAdminData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filteredUsers = usersList.filter(u => {
    const q = userSearch.toLowerCase()
    return (
      u.name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q) ||
      u.plan?.toLowerCase().includes(q) ||
      u.role?.toLowerCase().includes(q)
    )
  })

  const userEmails = (user?.emailAddresses || []).map(e => (typeof e === 'string' ? e : e.emailAddress || '').toLowerCase().trim())

  // Strictly block non-admin accounts from accessing this module
  if (!loading && user && !isAdminAccess && !canClaimAdmin) {
    return (
      <div className="h-full flex items-center justify-center p-6 bg-slate-50/50">
        <Card className="p-8 max-w-md text-center space-y-4 shadow-md border-slate-200">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Access Restricted</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            The Platform Operations console is strictly reserved for server-authorized platform administrators.
          </p>
          <div className="pt-2">
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/ai')}
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              className="mx-auto"
            >
              Return to Workspace
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  // Unauthorized Gatekeeper View (for configured admin needing initial claim)
  if (unauthorized) {
    const userEmail = userEmails[0] || ''

    return (
      <div className="h-full flex items-center justify-center p-6 bg-slate-50/50">
        <Card className="p-8 max-w-lg text-center space-y-5 shadow-lg border-slate-200">
          <div className="w-16 h-16 rounded-3xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto ring-8 ring-rose-50/50 shadow-inner">
            <Lock className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Administrator Privileges Required
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-sm mx-auto">
              Your authenticated session is active, but access to telemetry, revenue, and platform operations requires verified <code className="text-rose-600 font-mono font-semibold">admin</code> role metadata.
            </p>
          </div>

          <div className="text-xs text-slate-600 bg-slate-100/80 p-3 rounded-xl border border-slate-200/80 font-mono break-all">
            Signed in as: <span className="font-bold text-slate-900">{userEmail || 'Unknown'}</span>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              variant="outline"
              size="md"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => navigate('/ai')}
              className="w-full sm:w-auto"
            >
              Back to Workspace
            </Button>

            {canClaimAdmin && (
              <Button
                variant="primary"
                size="md"
                leftIcon={<KeyRound className="w-4 h-4" />}
                onClick={handleClaimAdmin}
                disabled={isClaiming}
                className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700"
              >
                {isClaiming ? 'Authorizing...' : 'Authorize as Administrator'}
              </Button>
            )}
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" /> Server-Verified Administration
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Platform Operations & Telemetry
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time infrastructure health, user directory, Razorpay transactions, and system audit logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs">
            {[7, 30, 90].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setAdminWindowDays(d)
                  fetchAdminData(d)
                }}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  adminWindowDays === d ? 'bg-primary text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => fetchAdminData(adminWindowDays)}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : 'Refresh Telemetry'}
          </Button>

          <Button
            size="sm"
            variant="outline"
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={() => navigate('/ai')}
          >
            Exit to Workspace
          </Button>
        </div>
      </div>

      {overview && (
        <>
          {/* Key Metrics: Revenue, Users, Creations, Workflows, Files */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Razorpay Revenue */}
            <Card className="p-5 flex items-center justify-between border-emerald-200 bg-emerald-50/30">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Razorpay Revenue</span>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-emerald-700 mt-1">
                  ₹{Number(overview.paymentStats?.total_revenue_inr || 0).toLocaleString('en-IN')}
                </h3>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  {overview.paymentStats?.completed_orders || 0} Paid • {overview.paymentStats?.pending_orders || 0} Pending
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-100 text-emerald-700 shadow-xs">
                <Coins className="w-6 h-6" />
              </div>
            </Card>

            {/* Total Users */}
            <Card className="p-5 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Users (Active 7d)</span>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                  {overview.totalUsers}{' '}
                  <span className="text-sm font-bold text-primary">({overview.activeUsers?.last7Days ?? 0} active)</span>
                </h3>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  {overview.activeUsers?.inWindow ?? 0} active in {overview.activeUsers?.windowDays || 30}d window
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-indigo-50 text-primary shadow-xs">
                <Users className="w-6 h-6" />
              </div>
            </Card>

            {/* Platform Generations */}
            <Card className="p-5 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total AI Operations</span>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                  {overview.totalAiOperations ?? overview.totalCreations}
                </h3>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  {overview.creditSummary?.totalLoggedCreditsUsed ?? 0} credits logged • {overview.errorStats?.failureRatePct ?? 0}% err
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-purple-50 text-purple-600 shadow-xs">
                <Sparkles className="w-6 h-6" />
              </div>
            </Card>

            {/* Workflow Executions */}
            <Card className="p-5 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Workflows &amp; Rate</span>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                  {overview.totalWorkflowRuns}{' '}
                  <span className="text-xs font-bold text-emerald-700">
                    ({overview.workflowStats?.successRatePct !== null && overview.workflowStats?.successRatePct !== undefined ? `${overview.workflowStats.successRatePct}%` : '—'})
                  </span>
                </h3>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  {overview.workflowStats?.completed ?? 0} ok • {overview.workflowStats?.failed ?? 0} failed
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 text-amber-600 shadow-xs">
                <Activity className="w-6 h-6" />
              </div>
            </Card>

            {/* Knowledge Files */}
            <Card className="p-5 flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">RAG / ML / Audits</span>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                  {(overview.totalFiles || 0) + (overview.totalCareerPredictions || 0) + (overview.totalCodeAnalyses || 0)}
                </h3>
                <span className="text-[11px] text-slate-500 mt-0.5 block">
                  {overview.totalFiles} docs • {overview.totalCareerPredictions || 0} ML • {overview.totalCodeAnalyses || 0} audits
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-sky-50 text-sky-600 shadow-xs">
                <Database className="w-6 h-6" />
              </div>
            </Card>
          </div>

          {/* Infrastructure Health & Tool Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Backend Health Card */}
            <div className="lg:col-span-6">
              <Card className="p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Server className="w-4 h-4 text-primary" /> Backend System Telemetry
                </h3>
                <div className="space-y-2.5 text-xs text-slate-600">
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <span className="font-semibold text-slate-700">Cluster Uptime</span>
                    <span className="font-mono text-emerald-700 font-bold">
                      {Math.floor((overview.systemHealth?.uptimeSeconds || 0) / 60)} minutes (Healthy)
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <span className="font-semibold text-slate-700">Node Runtime Environment</span>
                    <span className="font-mono text-slate-800 font-semibold">{overview.systemHealth?.nodeVersion}</span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <span className="font-semibold text-slate-700">Server Memory Footprint (RSS)</span>
                    <span className="font-mono text-slate-800 font-semibold">{overview.systemHealth?.memoryUsageMb} MB</span>
                  </div>
                  <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <span className="font-semibold text-slate-700">AI Model Orchestrator</span>
                    <span className="font-mono text-primary font-bold">{overview.systemHealth?.activeAiModel}</span>
                  </div>
                </div>
              </Card>
            </div>

            {/* Creations Distribution by Tool */}
            <div className="lg:col-span-6">
              <Card className="p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" /> Creations Distribution by Module
                </h3>

                {overview.toolStats?.length === 0 ? (
                  <p className="text-xs text-slate-400 py-6 text-center">No platform creations recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {overview.toolStats?.map((tool, idx) => {
                      const percentage = overview.totalCreations > 0
                        ? Math.round((tool.total / overview.totalCreations) * 100)
                        : 0

                      return (
                        <div key={idx} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-800 uppercase tracking-wide">{tool.type}</span>
                            <span className="font-mono font-semibold text-primary">
                              {tool.total} created ({percentage}%)
                            </span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                            <div
                              className="bg-primary h-2 rounded-full transition-all duration-500"
                              style={{ width: `${Math.max(5, percentage)}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>
            </div>
          </div>
        </>
      )}

      {/* AI Feedback & Evaluation Analytics */}
      {feedbackAnalytics && <AdminFeedbackAnalytics analytics={feedbackAnalytics} />}

      {/* User Directory */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" /> Registered Users Directory
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live identity roster synced with Clerk Authentication ({filteredUsers.length} of {usersList.length} shown)
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, email, plan..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200/90 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Registered</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-slate-400">
                    No users match your search query.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u, i) => (
                  <tr key={i} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        {u.imageUrl ? (
                          <img src={u.imageUrl} alt={u.name} className="w-7 h-7 rounded-full object-cover" />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-600 text-[10px]">
                            {u.name?.charAt(0) || 'U'}
                          </div>
                        )}
                        <span className="font-bold text-slate-900">{u.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-mono text-xs">{u.email}</td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                        u.plan === 'agency'
                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                          : u.plan === 'premium' || u.plan === 'pro'
                          ? 'bg-indigo-100 text-primary border-indigo-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}>
                        {u.plan}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                        u.role === 'admin'
                          ? 'bg-emerald-100 text-emerald-800 font-bold'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {u.role === 'admin' && <ShieldCheck className="w-3 h-3 text-emerald-600" />}
                        <span className="capitalize">{u.role}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 text-xs">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {u.id === user?.id || u.role === 'admin' ? (
                        <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                          {u.id === user?.id ? 'You' : 'Admin'}
                        </span>
                      ) : (
                        <button
                          onClick={() => setUserToDelete(u)}
                          title="Delete user account"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 hover:text-white bg-rose-50 hover:bg-rose-600 border border-rose-200/80 transition-all cursor-pointer shadow-2xs active:scale-95"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Platform Security & Audit Event Stream */}
      <Card className="p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Activity className="w-4 h-4 text-primary" /> Platform Security & Audit Event Stream
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Chronological log of verified user transactions and AI generation events ({auditLogs.length} events logged).
          </p>
        </div>

        {auditLogs.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200/80">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-700">Audit Stream Ready</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Live audit events will populate automatically as users trigger AI operations and billing transactions.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200/90 overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2.5 px-4">Event ID</th>
                  <th className="py-2.5 px-4">Module</th>
                  <th className="py-2.5 px-4">Operation</th>
                  <th className="py-2.5 px-4">User ID</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60 font-mono text-[11px]">
                    <td className="py-2.5 px-4 text-slate-400 font-mono">#{log.id || idx + 1}</td>
                    <td className="py-2.5 px-4 font-bold text-slate-800">{log.module}</td>
                    <td className="py-2.5 px-4 text-slate-600">{log.operation}</td>
                    <td className="py-2.5 px-4 text-slate-500">{log.user_id ? `${log.user_id.slice(0, 14)}...` : 'System'}</td>
                    <td className="py-2.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        log.status === 'success' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {log.status || 'success'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-400 font-sans">
                      {log.created_at ? new Date(log.created_at).toLocaleString() : 'Recent'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Delete User Account Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-5 text-left animate-scale-up">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-6 h-6 stroke-[1.8]" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Delete User Account</h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Are you sure you want to permanently delete this user? Their Clerk credentials will be revoked and all associated files, projects, and database creations will be permanently removed.
                </p>
              </div>
            </div>

            {/* Target Account Summary Box */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Name:</span>
                <span className="font-bold text-slate-900">{userToDelete.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Email:</span>
                <span className="font-mono text-slate-800">{userToDelete.email}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Plan:</span>
                <span className="font-extrabold uppercase text-primary text-[10px]">{userToDelete.plan}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">User ID:</span>
                <span className="font-mono text-slate-400 text-[10px] truncate max-w-[200px]">{userToDelete.id}</span>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 pt-1">
              <Button
                variant="outline"
                size="sm"
                disabled={isDeleting}
                onClick={() => setUserToDelete(null)}
              >
                Cancel
              </Button>
              <button
                disabled={isDeleting}
                onClick={handleDeleteUser}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{isDeleting ? 'Deleting...' : 'Permanently Delete User'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminDashboard
