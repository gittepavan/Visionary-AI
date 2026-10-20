import React, { useEffect, useState } from 'react'
import {
  Clock,
  Search,
  Filter,
  Download,
  Trash2,
  ExternalLink,
  Layers,
  Sparkles,
  BarChart2,
  Calendar,
  RefreshCw,
  FileText,
  Image as ImageIcon,
  Code2,
  Zap
} from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Card, Button, Badge, EmptyState } from '../components/ui'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const History = () => {
  const { getToken } = useAuth()
  const [historyEvents, setHistoryEvents] = useState([])
  const [stats, setStats] = useState(null)
  const [selectedModule, setSelectedModule] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)

  const modules = [
    { id: 'all', label: 'All Modules' },
    { id: 'article', label: 'Articles & Reports' },
    { id: 'summary', label: 'Summaries' },
    { id: 'quick-code', label: 'Code & Reviews' },
    { id: 'image', label: 'Creative Studio' },
    { id: 'resume-review', label: 'Career Reviews' },
    { id: 'workflow', label: 'Workflows' },
    { id: 'document', label: 'Knowledge Files' }
  ]

  const fetchHistoryData = async () => {
    try {
      setLoading(true)
      const token = await getToken()
      const headers = { Authorization: `Bearer ${token}` }

      const [histRes, statsRes] = await Promise.all([
        axios.get(`/api/history/events?module=${selectedModule}&search=${encodeURIComponent(searchQuery)}`, { headers }),
        axios.get('/api/history/stats', { headers })
      ])

      if (histRes.data.success) setHistoryEvents(histRes.data.history || [])
      if (statsRes.data.success) setStats(statsRes.data.stats || null)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHistoryData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedModule])

  const handleExportHistory = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(historyEvents, null, 2))
    const downloadAnchor = document.createElement('a')
    downloadAnchor.setAttribute("href", dataStr)
    downloadAnchor.setAttribute("download", `visionary_ai_history_${Date.now()}.json`)
    document.body.appendChild(downloadAnchor)
    downloadAnchor.click()
    downloadAnchor.remove()
    toast.success('History exported successfully!')
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <Clock className="w-4 h-4" /> Unified Auditing & Metrics
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Usage Analytics & History
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Complete operational audit trail of all AI generations, document analyses, and workflows.
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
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
            leftIcon={<RefreshCw className="w-4 h-4" />}
            onClick={fetchHistoryData}
          >
            Refresh
          </Button>
        </div>
      </div>

      {/* Overview Analytics Cards */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Creations</span>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{stats.totalCreations}</h3>
              <span className="text-[11px] text-slate-500 mt-0.5 block">Across all AI tools</span>
            </div>
            <div className="p-3 rounded-2xl bg-indigo-50 text-primary">
              <Sparkles className="w-6 h-6" />
            </div>
          </Card>

          <Card className="p-5 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Workflows Executed</span>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{stats.totalWorkflows}</h3>
              <span className="text-[11px] text-slate-500 mt-0.5 block">Multi-step pipelines</span>
            </div>
            <div className="p-3 rounded-2xl bg-amber-50 text-amber-600">
              <Zap className="w-6 h-6" />
            </div>
          </Card>

          <Card className="p-5 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Knowledge Files</span>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{stats.totalFiles}</h3>
              <span className="text-[11px] text-slate-500 mt-0.5 block">Ingested documents</span>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 text-emerald-600">
              <FileText className="w-6 h-6" />
            </div>
          </Card>

          <Card className="p-5 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Current Plan & Usage</span>
              <h3 className="text-2xl font-extrabold text-primary mt-1 capitalize">{stats.plan}</h3>
              <span className="text-[11px] text-slate-500 mt-0.5 block">
                {stats.plan === 'premium' ? 'Unlimited Generations' : `${stats.remainingCredits} / 10 Free credits left`}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-purple-50 text-purple-600">
              <BarChart2 className="w-6 h-6" />
            </div>
          </Card>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Module Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {modules.map(m => (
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

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search activity records..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchHistoryData()}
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
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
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
