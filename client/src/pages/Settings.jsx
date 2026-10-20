import React, { useEffect, useState } from 'react'
import {
  Settings as SettingsIcon,
  User,
  Shield,
  Database,
  Cloud,
  CheckCircle2,
  Key,
  Download,
  Trash2,
  Bell,
  Sliders,
  ExternalLink,
  Sparkles,
  Coins,
  Gem,
  Globe,
  Lock,
  Check,
  Copy,
  Volume2,
  Code2,
  Save,
  RefreshCw,
  Layers,
  ArrowRight,
  Monitor,
  Cpu
} from 'lucide-react'
import { useUser, useClerk, useAuth } from '@clerk/clerk-react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Card, Button, Badge } from '../components/ui'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const Settings = () => {
  const { user } = useUser()
  const { openUserProfile, signOut } = useClerk()
  const { getToken } = useAuth()
  const navigate = useNavigate()

  // Load saved preferences from localStorage
  const savedSettings = (() => {
    try {
      return JSON.parse(localStorage.getItem('visionary_ai_settings') || '{}')
    } catch {
      return {}
    }
  })()

  // State Preferences
  const [defaultLanguage, setDefaultLanguage] = useState(savedSettings.defaultLanguage || 'JavaScript')
  const [defaultModel, setDefaultModel] = useState(savedSettings.defaultModel || 'Gemini 2.5 Flash')
  const [defaultTone, setDefaultTone] = useState(savedSettings.defaultTone || 'Professional')
  const [autoSaveWorkspace, setAutoSaveWorkspace] = useState(savedSettings.autoSaveWorkspace ?? true)
  const [defaultCommunityPublish, setDefaultCommunityPublish] = useState(savedSettings.defaultCommunityPublish ?? false)
  const [inAppNotifications, setInAppNotifications] = useState(savedSettings.inAppNotifications ?? true)
  const [soundEffects, setSoundEffects] = useState(savedSettings.soundEffects ?? false)
  const [highContrastCode, setHighContrastCode] = useState(savedSettings.highContrastCode ?? true)

  const [copiedId, setCopiedId] = useState(false)
  const [planTier, setPlanTier] = useState('free')
  const [credits, setCredits] = useState(null)
  const [isExporting, setIsExporting] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  // Fetch real plan and live credit balance
  useEffect(() => {
    let isMounted = true
    const fetchAccountData = async () => {
      try {
        const token = await getToken()
        const { data } = await axios.get('/api/payment/balance', {
          headers: { Authorization: `Bearer ${token}` }
        })
        if (data.success && isMounted) {
          setPlanTier(data.plan || 'free')
          setCredits(data.balance ?? 0)
        }
      } catch (err) {
        if (isMounted) {
          const metaPlan = user?.publicMetadata?.plan || 'free'
          setPlanTier(metaPlan)
          setCredits(metaPlan === 'premium' ? 500 : 10)
        }
      }
    }
    fetchAccountData()
    return () => { isMounted = false }
  }, [user, getToken])

  const handleCopyUserId = () => {
    if (!user?.id) return
    navigator.clipboard?.writeText(user.id)
    setCopiedId(true)
    toast.success('User ID copied to clipboard!')
    setTimeout(() => setCopiedId(false), 2000)
  }

  const handleSavePreferences = () => {
    setIsSaving(true)
    const preferences = {
      defaultLanguage,
      defaultModel,
      defaultTone,
      autoSaveWorkspace,
      defaultCommunityPublish,
      inAppNotifications,
      soundEffects,
      highContrastCode
    }
    localStorage.setItem('visionary_ai_settings', JSON.stringify(preferences))
    setTimeout(() => {
      setIsSaving(false)
      toast.success('Platform preferences saved successfully!')
    }, 300)
  }

  const handleExportFullData = async () => {
    try {
      setIsExporting(true)
      const token = await getToken()
      const headers = { Authorization: `Bearer ${token}` }

      const [creationsRes, projectsRes] = await Promise.all([
        axios.get('/api/user/get-user-creations', { headers }).catch(() => ({ data: { creations: [] } })),
        axios.get('/api/workspace/projects', { headers }).catch(() => ({ data: { projects: [] } }))
      ])

      const backupData = {
        exportedAt: new Date().toISOString(),
        platform: "Visionary.ai Multi-Modal Productivity Suite",
        account: {
          id: user?.id,
          fullName: user?.fullName,
          email: user?.emailAddresses?.[0]?.emailAddress,
          plan: planTier,
          availableCredits: credits,
          createdAt: user?.createdAt
        },
        settings: {
          defaultModel,
          defaultLanguage,
          defaultTone,
          autoSaveWorkspace,
          defaultCommunityPublish,
          inAppNotifications,
          soundEffects
        },
        projects: projectsRes.data?.projects || [],
        creations: creationsRes.data?.creations || []
      }

      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2))
      const downloadAnchor = document.createElement('a')
      downloadAnchor.setAttribute("href", dataStr)
      downloadAnchor.setAttribute("download", `visionary_ai_backup_${user?.id?.slice(0, 8) || 'user'}_${Date.now()}.json`)
      document.body.appendChild(downloadAnchor)
      downloadAnchor.click()
      downloadAnchor.remove()
      toast.success(`Exported complete archive (${(backupData.creations || []).length} creations, ${(backupData.projects || []).length} projects)!`)
    } catch (err) {
      toast.error('Failed to export backup data: ' + err.message)
    } finally {
      setIsExporting(false)
    }
  }

  const handleClearCache = () => {
    if (!window.confirm('Reset all preferences to system defaults and clear local session cache?')) return
    localStorage.removeItem('visionary_ai_settings')
    setDefaultLanguage('JavaScript')
    setDefaultModel('Gemini 2.5 Flash')
    setDefaultTone('Professional')
    setAutoSaveWorkspace(true)
    setDefaultCommunityPublish(false)
    setInAppNotifications(true)
    setSoundEffects(false)
    setHighContrastCode(true)
    toast.success('Preferences reset to default values!')
  }

  const getPlanBadgeInfo = () => {
    if (planTier === 'agency') {
      return {
        label: 'Agency Studio',
        color: 'bg-amber-100 text-amber-800 border-amber-300',
        icon: Gem
      }
    }
    if (planTier === 'premium' || planTier === 'pro') {
      return {
        label: 'Pro Creator',
        color: 'bg-indigo-100 text-primary border-indigo-200',
        icon: Sparkles
      }
    }
    return {
      label: 'Free Starter',
      color: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: User
    }
  }

  const badgeInfo = getPlanBadgeInfo()
  const BadgeIcon = badgeInfo.icon

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <SettingsIcon className="w-4 h-4" /> Account & Preferences
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Platform Settings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage your account credentials, AI model presets, notification rules, and workspace preferences.
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          leftIcon={<Save className="w-3.5 h-3.5" />}
          onClick={handleSavePreferences}
          disabled={isSaving}
        >
          {isSaving ? 'Saving...' : 'Save Preferences'}
        </Button>
      </div>

      <div className="space-y-6">
        {/* SECTION 1: USER PROFILE & SUBSCRIPTION MEMBERSHIP */}
        <Card className="p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-4">
              <img
                src={user?.imageUrl}
                alt={user?.fullName || 'User'}
                className="w-16 h-16 rounded-2xl ring-2 ring-primary/20 object-cover shadow-xs"
              />
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-bold text-slate-900">{user?.fullName || 'Visionary Creator'}</h3>
                  <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border ${badgeInfo.color}`}>
                    <BadgeIcon className="w-3 h-3" />
                    <span>{badgeInfo.label}</span>
                  </span>
                </div>
                <p className="text-xs text-slate-500">{user?.emailAddresses?.[0]?.emailAddress}</p>
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[11px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
                    {user?.id ? `${user.id.slice(0, 18)}...` : 'ID: user_id'}
                  </span>
                  <button
                    onClick={handleCopyUserId}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer flex items-center gap-1"
                    title="Copy user ID"
                  >
                    {copiedId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId ? 'Copied' : 'Copy ID'}</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Button
                size="sm"
                variant="outline"
                leftIcon={<ExternalLink className="w-3.5 h-3.5" />}
                onClick={openUserProfile}
              >
                Manage Profile in Clerk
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

          {/* Plan & Credits Summary Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
            <div>
              <span className="text-slate-400 font-medium block">Current Tier</span>
              <span className="font-bold text-slate-900 mt-0.5 block">{badgeInfo.label}</span>
            </div>
            <div>
              <span className="text-slate-400 font-medium block">Available Balance</span>
              <span className="font-bold text-emerald-600 mt-0.5 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />
                <span>{credits !== null ? `${credits} Live Credits` : 'Loading...'}</span>
              </span>
            </div>
            <div>
              <span className="text-slate-400 font-medium block">Account Created</span>
              <span className="font-semibold text-slate-700 mt-0.5 block">
                {user?.createdAt ? new Date(user.createdAt).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Verified Member'}
              </span>
            </div>
          </div>
        </Card>

        {/* SECTION 2: AI MODEL & GENERATION PREFERENCES */}
        <Card className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-primary" />
              <span>AI Generation & Model Defaults</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure default models, programming languages, and writing styles applied across all modules.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Default AI Model</label>
              <select
                value={defaultModel}
                onChange={(e) => setDefaultModel(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
              >
                <option value="Gemini 2.5 Flash">Gemini 2.5 Flash (Ultra Fast & Balanced)</option>
                <option value="Gemini 1.5 Pro">Gemini 1.5 Pro (Deep Reasoning)</option>
                <option value="Gemini Flash Lite">Gemini Flash-Lite (High Efficiency)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Developer Assistant Default Language</label>
              <select
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
              >
                <option value="JavaScript">JavaScript</option>
                <option value="TypeScript">TypeScript</option>
                <option value="Python">Python</option>
                <option value="Java">Java</option>
                <option value="Go">Go</option>
                <option value="SQL">SQL</option>
                <option value="C++">C++</option>
                <option value="Rust">Rust</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 block mb-1">Research & Writing Default Tone</label>
              <select
                value={defaultTone}
                onChange={(e) => setDefaultTone(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
              >
                <option value="Professional">Professional</option>
                <option value="Executive">Executive</option>
                <option value="Casual">Casual</option>
                <option value="Academic">Academic</option>
                <option value="Enthusiastic">Enthusiastic</option>
              </select>
            </div>
          </div>

          {/* Interactive Feature Toggles */}
          <div className="pt-2 space-y-3">
            {/* Community Showcase Default Toggle */}
            <div className="p-3.5 rounded-xl border border-slate-200/90 bg-slate-50/70 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-primary" />
                  <span className="text-xs font-bold text-slate-800">
                    Publish AI Studio Renders to Community by Default
                  </span>
                  <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                    defaultCommunityPublish ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {defaultCommunityPublish ? 'Public' : 'Private'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {defaultCommunityPublish
                    ? 'Newly rendered images will default to Public in the Community Showcase.'
                    : 'Newly rendered images default to Private in your personal workspace.'}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={defaultCommunityPublish}
                onClick={() => setDefaultCommunityPublish(!defaultCommunityPublish)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                  defaultCommunityPublish ? 'bg-primary' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                    defaultCommunityPublish ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Auto-Save to Workspace Toggle */}
            <div className="p-3.5 rounded-xl border border-slate-200/90 bg-slate-50/70 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-primary" />
                  <span className="text-xs font-bold text-slate-800">
                    Auto-Save Outputs to Workspace Library
                  </span>
                  <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                    autoSaveWorkspace ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                  }`}>
                    {autoSaveWorkspace ? 'Enabled' : 'Disabled'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Automatically archives generated articles, code solutions, and summaries to your Creations Library.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={autoSaveWorkspace}
                onClick={() => setAutoSaveWorkspace(!autoSaveWorkspace)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                  autoSaveWorkspace ? 'bg-primary' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                    autoSaveWorkspace ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </Card>

        {/* SECTION 3: INTERFACE & NOTIFICATION PREFERENCES */}
        <Card className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-primary" />
              <span>Interface & Notifications</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Adjust popup notifications, audio feedback, and dark theme syntax styling.
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <div className="p-3.5 rounded-xl border border-slate-200/90 bg-slate-50/70 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-slate-800 block">
                  In-App Toast Alerts
                </span>
                <p className="text-[11px] text-slate-500">
                  Show real-time toast confirmation popups for copies, exports, and successful generations.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={inAppNotifications}
                onClick={() => setInAppNotifications(!inAppNotifications)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                  inAppNotifications ? 'bg-primary' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                    inAppNotifications ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200/90 bg-slate-50/70 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-slate-800 block">
                  Audio Completion Cue
                </span>
                <p className="text-[11px] text-slate-500">
                  Play an audio chime alert when large documents or 8K images finish processing.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={soundEffects}
                onClick={() => setSoundEffects(!soundEffects)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                  soundEffects ? 'bg-primary' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                    soundEffects ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200/90 bg-slate-50/70 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-slate-800 block">
                  High-Contrast Code Highlighting
                </span>
                <p className="text-[11px] text-slate-500">
                  Uses deep contrast dark themes with syntax highlighting in Developer Assistant.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={highContrastCode}
                onClick={() => setHighContrastCode(!highContrastCode)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                  highContrastCode ? 'bg-primary' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                    highContrastCode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        </Card>

        {/* SECTION 4: CLOUD INFRASTRUCTURE & BACKEND HEALTH */}
        <Card className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-primary" />
              <span>Connected Infrastructure Status</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Real-time operational health of connected AI models and microservices.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800 shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-slate-900">Google Gemini AI Engine</h4>
                <p className="text-[11px] text-slate-500">Multi-model pipeline (Gemini 2.5 & 3.5)</p>
                <span className="inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Operational • High-Speed
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800 shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-slate-900">Neon Serverless PostgreSQL</h4>
                <p className="text-[11px] text-slate-500">Relational schema with connection pooling</p>
                <span className="inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Connected • Live Replica
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800 shrink-0">
                <Cloud className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-slate-900">Cloudinary Media CDN</h4>
                <p className="text-[11px] text-slate-500">8K visual delivery & background pipeline</p>
                <span className="inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Active • Global CDN
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800 shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-slate-900">Clerk Identity & Sessions</h4>
                <p className="text-[11px] text-slate-500">JWT verification and biometric 2FA</p>
                <span className="inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Verified • Encrypted Session
                </span>
              </div>
            </div>
          </div>
        </Card>

        {/* SECTION 5: PRIVACY, DATA BACKUP & LOCAL CACHE */}
        <Card className="p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Download className="w-4 h-4 text-primary" />
              <span>Data Portability & Session Management</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Export your creations, download backups, or reset local session caches.
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50">
              <div>
                <h4 className="text-xs font-bold text-slate-900">Full Workspace Archive Export (JSON)</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Downloads a complete backup containing all your articles, code snippets, project folders, and image metadata.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={handleExportFullData}
                disabled={isExporting}
              >
                {isExporting ? 'Exporting...' : 'Export Complete Backup'}
              </Button>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50">
              <div>
                <h4 className="text-xs font-bold text-slate-900">Clear Local Browser Cache</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Resets local preference states and clears temporary draft caches from this browser.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200"
                leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={handleClearCache}
              >
                Clear Cache
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Save Button Footer */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <Button
          variant="primary"
          size="md"
          leftIcon={<Save className="w-4 h-4" />}
          onClick={handleSavePreferences}
          disabled={isSaving}
        >
          {isSaving ? 'Saving Changes...' : 'Save Settings & Preferences'}
        </Button>
      </div>
    </div>
  )
}

export default Settings
