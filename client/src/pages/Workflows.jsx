import React, { useEffect, useState } from 'react'
import {
  Zap,
  Play,
  CheckCircle2,
  AlertCircle,
  FileText,
  FileCheck,
  Code2,
  Image as ImageIcon,
  Clock,
  ArrowRight,
  RefreshCw,
  Layers,
  ChevronRight,
  Download,
  Copy,
  FolderOpen,
  FileDown,
  Sparkles,
  RotateCcw,
  Check,
  CheckCircle,
  HelpCircle,
  ShieldCheck,
  Lightbulb,
  Workflow
} from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Card, Button, Badge } from '../components/ui'
import { exportToPdf } from '../utils/exportPdf'
import { MarkdownRenderer } from '../components/MarkdownRenderer'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const workflowTemplates = [
  {
    id: 'document-to-report',
    number: '01',
    title: 'Document to Report',
    tagline: 'Doc ➔ Summary + Report',
    badge: 'Document Pipeline',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    iconColor: 'bg-blue-600 text-white',
    icon: FileText,
    description: 'Convert any document into an executive summary and full report.',
    steps: [
      { num: 1, name: 'Document Ingestion', desc: 'Loads raw text & extracts core context' },
      { num: 2, name: 'Executive Summarization', desc: 'Distills key findings into 3 strategic paragraphs' },
      { num: 3, name: 'Structured Report Synthesis', desc: 'Authors comprehensive analytical report with recommendations' },
      { num: 4, name: 'Workspace Archival', desc: 'Archives deliverable to your projects library' }
    ]
  },
  {
    id: 'resume-to-learning-plan',
    number: '02',
    title: 'Resume to Roadmap',
    tagline: 'Resume ➔ Gap Audit + Roadmap',
    badge: 'Career Pipeline',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconColor: 'bg-emerald-600 text-white',
    icon: FileCheck,
    description: 'Audit resume gaps against a job and build an 8-week roadmap.',
    steps: [
      { num: 1, name: 'Resume & JD Ingestion', desc: 'Parses experience, credentials, and job qualifications' },
      { num: 2, name: 'ATS Gap Analysis', desc: 'Identifies missing skills, keywords, and qualifications' },
      { num: 3, name: '8-Week Roadmap Synthesis', desc: 'Generates weekly milestones and portfolio project goals' },
      { num: 4, name: 'Career Tracker Archival', desc: 'Saves roadmap to Career Tracker dashboard' }
    ]
  },
  {
    id: 'code-review-to-tests',
    number: '03',
    title: 'Code Review to Tests',
    tagline: 'Code ➔ Audit + Unit Tests',
    badge: 'DevOps Pipeline',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    iconColor: 'bg-purple-600 text-white',
    icon: Code2,
    description: 'Audit code quality, fix security issues, and write unit tests.',
    steps: [
      { num: 1, name: 'Code Ingestion & Syntax Check', desc: 'Analyzes AST, structure, and functions' },
      { num: 2, name: 'Security & Architectural Audit', desc: 'Detects vulnerabilities, edge cases, and performance bottlenecks' },
      { num: 3, name: 'Unit Test Suite Synthesis', desc: 'Writes complete automated test cases with assertions' },
      { num: 4, name: 'Workspace Save', desc: 'Saves audited solution and tests to your library' }
    ]
  },
  {
    id: 'research-to-visual-content',
    number: '04',
    title: 'Article to Visual',
    tagline: 'Research ➔ Article + AI Image',
    badge: 'Creative Pipeline',
    badgeColor: 'bg-amber-50 text-amber-700 border-amber-200',
    iconColor: 'bg-amber-600 text-white',
    icon: ImageIcon,
    description: 'Draft a complete article with generated visual artwork.',
    steps: [
      { num: 1, name: 'Research Subject Synthesis', desc: 'Expands core concepts and key themes' },
      { num: 2, name: 'Article Draft Synthesis', desc: 'Authors structured draft with trends and takeaways' },
      { num: 3, name: 'Visual Prompt Engineering', desc: 'Crafts an artistic 8K editorial prompt' },
      { num: 4, name: 'AI Studio Image Generation', desc: 'Renders high-resolution visual artwork' },
      { num: 5, name: 'Workspace Save', desc: 'Saves both article and visual asset to Workspace' }
    ]
  }
]

// Pre-packaged demo data for 1-click exploration
const sampleData = {
  'resume-to-learning-plan': {
    targetRole: 'Senior Full-Stack Engineer',
    resumeText: `Pavan Vikas Gitte - Full-Stack Developer
Contact: pavan@example.com | Portfolio: github.com/pavangitte
Summary: Full-stack developer experienced in building modern web applications with React 19, JavaScript, Node.js, and Express.
Skills: JavaScript (ES6+), React, Node.js, Express, Tailwind CSS, PostgreSQL, REST APIs, Git.
Experience:
- Developed Visionary.ai: Full-stack SaaS platform featuring multi-modal AI modules, Clerk auth, and document intelligence.
- Built responsive UI components with Tailwind CSS and integrated server endpoints with Neon PostgreSQL.`,
    jobDescription: `Senior Full-Stack Software Engineer (Distributed Systems)
Responsibilities:
- Architect and scale distributed web services using React, TypeScript, and Node.js microservices.
- Design high-throughput database schemas with PostgreSQL and Redis caching.
- Build resilient asynchronous messaging queues using RabbitMQ/Kafka.
- Implement comprehensive automated unit and integration tests (Jest / Vitest).
- Lead CI/CD automation and Docker/Kubernetes containerized deployments in AWS.`
  },
  'code-review-to-tests': {
    codeLang: 'JavaScript',
    sourceCode: `// User Authentication & Session Token Handler
async function authenticateUser(email, password, userDb) {
  if (!email || !password) {
    throw new Error("Email and password are required");
  }

  // Find user by normalized email
  const user = await userDb.findByEmail(email.toLowerCase().trim());
  if (!user) {
    return { success: false, code: "USER_NOT_FOUND" };
  }

  // Verify password hash
  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    return { success: false, code: "INVALID_CREDENTIALS" };
  }

  // Issue signed authentication token (valid 24 hours)
  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: "24h" }
  );

  return {
    success: true,
    token,
    user: { id: user.id, email: user.email, role: user.role }
  };
}`
  },
  'research-to-visual-content': {
    researchTopic: 'Autonomous Multi-Agent AI Systems in Enterprise Cloud Infrastructure',
    researchAudience: 'Chief Technology Officers & Senior Cloud Architects'
  }
}

const Workflows = () => {
  const { getToken } = useAuth()
  const navigate = useNavigate()
  const [userPlan, setUserPlan] = useState('free')
  const [userCredits, setUserCredits] = useState(10)
  const [selectedTemplate, setSelectedTemplate] = useState(workflowTemplates[0])
  const [documents, setDocuments] = useState([])
  const [projects, setProjects] = useState([])
  const [runs, setRuns] = useState([])

  // Form Inputs
  const [targetProjectId, setTargetProjectId] = useState('')
  const [docFileId, setDocFileId] = useState('')
  const [reportType, setReportType] = useState('Executive')

  const [resumeText, setResumeText] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [targetRole, setTargetRole] = useState('Senior Full-Stack Engineer')

  const [sourceCode, setSourceCode] = useState('')
  const [codeLang, setCodeLang] = useState('JavaScript')

  const [researchTopic, setResearchTopic] = useState('')
  const [researchAudience, setResearchAudience] = useState('Chief Technology Officers')

  // Execution States
  const [isExecuting, setIsExecuting] = useState(false)
  const [executionResult, setExecutionResult] = useState(null)
  const [currentStepIndex, setCurrentStepIndex] = useState(0)
  const [activeOutputTab, setActiveOutputTab] = useState('primary') // 'primary' | 'secondary'

  const fetchData = async () => {
    try {
      const token = await getToken()
      const headers = { Authorization: `Bearer ${token}` }

      const [docsRes, projsRes, runsRes, balRes] = await Promise.all([
        axios.get('/api/workspace/files', { headers }),
        axios.get('/api/workspace/projects', { headers }),
        axios.get('/api/workflows/runs', { headers }),
        axios.get('/api/payment/balance', { headers }).catch(() => ({ data: { success: false } }))
      ])

      if (docsRes.data.success) {
        setDocuments(docsRes.data.files || [])
        if (docsRes.data.files?.length > 0 && !docFileId) {
          setDocFileId(docsRes.data.files[0].id)
        }
      }
      if (projsRes.data.success) setProjects(projsRes.data.projects || [])
      if (runsRes.data.success) setRuns(runsRes.data.runs || [])
      if (balRes.data?.success) {
        setUserPlan(balRes.data.plan || 'free')
        setUserCredits(balRes.data.balance ?? 10)
      }
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Auto-switch output tab when switching template
  useEffect(() => {
    setActiveOutputTab('primary')
  }, [selectedTemplate.id])

  // Helper to load sample data into current workflow
  const handleLoadSampleData = () => {
    if (selectedTemplate.id === 'document-to-report') {
      if (documents.length > 0) {
        setDocFileId(documents[0].id)
        setReportType('Executive')
        toast.success(`Selected sample document: "${documents[0].name}"`)
      } else {
        toast('Upload a document in "My Workspace" to test Document to Report', { icon: '📄' })
      }
    } else if (selectedTemplate.id === 'resume-to-learning-plan') {
      const sample = sampleData['resume-to-learning-plan']
      setTargetRole(sample.targetRole)
      setResumeText(sample.resumeText)
      setJobDescription(sample.jobDescription)
      toast.success('Loaded sample resume & job description!')
    } else if (selectedTemplate.id === 'code-review-to-tests') {
      const sample = sampleData['code-review-to-tests']
      setCodeLang(sample.codeLang)
      setSourceCode(sample.sourceCode)
      toast.success('Loaded sample authentication function!')
    } else if (selectedTemplate.id === 'research-to-visual-content') {
      const sample = sampleData['research-to-visual-content']
      setResearchTopic(sample.researchTopic)
      setResearchAudience(sample.researchAudience)
      toast.success('Loaded sample research topic!')
    }
  }

  const handleRunWorkflow = async () => {
    if (userPlan === 'free') {
      toast.error('Workflow Automation requires a Pro Creator (₹499) or Agency Studio plan.', {
        icon: '🔒'
      })
      navigate('/ai/pricing')
      return
    }

    if (userCredits < 3) {
      toast.error(`Insufficient credits (3 credits required, ${userCredits} available). Please top up on the Pricing page.`, {
        icon: '🪙'
      })
      navigate('/ai/pricing')
      return
    }

    let inputs = {}

    if (selectedTemplate.id === 'document-to-report') {
      if (!docFileId) return toast.error('Please select a document from your library')
      inputs = { fileId: docFileId, reportType }
    } else if (selectedTemplate.id === 'resume-to-learning-plan') {
      if (!resumeText.trim() || !jobDescription.trim()) return toast.error('Resume content and job description are required')
      inputs = { resumeText, jobDescription, targetRole }
    } else if (selectedTemplate.id === 'code-review-to-tests') {
      if (!sourceCode.trim()) return toast.error('Source code is required')
      inputs = { code: sourceCode, language: codeLang }
    } else if (selectedTemplate.id === 'research-to-visual-content') {
      if (!researchTopic.trim()) return toast.error('Research topic is required')
      inputs = { topic: researchTopic, audience: researchAudience }
    }

    try {
      setIsExecuting(true)
      setExecutionResult(null)
      setCurrentStepIndex(1)

      const token = await getToken()
      const { data } = await axios.post('/api/workflows/run', {
        templateId: selectedTemplate.id,
        title: `${selectedTemplate.title} Run`,
        projectId: targetProjectId || null,
        inputs
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setExecutionResult(data.outputs)
        setCurrentStepIndex(selectedTemplate.steps.length)
        setActiveOutputTab('primary')
        if (data.credits !== undefined) setUserCredits(data.credits)
        toast.success('Workflow executed successfully!')
        fetchData()
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsExecuting(false)
    }
  }

  const handleExportWorkflowPDF = () => {
    if (!executionResult) return toast.error('No execution output to export')
    let outputText = ''
    if (selectedTemplate.id === 'document-to-report') {
      outputText = `# Workflow Report: Document to Analytical Synthesis\n\n${executionResult.summary ? `## Executive Summary\n${executionResult.summary}\n\n` : ''}## Comprehensive Analytical Report\n${executionResult.report || ''}`
    } else if (selectedTemplate.id === 'resume-to-learning-plan') {
      outputText = `# Workflow Report: Resume to Career Learning Plan\n\n${executionResult.gaps ? `## ATS Skill Gaps & Readiness Audit\n${executionResult.gaps}\n\n` : ''}## 8-Week Accelerated Learning Plan\n${executionResult.roadmap || ''}`
    } else if (selectedTemplate.id === 'code-review-to-tests') {
      outputText = `# Workflow Report: Automated Code Review & Unit Test Suite\n\n## Code Audit & Quality Review\n${executionResult.review || ''}\n\n## Generated Unit Test Suite\n\`\`\`javascript\n${executionResult.unitTests || ''}\n\`\`\``
    } else if (selectedTemplate.id === 'research-to-visual-content') {
      outputText = `# Workflow Report: Research to Visual Content\n\n${executionResult.article || ''}`
    }

    exportToPdf({
      title: `${selectedTemplate.title} Execution Report`,
      content: outputText,
      category: 'Workflow Automation'
    })
  }

  const handleCopyCurrentTab = () => {
    let textToCopy = ''
    if (selectedTemplate.id === 'document-to-report') {
      textToCopy = activeOutputTab === 'secondary' ? executionResult?.summary : executionResult?.report
    } else if (selectedTemplate.id === 'resume-to-learning-plan') {
      textToCopy = activeOutputTab === 'secondary' ? executionResult?.gaps : executionResult?.roadmap
    } else if (selectedTemplate.id === 'code-review-to-tests') {
      textToCopy = activeOutputTab === 'secondary' ? executionResult?.unitTests : executionResult?.review
    } else if (selectedTemplate.id === 'research-to-visual-content') {
      textToCopy = executionResult?.article
    }

    if (textToCopy) {
      navigator.clipboard.writeText(textToCopy)
      toast.success('Copied to clipboard!')
    }
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-8">
      {/* 1. Header & Explainer Banner */}
      <div className="space-y-4 border-b border-slate-200/80 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-600 uppercase tracking-wider">
              <Zap className="w-4 h-4" /> Multi-Step Autonomous Pipelines
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
              Workflow Automation
            </h1>
            <p className="text-sm text-slate-500 mt-1 max-w-3xl">
              Run automated multi-step AI pipelines with 1 click.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-indigo-50/80 border border-indigo-100 px-3 py-1.5 rounded-xl text-xs font-semibold text-indigo-900 shrink-0">
            <Workflow className="w-3.5 h-3.5 text-indigo-600" />
            <span>4 Pipelines Ready</span>
          </div>
        </div>

        {/* Simple 3-step hint bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50 rounded-xl border border-slate-200/80 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">1</span>
            <span className="font-semibold text-slate-800">Select pipeline</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-300 hidden sm:block" />
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">2</span>
            <span className="font-semibold text-slate-800">Enter input or load demo</span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 text-slate-300 hidden sm:block" />
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-primary text-white text-[10px] font-bold flex items-center justify-center">3</span>
            <span className="font-semibold text-slate-800">1-click run</span>
          </div>
        </div>

        {/* Pro Plan Feature Banner if Free */}
        {userPlan === 'free' && (
          <div className="bg-gradient-to-r from-amber-50 to-indigo-50 border border-amber-200/90 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-amber-900 block">
                  ⭐ Pro Creator Engine • Costs 3 Credits per execution
                </span>
                <span className="text-xs text-slate-600">
                  You are currently on the Free Starter plan. Upgrade to Pro Creator Pack (₹499) to get 550 credits and run automated workflows.
                </span>
              </div>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => navigate('/ai/pricing')}
              className="shrink-0 text-xs font-bold bg-primary shadow-sm"
              rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            >
              Upgrade to Pro (₹499)
            </Button>
          </div>
        )}
      </div>

      {/* 2. The 4 Workflow Pipelines (Interactive Selection Cards) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-indigo-600" /> Choose One of the 4 Automated Pipelines
          </span>
          <span className="text-xs text-slate-400">Click any card to configure</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {workflowTemplates.map(tmpl => {
            const isSelected = tmpl.id === selectedTemplate.id
            const Icon = tmpl.icon
            return (
              <div
                key={tmpl.id}
                onClick={() => {
                  setSelectedTemplate(tmpl)
                  setExecutionResult(null)
                  setCurrentStepIndex(0)
                }}
                className={`p-5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between relative overflow-hidden group ${
                  isSelected
                    ? 'bg-white border-indigo-600 shadow-md ring-2 ring-indigo-500/20 translate-y-[-2px]'
                    : 'bg-white border-slate-200/80 hover:border-slate-300 hover:shadow-xs'
                }`}
              >
                {/* Active Indicator Top Stripe */}
                {isSelected && (
                  <div className="absolute top-0 left-0 right-0 h-1 bg-indigo-600" />
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className={`p-2.5 rounded-xl ${isSelected ? tmpl.iconColor : 'bg-slate-100 text-slate-600'}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${tmpl.badgeColor}`}>
                      {tmpl.badge}
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400 font-mono">
                      <span>PIPELINE {tmpl.number}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5 leading-snug">
                      {tmpl.title}
                    </h3>
                    <p className="text-[11px] font-medium text-indigo-600 mt-1">
                      {tmpl.tagline}
                    </p>
                    <p className="text-xs text-slate-500 mt-2 line-clamp-2 leading-relaxed">
                      {tmpl.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                  <span className={isSelected ? 'text-indigo-600' : 'text-slate-500'}>
                    {tmpl.steps.length} Chained Steps
                  </span>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center transition-all ${
                    isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-400 group-hover:bg-slate-200'
                  }`}>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 3. Active Pipeline Workbench (Configuration + Execution) */}
      <Card className="p-6 sm:p-8 space-y-6 border border-slate-200/90 shadow-sm">
        {/* Workbench Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-start sm:items-center gap-3">
            <div className={`p-3 rounded-2xl ${selectedTemplate.iconColor} shadow-xs shrink-0`}>
              <selectedTemplate.icon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                  PIPELINE {selectedTemplate.number}
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs font-semibold text-slate-500">{selectedTemplate.badge}</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">{selectedTemplate.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{selectedTemplate.description}</p>
            </div>
          </div>

          {/* Quick Actions (Load Sample Data + Save to Project) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleLoadSampleData}
              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-amber-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Fill fields with pre-tested example data"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Load Sample Data</span>
            </button>

            <select
              value={targetProjectId}
              onChange={(e) => setTargetProjectId(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-xl text-xs bg-white text-slate-700 font-medium cursor-pointer"
              title="Save outputs to Workspace Project folder"
            >
              <option value="">📂 General Library (Saved in Workspace)</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>📁 {p.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Dynamic Inputs Based on Active Pipeline */}
        <div className="space-y-4 bg-slate-50/60 p-5 rounded-2xl border border-slate-200/80">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-indigo-600 inline-block" />
              Pipeline Configuration & Input Data
            </span>
            <span className="text-[11px] text-slate-400">All fields are auto-processed by the AI chain</span>
          </div>

          {/* Pipeline 1: Document to Report */}
          {selectedTemplate.id === 'document-to-report' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  1. Select Knowledge Document
                </label>
                <select
                  value={docFileId}
                  onChange={(e) => setDocFileId(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white text-slate-800 shadow-2xs font-medium"
                >
                  {documents.length === 0 && (
                    <option value="">No documents uploaded. Please upload a PDF in My Workspace.</option>
                  )}
                  {documents.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({(d.size_bytes / 1024).toFixed(0)} KB)
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  The document's extracted text will be analyzed and synthesized.
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  2. Report Tone & Architecture
                </label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white text-slate-800 shadow-2xs font-medium"
                >
                  <option value="Executive">Executive Summary & Strategy</option>
                  <option value="Technical">Technical Deep Dive & Architecture</option>
                  <option value="Research">Academic & Research Synthesis</option>
                </select>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Adjusts the vocabulary, depth, and analytical framework of the output.
                </p>
              </div>
            </div>
          )}

          {/* Pipeline 2: Resume to Learning Plan */}
          {selectedTemplate.id === 'resume-to-learning-plan' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Target Career Role
                </label>
                <input
                  type="text"
                  placeholder="e.g. Senior Full-Stack Engineer, AI Solutions Architect..."
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white text-slate-800 shadow-2xs font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700">Candidate Resume Text</label>
                    <span className="text-[11px] text-slate-400">Skills, background & history</span>
                  </div>
                  <textarea
                    rows={5}
                    placeholder="Paste candidate resume text or click 'Load Sample Data' above..."
                    value={resumeText}
                    onChange={(e) => setResumeText(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-mono bg-white text-slate-800 shadow-2xs leading-relaxed"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-700">Target Job Description</label>
                    <span className="text-[11px] text-slate-400">Role qualifications & duties</span>
                  </div>
                  <textarea
                    rows={5}
                    placeholder="Paste job posting requirements or click 'Load Sample Data'..."
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-mono bg-white text-slate-800 shadow-2xs leading-relaxed"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Pipeline 3: Code Review to Tests */}
          {selectedTemplate.id === 'code-review-to-tests' && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Programming Language & Runtime
                </label>
                <select
                  value={codeLang}
                  onChange={(e) => setCodeLang(e.target.value)}
                  className="w-full sm:w-64 px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white text-slate-800 shadow-2xs font-medium"
                >
                  <option value="JavaScript">JavaScript (Node.js)</option>
                  <option value="TypeScript">TypeScript</option>
                  <option value="Python">Python</option>
                  <option value="Java">Java</option>
                  <option value="Go">Go</option>
                  <option value="C++">C++</option>
                  <option value="SQL">SQL</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">Source Code to Audit & Test</label>
                  <span className="text-[11px] text-slate-400">Functions, controllers, or classes</span>
                </div>
                <textarea
                  rows={7}
                  placeholder="Paste source code or click 'Load Sample Data' above..."
                  value={sourceCode}
                  onChange={(e) => setSourceCode(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-800 rounded-xl text-xs font-mono bg-slate-950 text-slate-100 shadow-md leading-relaxed"
                />
              </div>
            </div>
          )}

          {/* Pipeline 4: Research to Visual Content */}
          {selectedTemplate.id === 'research-to-visual-content' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Research Topic or Notes
                </label>
                <textarea
                  rows={4}
                  placeholder="e.g. Next-Generation Autonomous AI Agents in Enterprise Software..."
                  value={researchTopic}
                  onChange={(e) => setResearchTopic(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white text-slate-800 shadow-2xs leading-relaxed"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  Target Reader Audience
                </label>
                <input
                  type="text"
                  placeholder="e.g. CTOs, Software Engineers, General Public..."
                  value={researchAudience}
                  onChange={(e) => setResearchAudience(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white text-slate-800 shadow-2xs font-medium"
                />
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Used to generate both the tone of the written draft and the visual artwork prompt.
                </p>
              </div>
            </div>
          )}

          {/* Run Button Bar */}
          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-200/80">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-500" />
              <span>Chained AI Pipeline executes in ~8-15 seconds</span>
            </div>

            <Button
              size="md"
              variant="primary"
              leftIcon={<Play className={`w-4 h-4 ${isExecuting ? 'animate-spin' : ''}`} />}
              onClick={handleRunWorkflow}
              disabled={isExecuting}
              className="px-6 shadow-sm font-semibold"
            >
              {isExecuting ? 'Executing Chained Pipeline...' : `Run ${selectedTemplate.title}`}
            </Button>
          </div>
        </div>

        {/* 4. Visual Step-by-Step Pipeline Flow Diagram */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Pipeline Flow & Execution Steps
            </span>
            {isExecuting && (
              <span className="text-xs font-semibold text-indigo-600 animate-pulse flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Step {currentStepIndex} of {selectedTemplate.steps.length} in progress...
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {selectedTemplate.steps.map((st, i) => {
              const isDone = executionResult && executionResult.steps && executionResult.steps.length > i
              const isCurrent = isExecuting && currentStepIndex === i + 1

              return (
                <div
                  key={i}
                  className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                    isDone
                      ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950 shadow-2xs'
                      : isCurrent
                      ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200 shadow-xs'
                      : 'bg-white border-slate-200/80 text-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      isDone
                        ? 'bg-emerald-600 text-white'
                        : isCurrent
                        ? 'bg-indigo-600 text-white animate-bounce'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}>
                      {isDone ? '✓' : st.num || i + 1}
                    </span>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                      STEP {i + 1}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-900 leading-snug">{st.name}</h4>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">{st.desc}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* 5. Chained Execution Deliverables (Output Viewer) */}
        {executionResult && (
          <div className="pt-6 border-t border-slate-200/90 space-y-4">
            {/* Output Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-emerald-50/90 border border-emerald-200 p-4 rounded-2xl">
              <div className="flex items-center gap-2.5">
                <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-emerald-950">
                    Workflow Pipeline Successfully Executed!
                  </h3>
                  <p className="text-xs text-emerald-700">
                    All {selectedTemplate.steps.length} automated steps completed. Deliverables are saved to your Workspace.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCurrentTab}
                  className="px-3 py-1.5 bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100/60 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Text</span>
                </button>

                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<FileDown className="w-3.5 h-3.5" />}
                  onClick={handleExportWorkflowPDF}
                  className="bg-emerald-600 hover:bg-emerald-700 shadow-xs"
                >
                  Export PDF
                </Button>
              </div>
            </div>

            {/* Pipeline Output Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              {selectedTemplate.id === 'document-to-report' && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveOutputTab('primary')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeOutputTab === 'primary'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    1. Comprehensive Analytical Report
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveOutputTab('secondary')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeOutputTab === 'secondary'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    2. Executive Summary
                  </button>
                </>
              )}

              {selectedTemplate.id === 'resume-to-learning-plan' && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveOutputTab('primary')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeOutputTab === 'primary'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    1. 8-Week Accelerated Learning Roadmap
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveOutputTab('secondary')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeOutputTab === 'secondary'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    2. ATS Skill Gap Audit
                  </button>
                </>
              )}

              {selectedTemplate.id === 'code-review-to-tests' && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveOutputTab('primary')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeOutputTab === 'primary'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    1. Security & Architecture Audit
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveOutputTab('secondary')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeOutputTab === 'secondary'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    2. Automated Unit Test Suite
                  </button>
                </>
              )}

              {selectedTemplate.id === 'research-to-visual-content' && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveOutputTab('primary')}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeOutputTab === 'primary'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    1. Synthesized Tech Article
                  </button>
                  {executionResult.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setActiveOutputTab('secondary')}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        activeOutputTab === 'secondary'
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      2. Generated Studio Visual Asset
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Output Content Card rendered with MarkdownRenderer */}
            <div className="p-6 bg-white rounded-2xl border border-slate-200/90 shadow-2xs max-h-[600px] overflow-y-auto">
              {/* Document to Report Output */}
              {selectedTemplate.id === 'document-to-report' && (
                <MarkdownRenderer
                  content={activeOutputTab === 'secondary' ? executionResult.summary : executionResult.report}
                />
              )}

              {/* Resume to Learning Plan Output */}
              {selectedTemplate.id === 'resume-to-learning-plan' && (
                <MarkdownRenderer
                  content={activeOutputTab === 'secondary' ? executionResult.gaps : executionResult.roadmap}
                />
              )}

              {/* Code Review to Tests Output */}
              {selectedTemplate.id === 'code-review-to-tests' && (
                <MarkdownRenderer
                  content={activeOutputTab === 'secondary' ? executionResult.unitTests : executionResult.review}
                />
              )}

              {/* Research to Visual Output */}
              {selectedTemplate.id === 'research-to-visual-content' && (
                activeOutputTab === 'secondary' && executionResult.imageUrl ? (
                  <div className="space-y-4">
                    <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-950 aspect-video flex items-center justify-center max-w-3xl mx-auto shadow-md">
                      <img src={executionResult.imageUrl} alt="AI generated artwork" className="w-full h-full object-cover" />
                    </div>
                    <div className="text-center">
                      <a
                        href={executionResult.imageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download High-Res Artwork
                      </a>
                    </div>
                  </div>
                ) : (
                  <MarkdownRenderer content={executionResult.article} />
                )
              )}
            </div>
          </div>
        )}
      </Card>

      {/* 6. Execution Run History */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
            Recent Workflow Execution Runs
          </h3>
          <span className="text-xs text-slate-400 font-mono">{runs.length} recorded runs</span>
        </div>

        {runs.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 border border-slate-200/80 rounded-2xl text-slate-400 text-xs font-medium">
            No workflows executed yet. Select a pipeline above and click "Run Workflow" to see history.
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Pipeline Execution</th>
                    <th className="py-3 px-4">Pipeline Type</th>
                    <th className="py-3 px-4">Target Project</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Execution Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {runs.slice(0, 10).map(r => (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900">{r.title}</td>
                      <td className="py-3 px-4 font-mono text-xs text-indigo-600">{r.template_id}</td>
                      <td className="py-3 px-4 text-slate-600">{r.project_name || 'General Library'}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          r.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                          r.status === 'running' ? 'bg-indigo-50 text-indigo-700 border-indigo-200 animate-pulse' :
                          'bg-rose-50 text-rose-700 border-rose-200'
                        }`}>
                          {r.status === 'completed' ? '✓ Completed' : r.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-400 text-xs font-mono">
                        {new Date(r.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Workflows
