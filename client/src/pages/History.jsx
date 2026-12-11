import React, { useCallback, useEffect, useState } from 'react'
import {
  Clock,
  Search,
  Download,
  Sparkles,
  BarChart2,
  RefreshCw,
  FileText,
  Zap,
  AlertCircle,
  Code2,
  Briefcase,
  Coins,
  Gauge,
  Calendar
} from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { Card, Button, EmptyState } from '../components/ui'

const DATE_PRESETS = [
  { id: '7', label: 'Last 7 Days' },
  { id: '30', label: 'Last 30 Days' },
  { id: '90', label: 'Last 90 Days' },
  { id: 'custom', label: 'Custom Range' },
]

const History = () => {
  const { getToken } = useAuth()
  const [historyEvents, setHistoryEvents] = useState([])
  const [stats, setStats] = useState(null)
  const [selectedModule, setSelectedModule] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [datePreset, setDatePreset] = useState('30')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')

  const modules = [
    { id: 'all', label: 'All Modules' },
    { id: 'article', label: 'Articles & Reports' },
    { id: 'summary', label: 'Summaries' },
    { id: 'quick-code', label: 'Developer Assistant' },
    { id: 'code-audit', label: 'Security Audits' },
    { id: 'career-ml', label: 'ML Career Predictor' },
    { id: 'image', label: 'Creative Studio' },
    { id: 'resume-review', label: 'Resume Reviews' },
    { id: 'workflow', label: 'Workflows' },
    { id: 'document', label: 'Knowledge Files' },
  ]

  const fetchHistoryData = useCallback(
    async (presetOverride = datePreset) => {
      try {
        setLoading(true)
        setErrorMsg('')
        const token = await getToken()
        const headers = { Authorization: `Bearer ${token}` }

        let statsQuery = `?days=${presetOverride === 'custom' ? 30 : presetOverride}`
        if (presetOverride === 'custom' && startDate && endDate) {
          statsQuery = `?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`
        }

        const [histRes, statsRes] = await Promise.all([
          api.get(`/api/history/events?module=${selectedModule}&search=${encodeURIComponent(searchQuery)}`, { headers }),
          api.get(`/api/history/stats${statsQuery}`, { headers }),
        ])

        if (histRes.data.success) setHistoryEvents(histRes.data.history || [])
        if (statsRes.data.success) setStats(statsRes.data.stats || null)
      } catch (err) {
        const msg = err?.response?.data?.message || err.message || 'Failed to load analytics'
        setErrorMsg(msg)
        toast.error(msg)
      } finally {
        setLoading(false)
      }
    },
    [getToken, selectedModule, searchQuery, datePreset, startDate, endDate]
  )

  useEffect(() => {
    fetchHistoryData(datePreset)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedModule])

  const handlePresetClick = (id) => {
    setDatePreset(id)
    if (id !== 'custom') {
      fetchHistoryData(id)
    }
  }

  const handleExportHistory = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(historyEvents, null, 2))
    const downloadAnchor = document.createElement('a')
    downloadAnchor.setAttribute('href', dataStr)
    downloadAnchor.setAttribute('download', `visionary_ai_history_${Date.now()}.json`)
    document.body.appendChild(downloadAnchor)
    downloadAnchor.click()
    downloadAnchor.remove()
    toast.success('History exported successfully!')
  }

  const usageSeries = stats?.usageOverTime || []
  const maxDailyOps = Math.max(1, ...usageSeries.map((d) => d.operations || 0))
  const maxDailyCredits = Math.max(1, ...usageSeries.map((d) => d.creditsLogged || 0))
  const moduleComparison = stats?.moduleUsageComparison || []
  const maxModuleCount = Math.max(1, ...moduleComparison.map((m) => m.count || 0))
  const evalTrends = stats?.feedbackQualityTrends || []

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <Clock className="w-4 h-4" /> Real-Time Telemetry &amp; Audit
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Usage Analytics &amp; History
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Real PostgreSQL activity across Document Intelligence, Career ML, Code Audits, Workflows, and AI Quality evaluations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={handleExportHistory}
          >
            Export JSON
          </Button>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
            onClick={() => fetchHistoryData(datePreset)}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Date Range Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-500 flex items-center gap-1 mr-1">
            <Calendar className="w-3.5 h-3.5 text-primary" /> Date Window:
          </span>
          {DATE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handlePresetClick(p.id)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                datePreset === p.id
                  ? 'bg-primary text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {datePreset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2.5 py-1 border border-slate-200 rounded-lg bg-white"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2.5 py-1 border border-slate-200 rounded-lg bg-white"
            />
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                if (!startDate || !endDate) return toast.error('Select start and end dates')
                fetchHistoryData('custom')
              }}
            >
              Apply
            </Button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600" /> {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => fetchHistoryData(datePreset)}
            className="font-bold underline cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Summary Grid */}
      {loading && !stats ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : stats && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
            <Card className="p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total AI Ops</span>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{stats.totalAiOperations}</h3>
                <span className="text-[11px] text-slate-500 block">{stats.totalCreations} creations</span>
              </div>
              <div className="p-2.5 rounded-xl bg-indigo-50 text-primary">
                <Sparkles className="w-5 h-5" />
              </div>
            </Card>

            <Card className="p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Document RAG</span>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{stats.totalDocumentsProcessed}</h3>
                <span className="text-[11px] text-slate-500 block">{stats.totalRagChats} RAG answers</span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                <FileText className="w-5 h-5" />
              </div>
            </Card>

            <Card className="p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Resume &amp; ML</span>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">
                  {stats.totalResumeAnalyses + stats.totalCareerPredictions}
                </h3>
                <span className="text-[11px] text-slate-500 block">
                  {stats.totalResumeAnalyses} ATS • {stats.totalCareerPredictions} ML
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600">
                <Briefcase className="w-5 h-5" />
              </div>
            </Card>

            <Card className="p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Dev Audits</span>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{stats.totalCodeAnalyses}</h3>
                <span className="text-[11px] text-slate-500 block">ESLint &amp; AST scans</span>
              </div>
              <div className="p-2.5 rounded-xl bg-sky-50 text-sky-600">
                <Code2 className="w-5 h-5" />
              </div>
            </Card>

            <Card className="p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Workflows</span>
                <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{stats.totalWorkflows}</h3>
                <span className="text-[11px] text-slate-500 block">
                  {stats.workflowStats?.successRatePct !== null && stats.workflowStats?.successRatePct !== undefined
                    ? `${stats.workflowStats.successRatePct}% success`
                    : 'No runs yet'}
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
                <Zap className="w-5 h-5" />
              </div>
            </Card>

            <Card className="p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Credits</span>
                <h3 className="text-2xl font-extrabold text-primary mt-1">{stats.remainingCredits}</h3>
                <span className="text-[11px] text-slate-500 block">
                  {stats.creditsUsed} logged used ({stats.plan})
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                <Coins className="w-5 h-5" />
              </div>
            </Card>
          </div>

          {/* Analytics Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* AI Usage Over Time */}
            <Card className="lg:col-span-6 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-primary" /> AI Usage Over Time ({stats.windowDays}d)
                </h3>
                <span className="text-[11px] text-slate-400">{usageSeries.length} active days</span>
              </div>

              {usageSeries.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  No daily AI activity recorded in this date window.
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {usageSeries.map((d) => (
                    <div key={d.day} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-slate-600">{d.day}</span>
                        <span className="text-slate-700 font-semibold">
                          {d.operations} ops
                          <span className="text-[10px] text-slate-400 font-normal ml-1.5">
                            ({d.creations} gen, {d.workflows} wf, {d.codeAnalyses} code, {d.ragChats} rag)
                          </span>
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="bg-primary h-full rounded-full"
                          style={{ width: `${Math.max(4, Math.round((d.operations / maxDailyOps) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Module-Wise Usage Comparison */}
            <Card className="lg:col-span-6 p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" /> Module-Wise Usage Comparison
              </h3>

              {stats.totalAiOperations === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Use any AI tool to compare activity across modules.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {moduleComparison.map((m) => (
                    <div key={m.module} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-800">{m.label}</span>
                        <span className="font-mono font-bold text-slate-700">
                          {m.count} ({m.sharePct}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="bg-indigo-500 h-full rounded-full"
                          style={{ width: `${m.count > 0 ? Math.max(5, Math.round((m.count / maxModuleCount) * 100)) : 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Credit Consumption Trends */}
            <Card className="lg:col-span-6 p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Coins className="w-4 h-4 text-amber-500" /> Credit Consumption Trends ({stats.windowDays}d)
              </h3>

              {usageSeries.every((d) => (d.creditsLogged || 0) === 0) ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  No credit consumption events logged in this period.
                </div>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {usageSeries
                    .filter((d) => d.creditsLogged > 0)
                    .map((d) => (
                      <div key={d.day} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="font-mono text-slate-600">{d.day}</span>
                          <span className="font-bold text-amber-700">{d.creditsLogged} credits</span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="bg-amber-500 h-full rounded-full"
                            style={{ width: `${Math.max(6, Math.round((d.creditsLogged / maxDailyCredits) * 100))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </Card>

            {/* Workflow Success/Failure + AI Evaluation Quality Trends */}
            <Card className="lg:col-span-6 p-6 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Gauge className="w-4 h-4 text-emerald-600" /> Workflow Reliability &amp; Quality Trends
              </h3>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-center">
                  <div className="text-[10px] font-bold text-emerald-800 uppercase">WF Completed</div>
                  <div className="text-lg font-extrabold text-emerald-700">{stats.workflowStats?.completed ?? 0}</div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 text-center">
                  <div className="text-[10px] font-bold text-rose-800 uppercase">WF Failed</div>
                  <div className="text-lg font-extrabold text-rose-700">{stats.workflowStats?.failed ?? 0}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
                  <div className="text-[10px] font-bold text-slate-600 uppercase">Avg Duration</div>
                  <div className="text-lg font-extrabold text-slate-800">
                    {stats.workflowStats?.avgDurationMs ? `${(stats.workflowStats.avgDurationMs / 1000).toFixed(1)}s` : '—'}
                  </div>
                </div>
              </div>

              {evalTrends.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">
                  No objective AI response evaluations logged in this date window.
                </p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Daily Objective Quality Estimate</span>
                  {evalTrends.slice(-5).map((ev) => (
                    <div key={ev.day} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200/70">
                      <span className="font-mono text-slate-600">{ev.day}</span>
                      <span className="font-semibold text-primary">
                        {ev.avg_quality_score}/100 ({ev.eval_count} evals)
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {modules.map((m) => (
            <button
              key={m.id}
              onClick={() => setSelectedModule(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                selectedModule === m.id
                  ? 'bg-primary text-white shadow-2xs font-semibold'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search activity records..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchHistoryData(datePreset)}
            className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>
      </div>

      {/* History Records Table */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
        {historyEvents.length === 0 ? (
          <EmptyState
            title="No activity records found"
            description="Your operations across all tools and workflows will appear here in chronological order."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-4">Operation / Title</th>
                  <th className="py-3 px-4">Module</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyEvents.map((item, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900 max-w-md truncate">
                      {item.title || item.prompt}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {item.module}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                        item.status === 'failed'
                          ? 'text-rose-700 bg-rose-50 border-rose-200'
                          : 'text-emerald-700 bg-emerald-50 border-emerald-200'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${item.status === 'failed' ? 'bg-rose-500' : 'bg-emerald-500'}`}></span>
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 text-xs">
                      {new Date(item.created_at).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => {
                          navigator.clipboard?.writeText(item.content || item.prompt)
                          toast.success('Copied output to clipboard!')
                        }}
                        className="text-primary font-semibold hover:underline cursor-pointer text-xs"
                      >
                        Copy Output
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default History
