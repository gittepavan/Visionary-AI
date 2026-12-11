import React, { useEffect, useState } from 'react'
import {
  Briefcase,
  FileText,
  Target,
  Compass,
  Mic,
  Plus,
  AlertTriangle,
  Upload,
  Sparkles,
  ArrowRight,
  Trash2,
  TrendingUp,
  Clock,
  ExternalLink,
  ChevronRight,
  Layers,
  FileDown,
  Copy,
  Check,
  Brain,
  BarChart3,
  History as HistoryIcon
} from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Card, Button, Badge, EmptyState } from '../components/ui'
import { exportToPdf } from '../utils/exportPdf'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
import ResumeAnalysisDashboard from '../components/ResumeAnalysisDashboard'
import AiFeedbackWidget from '../components/AiFeedbackWidget'

const CareerAssistant = () => {
  const { getToken } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('resume') // 'resume' | 'predictor' | 'match' | 'roadmap' | 'interview' | 'tracker'
  const [userPlan, setUserPlan] = useState('free')
  const [userCredits, setUserCredits] = useState(10)

  // Resume states
  const [resumeFile, setResumeFile] = useState(null)
  const [targetRole, setTargetRole] = useState('')
  const [resumeJd, setResumeJd] = useState('')
  const [resumeAnalysis, setResumeAnalysis] = useState(null)
  const [resumeMlPrediction, setResumeMlPrediction] = useState(null)
  const [resumeMlWarning, setResumeMlWarning] = useState(null)
  const [resumeJdMatch, setResumeJdMatch] = useState(null)
  const [resumeHistory, setResumeHistory] = useState([])
  const [analyzingResume, setAnalyzingResume] = useState(false)

  // ML Career Predictor states
  const [mlFile, setMlFile] = useState(null)
  const [mlResumeText, setMlResumeText] = useState('')
  const [mlIncludeRoadmap, setMlIncludeRoadmap] = useState(true)
  const [mlLoading, setMlLoading] = useState(false)
  const [mlResult, setMlResult] = useState(null)
  const [mlRoadmap, setMlRoadmap] = useState(null)
  const [mlRoadmapWarning, setMlRoadmapWarning] = useState(null)
  const [mlHistory, setMlHistory] = useState([])
  const [mlModelMetrics, setMlModelMetrics] = useState(null)

  // Job Matcher states
  const [matchResumeText, setMatchResumeText] = useState('')
  const [matchResumeFile, setMatchResumeFile] = useState(null)
  const [jobDescription, setJobDescription] = useState('')
  const [matchResult, setMatchResult] = useState(null)
  const [isMatching, setIsMatching] = useState(false)

  // Roadmap states
  const [roadmapRole, setRoadmapRole] = useState('Full-Stack Engineer')
  const [currentSkills, setCurrentSkills] = useState('JavaScript, React, Node.js')
  const [timeframe, setTimeframe] = useState('8 weeks')
  const [roadmapResult, setRoadmapResult] = useState(null)
  const [isGeneratingRoadmap, setIsGeneratingRoadmap] = useState(false)

  // Interview states
  const [interviewRole, setInterviewRole] = useState('Full-Stack Developer')
  const [interviewLevel, setInterviewLevel] = useState('Senior')
  const [questions, setQuestions] = useState([])
  const [selectedQuestion, setSelectedQuestion] = useState(null)
  const [userAnswer, setUserAnswer] = useState('')
  const [answerFeedback, setAnswerFeedback] = useState(null)
  const [modelAnswer, setModelAnswer] = useState(null)
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false)
  const [isEvaluatingAnswer, setIsEvaluatingAnswer] = useState(false)
  const [isLoadingModelAnswer, setIsLoadingModelAnswer] = useState(false)
  const [activeFeedbackTab, setActiveFeedbackTab] = useState('feedback') // 'feedback' | 'model'
  const [copiedKey, setCopiedKey] = useState(null)

  // Application tracker states
  const [applications, setApplications] = useState([])
  const [newCompany, setNewCompany] = useState('')
  const [newJobTitle, setNewJobTitle] = useState('')
  const [newLink, setNewLink] = useState('')
  const [newStatus, setNewStatus] = useState('Applied')
  const [newNotes, setNewNotes] = useState('')
  const [createAppModal, setCreateAppModal] = useState(false)

  const fetchApplications = async () => {
    try {
      const token = await getToken()
      const { data } = await axios.get('/api/career/applications', {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (data.success) {
        setApplications(data.applications || [])
      }
    } catch (err) {
      console.error(err)
    }
  }

  const fetchUserData = async () => {
    try {
      const token = await getToken()
      const { data } = await axios.get('/api/payment/balance', {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (data.success) {
        setUserPlan(data.plan || 'free')
        setUserCredits(data.balance ?? 10)
      }
    } catch {
      // fallback
    }
  }

  const fetchMlData = async () => {
    try {
      const token = await getToken()
      const headers = { Authorization: `Bearer ${token}` }
      const [histRes, metricsRes] = await Promise.all([
        axios.get('/api/career/predictions', { headers }).catch(() => ({ data: { success: false } })),
        axios.get('/api/career/model-metrics', { headers }).catch(() => ({ data: { success: false } }))
      ])
      if (histRes.data?.success) setMlHistory(histRes.data.predictions || [])
      if (metricsRes.data?.success) setMlModelMetrics(metricsRes.data.metrics || null)
    } catch {
      // non-fatal
    }
  }

  const fetchResumeHistory = async () => {
    try {
      const token = await getToken()
      const { data } = await axios.get('/api/career/reviews', {
        headers: { Authorization: `Bearer ${token}` }
      })
      if (data.success) setResumeHistory(data.reviews || [])
    } catch {
      // non-fatal
    }
  }

  useEffect(() => {
    fetchUserData()
    if (activeTab === 'resume') {
      fetchResumeHistory()
    } else if (activeTab === 'tracker') {
      fetchApplications()
    } else if (activeTab === 'predictor') {
      fetchMlData()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab])

  const handleAnalyzeResume = async (e) => {
    e.preventDefault()
    if (userPlan === 'free') {
      toast.error('Resume Review is exclusive to Pro Creator and Agency plans.', {
        icon: '🔒'
      })
      navigate('/ai/pricing')
      return
    }

    if (userCredits < 2) {
      toast.error(`Insufficient credits (2 credits required, ${userCredits} available). Please top up on the Pricing page.`, {
        icon: '🪙'
      })
      navigate('/ai/pricing')
      return
    }

    if (!resumeFile) return toast.error('Please select a resume PDF or DOCX file')

    try {
      setAnalyzingResume(true)
      const token = await getToken()
      const formData = new FormData()
      formData.append('resume', resumeFile)
      if (targetRole.trim()) formData.append('targetRole', targetRole.trim())
      if (resumeJd.trim()) formData.append('jobDescription', resumeJd.trim())

      const { data } = await axios.post('/api/career/analyze-resume', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      })

      if (data.success) {
        setResumeAnalysis(data.analysis)
        setResumeMlPrediction(data.mlPrediction || null)
        setResumeMlWarning(data.mlWarning || null)
        setResumeJdMatch(data.jdMatch || null)
        if (data.credits !== undefined) setUserCredits(data.credits)
        toast.success('Explainable resume analysis complete!')
        fetchResumeHistory()
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setAnalyzingResume(false)
    }
  }

  const handleLoadHistoricalReview = (rec) => {
    const savedData = rec.data || {}
    setResumeAnalysis(savedData)
    setResumeMlPrediction(savedData.mlPrediction || null)
    setResumeMlWarning(null)
    setResumeJdMatch(savedData.jdMatch || null)
  }

  const handlePredictCareer = async (e) => {
    e.preventDefault()
    if (userPlan === 'free') {
      toast.error('ML Career Predictor is exclusive to Pro Creator and Agency plans.', { icon: '🔒' })
      navigate('/ai/pricing')
      return
    }

    if (userCredits < 2) {
      toast.error(`Insufficient credits (2 credits required, ${userCredits} available). Please top up on the Pricing page.`, {
        icon: '🪙'
      })
      navigate('/ai/pricing')
      return
    }

    if (!mlFile && !mlResumeText.trim()) {
      return toast.error('Please upload a PDF/DOCX resume or paste resume text.')
    }

    try {
      setMlLoading(true)
      setMlRoadmapWarning(null)
      const token = await getToken()

      let response
      if (mlFile) {
        const formData = new FormData()
        formData.append('resume', mlFile)
        formData.append('includeRoadmap', String(mlIncludeRoadmap))
        response = await axios.post('/api/career/predict-role', formData, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        })
      } else {
        response = await axios.post('/api/career/predict-role', {
          resumeText: mlResumeText.trim(),
          includeRoadmap: mlIncludeRoadmap
        }, {
          headers: { Authorization: `Bearer ${token}` }
        })
      }

      const { data } = response
      if (data.success) {
        setMlResult(data.prediction)
        setMlRoadmap(data.roadmap || null)
        setMlRoadmapWarning(data.roadmapWarning || null)
        if (data.credits !== undefined) setUserCredits(data.credits)
        toast.success(`Predicted career role: ${data.prediction.predictedRole}`)
        fetchMlData()
      } else {
        toast.error(data.message || 'Career prediction failed')
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'ML service error')
    } finally {
      setMlLoading(false)
    }
  }

  const handleLoadHistoricalPrediction = (record) => {
    setMlResult({
      predictedRole: record.predicted_role,
      confidenceStatus: record.confidence_status,
      isLowConfidence: record.is_low_confidence,
      topPredictions: record.top_predictions || [],
      extractedSkills: record.extracted_skills || [],
      matchedSkills: record.matched_skills || [],
      missingSkills: record.missing_skills || [],
      explanation: record.explanation || '',
      modelEvaluationSummary: record.model_metrics || {}
    })
    setMlRoadmap(record.roadmap || null)
    setMlRoadmapWarning(null)
  }

  const handleExportMlReportPDF = () => {
    if (!mlResult) return
    const topRolesMd = (mlResult.topPredictions || [])
      .map((p, i) => `${i + 1}. **${p.role}** — ${p.confidencePct}% probability (Matched: ${p.matchedSkills?.length || 0}, Missing Required: ${p.missingRequiredSkills?.length || 0})`)
      .join('\n')
    const roadmapMd = mlRoadmap?.phases
      ? `\n\n## Personalized Learning Roadmap\n${mlRoadmap.phases.map((ph, idx) => `### Phase ${idx + 1}: ${ph.phaseName} (${ph.duration})\n${(ph.topics || []).map(t => `- ${t}`).join('\n')}`).join('\n\n')}`
      : ''

    exportToPdf({
      title: `ML Career Prediction Report: ${mlResult.predictedRole}`,
      content: `# ML Career Prediction Summary\n**Predicted Primary Role:** ${mlResult.predictedRole}\n**Confidence Status:** ${mlResult.confidenceStatus}\n\n## Top 3 Predicted Categories\n${topRolesMd}\n\n## Model Explanation\n${mlResult.explanation}\n\n## Matched Skills\n${(mlResult.matchedSkills || []).join(', ') || 'None'}\n\n## Missing Skills\n${(mlResult.missingSkills || []).join(', ') || 'None'}${roadmapMd}`,
      category: 'ML Career Prediction'
    })
  }

  const handleMatchJob = async (e) => {
    e.preventDefault()
    if (userPlan === 'free') {
      toast.error('Job Matcher is exclusive to Pro Creator and Agency plans.', {
        icon: '🔒'
      })
      navigate('/ai/pricing')
      return
    }

    if (userCredits < 2) {
      toast.error(`Insufficient credits (2 credits required, ${userCredits} available). Please top up on the Pricing page.`, {
        icon: '🪙'
      })
      navigate('/ai/pricing')
      return
    }

    if ((!matchResumeText.trim() && !matchResumeFile) || !jobDescription.trim()) {
      return toast.error('Resume (upload or text) and job description are required')
    }

    try {
      setIsMatching(true)
      const token = await getToken()
      let res
      if (matchResumeFile) {
        const formData = new FormData()
        formData.append('resume', matchResumeFile)
        formData.append('jobDescription', jobDescription)
        res = await axios.post('/api/career/match-job', formData, {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'multipart/form-data'
          }
        })
      } else {
        res = await axios.post('/api/career/match-job', {
          resumeText: matchResumeText,
          jobDescription
        }, {
          headers: { Authorization: `Bearer ${token}` }
        })
      }
      const { data } = res

      if (data.success) {
        setMatchResult(data.match)
        if (data.credits !== undefined) setUserCredits(data.credits)
        toast.success('Job description comparison complete!')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsMatching(false)
    }
  }

  const handleGenerateRoadmap = async (e) => {
    e.preventDefault()
    if (userPlan === 'free') {
      toast.error('The Skill Roadmap engine requires a Pro Creator (₹499) or Agency Studio plan.', {
        icon: '🔒'
      })
      navigate('/ai/pricing')
      return
    }

    if (userCredits < 2) {
      toast.error(`Insufficient credits (2 credits required, ${userCredits} available). Please top up on the Pricing page.`, {
        icon: '🪙'
      })
      navigate('/ai/pricing')
      return
    }

    try {
      setIsGeneratingRoadmap(true)
      const token = await getToken()
      const { data } = await axios.post('/api/career/roadmap', {
        targetRole: roadmapRole,
        currentSkills,
        timeframe
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setRoadmapResult(data.roadmap)
        toast.success('Career learning roadmap generated!')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsGeneratingRoadmap(false)
    }
  }

  const handleExportRoadmapPDF = () => {
    if (!roadmapResult) return
    const content = `
# Career Learning & Skill Roadmap: ${roadmapRole || 'Target Role'}
**Target Career Role:** ${roadmapRole}
**Targeted Timeframe:** ${timeframe}
**Total Learning Phases:** ${roadmapResult.phases?.length || 0}

${(roadmapResult.phases || []).map((ph, idx) => `## Phase ${idx + 1}: ${ph.phaseName} (${ph.duration})\n**Core Topics to Master:**\n${(ph.topics || []).map(t => `- ${t}`).join('\n')}\n\n**Milestone Portfolio Projects:**\n${(ph.recommendedProjects || []).map(p => `- ${p}`).join('\n')}`).join('\n\n')}
`
    exportToPdf({
      title: `Career Learning Roadmap: ${roadmapRole || 'Learning Plan'}`,
      content,
      category: 'Career Roadmap'
    })
  }

  const handleGenerateQuestions = async () => {
    if (userPlan === 'free') {
      toast.error('AI Mock Interview Prep requires a Pro Creator (₹499) or Agency Studio plan.', {
        icon: '🔒'
      })
      navigate('/ai/pricing')
      return
    }

    if (userCredits < 2) {
      toast.error(`Insufficient credits (2 credits required, ${userCredits} available). Please top up on the Pricing page.`, {
        icon: '🪙'
      })
      navigate('/ai/pricing')
      return
    }

    try {
      setIsGeneratingQuestions(true)
      const token = await getToken()
      const { data } = await axios.post('/api/career/interview-questions', {
        role: interviewRole,
        level: interviewLevel
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setQuestions(data.questions || [])
        setSelectedQuestion(data.questions?.[0] || null)
        setAnswerFeedback(null)
        setModelAnswer(null)
        setUserAnswer('')
        setActiveFeedbackTab('feedback')
        toast.success('Interview questions loaded!')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsGeneratingQuestions(false)
    }
  }

  const handleEvaluateAnswer = async () => {
    if (!selectedQuestion || !userAnswer.trim()) {
      return toast.error('Please enter your answer to the selected question')
    }

    try {
      setIsEvaluatingAnswer(true)
      const token = await getToken()
      const { data } = await axios.post('/api/career/evaluate-answer', {
        question: selectedQuestion.question,
        userAnswer,
        role: interviewRole,
        level: interviewLevel
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setAnswerFeedback(data.feedback)
        setActiveFeedbackTab('feedback')
        toast.success('Feedback evaluated!')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsEvaluatingAnswer(false)
    }
  }

  const handleGetModelAnswer = async () => {
    if (!selectedQuestion) return toast.error('Please select an interview question')
    try {
      setIsLoadingModelAnswer(true)
      const token = await getToken()
      const { data } = await axios.post('/api/career/model-answer', {
        question: selectedQuestion.question,
        role: interviewRole,
        level: interviewLevel
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setModelAnswer(data.modelAnswer)
        setActiveFeedbackTab('model')
        toast.success('Expert model answer ready!')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsLoadingModelAnswer(false)
    }
  }

  const handleCopyInterviewContent = (text, key) => {
    if (!text) return
    navigator.clipboard?.writeText(text)
    setCopiedKey(key)
    toast.success('Copied to clipboard!')
    setTimeout(() => setCopiedKey(null), 2000)
  }

  const handleExportInterviewPdf = (type) => {
    const isFeedback = type === 'feedback'
    const content = isFeedback ? answerFeedback : modelAnswer
    if (!content) return toast.error('No content to export')
    const title = isFeedback
      ? `Interview Coaching Assessment: ${selectedQuestion?.question || interviewRole}`
      : `Expert Model Answer: ${selectedQuestion?.question || interviewRole}`
    exportToPdf({
      title,
      content,
      category: isFeedback ? 'Interview Assessment' : 'Model Answer'
    })
  }

  const handleCreateApp = async (e) => {
    e.preventDefault()
    if (userPlan === 'free') {
      toast.error('The Job Application Tracker is exclusive to Pro Creator and Agency plans.', {
        icon: '🔒'
      })
      navigate('/ai/pricing')
      return
    }
    if (!newCompany.trim() || !newJobTitle.trim()) return toast.error('Company and Title are required')

    try {
      const token = await getToken()
      const { data } = await axios.post('/api/career/applications', {
        company: newCompany,
        title: newJobTitle,
        link: newLink,
        status: newStatus,
        notes: newNotes
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        toast.success('Application tracked!')
        setApplications([data.application, ...applications])
        setCreateAppModal(false)
        setNewCompany('')
        setNewJobTitle('')
        setNewLink('')
        setNewNotes('')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  const handleDeleteApp = async (id) => {
    try {
      const token = await getToken()
      const { data } = await axios.delete(`/api/career/applications/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        toast.success('Application deleted')
        setApplications(applications.filter(a => a.id !== id))
      }
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <Briefcase className="w-4 h-4" /> Career Coach
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Career Assistant
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Review your resume, match job requirements, and practice interviews.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-200/60 rounded-xl w-fit overflow-x-auto">
        <button
          onClick={() => setActiveTab('resume')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'resume' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Resume Review</span>
          <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-indigo-100 text-primary">PRO</span>
        </button>
        <button
          onClick={() => setActiveTab('predictor')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === 'predictor' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Brain className="w-3.5 h-3.5" />
          <span>ML Career Predictor</span>
          <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-700">ML</span>
        </button>
        <button
          onClick={() => setActiveTab('match')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'match' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          <span>Job Matcher</span>
          <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-indigo-100 text-primary">PRO</span>
        </button>
        <button
          onClick={() => setActiveTab('roadmap')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'roadmap' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Skill Roadmap</span>
          <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-indigo-100 text-primary">PRO</span>
        </button>
        <button
          onClick={() => setActiveTab('interview')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'interview' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Interview Prep</span>
          <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-indigo-100 text-primary">PRO</span>
        </button>
        <button
          onClick={() => setActiveTab('tracker')}
          className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === 'tracker' ? 'bg-white text-primary shadow-xs' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Briefcase className="w-3.5 h-3.5" />
          <span>Job Tracker</span>
          <span className="text-[10px] font-extrabold px-1.5 py-0.2 rounded bg-indigo-100 text-primary">PRO</span>
        </button>
      </div>

      {/* TAB 1: RESUME ANALYZER */}
      {activeTab === 'resume' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 space-y-5">
            <Card className="p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Resume Analyzer</h3>
              <p className="text-xs text-slate-500">
                Upload PDF or DOCX for explainable ATS scoring, entity extraction, section quality, JD matching &amp; ML suitability.
              </p>

              <form onSubmit={handleAnalyzeResume} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Target Role (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Java Backend Developer"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                  />
                </div>

                <div className="border-2 border-dashed border-slate-200 rounded-xl p-5 text-center">
                  <Upload className="w-6 h-6 mx-auto text-primary mb-1.5" />
                  <p className="text-xs font-semibold text-slate-700">Select Resume File (PDF / DOCX)</p>
                  <input
                    type="file"
                    accept=".pdf,.docx"
                    onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                    className="mt-2 w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:bg-indigo-50 file:text-primary cursor-pointer"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Target Job Description (Optional)
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Paste a JD to compute deterministic skill & keyword match alongside ATS analysis..."
                    value={resumeJd}
                    onChange={(e) => setResumeJd(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                  />
                </div>

                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  className="w-full"
                  disabled={analyzingResume || !resumeFile}
                >
                  {analyzingResume ? 'Running Full Analysis...' : 'Analyze Resume (2 Credits)'}
                </Button>
              </form>
            </Card>

            {resumeHistory.length > 0 && (
              <Card className="p-5 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <HistoryIcon className="w-3.5 h-3.5 text-primary" /> Saved Analysis History ({resumeHistory.length})
                </h4>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {resumeHistory.map((rev) => (
                    <button
                      key={rev.id}
                      type="button"
                      onClick={() => handleLoadHistoricalReview(rev)}
                      className="w-full text-left p-2.5 rounded-xl border border-slate-200/80 hover:border-indigo-200 hover:bg-indigo-50/40 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">{rev.title}</span>
                        <span className="text-[11px] font-mono font-bold text-emerald-700 shrink-0">
                          {rev.data?.atsScore ?? '—'}/100
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {new Date(rev.created_at).toLocaleDateString()}
                        {rev.data?.mlPrediction?.predictedRole ? ` • ML: ${rev.data.mlPrediction.predictedRole}` : ''}
                      </p>
                    </button>
                  ))}
                </div>
              </Card>
            )}
          </div>

          <div className="lg:col-span-8">
            {resumeAnalysis ? (
              <ResumeAnalysisDashboard
                analysis={resumeAnalysis}
                mlPrediction={resumeMlPrediction}
                mlWarning={resumeMlWarning}
                jdMatch={resumeJdMatch}
                onOpenMlPredictor={(ml) => {
                  setMlResult(ml)
                  setActiveTab('predictor')
                }}
              />
            ) : (
              <EmptyState
                title="No resume analyzed yet"
                description="Upload your resume PDF or DOCX (with an optional job description) to view explainable ATS scores, section quality, extracted entities, and ML career suitability."
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 1B: ML CAREER PREDICTOR */}
      {activeTab === 'predictor' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Input Form + Model Metrics + History */}
          <div className="lg:col-span-4 space-y-5">
            <Card className="p-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Brain className="w-4 h-4 text-primary" /> ML Career Classifier
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  TF-IDF + Logistic Regression model predicts top 3 roles, extracts skills, and pairs with a Gemini roadmap.
                </p>
              </div>

              <form onSubmit={handlePredictCareer} className="space-y-4">
                <div className="border-2 border-dashed border-slate-200 rounded-xl p-4 text-center">
                  <Upload className="w-5 h-5 mx-auto text-primary mb-1" />
                  <p className="text-xs font-semibold text-slate-700">Upload Resume (PDF or DOCX)</p>
                  <input
                    type="file"
                    accept=".pdf,.docx"
                    onChange={(e) => setMlFile(e.target.files?.[0] || null)}
                    className="mt-2 w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:bg-indigo-50 file:text-primary cursor-pointer"
                  />
                  {mlFile && (
                    <button
                      type="button"
                      onClick={() => setMlFile(null)}
                      className="text-[11px] text-rose-600 hover:underline mt-1 cursor-pointer"
                    >
                      Clear selected file
                    </button>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Or Paste Resume Text
                  </label>
                  <textarea
                    rows={5}
                    placeholder="Paste skills, projects, and experience if not uploading a file..."
                    value={mlResumeText}
                    onChange={(e) => setMlResumeText(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={mlIncludeRoadmap}
                    onChange={(e) => setMlIncludeRoadmap(e.target.checked)}
                    className="rounded border-slate-300 text-primary"
                  />
                  <span>Generate personalized Gemini learning roadmap</span>
                </label>

                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  className="w-full"
                  disabled={mlLoading || (!mlFile && !mlResumeText.trim())}
                >
                  {mlLoading ? 'Running ML Prediction...' : 'Predict Career Roles (2 Credits)'}
                </Button>
              </form>
            </Card>

            {/* Real Model Evaluation Metrics Card */}
            {mlModelMetrics && (
              <Card className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5 text-primary" /> Model Evaluation Metrics
                  </h4>
                  <Badge variant="primary" size="sm">Scikit-learn</Badge>
                </div>
                <p className="text-[11px] text-slate-500">
                  {mlModelMetrics.modelType} • {mlModelMetrics.datasetSize} samples ({mlModelMetrics.trainSize} train / {mlModelMetrics.testSize} test)
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Test Accuracy</span>
                    <span className="font-extrabold text-slate-900">
                      {((mlModelMetrics.testMetrics?.accuracy || 0) * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Macro F1</span>
                    <span className="font-extrabold text-slate-900">
                      {((mlModelMetrics.testMetrics?.f1Macro || 0) * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">5-Fold CV Acc</span>
                    <span className="font-extrabold text-slate-900">
                      {((mlModelMetrics.cvMetrics?.accuracyMean || 0) * 100).toFixed(2)}%
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Macro Precision</span>
                    <span className="font-extrabold text-slate-900">
                      {((mlModelMetrics.testMetrics?.precisionMacro || 0) * 100).toFixed(2)}%
                    </span>
                  </div>
                </div>
              </Card>
            )}

            {/* Historical Predictions */}
            {mlHistory.length > 0 && (
              <Card className="p-5 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <HistoryIcon className="w-3.5 h-3.5 text-primary" /> Prediction History ({mlHistory.length})
                </h4>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {mlHistory.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => handleLoadHistoricalPrediction(rec)}
                      className="w-full text-left p-2.5 rounded-xl border border-slate-200/80 hover:border-indigo-200 hover:bg-indigo-50/40 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">{rec.predicted_role}</span>
                        <span className="text-[10px] font-semibold text-primary shrink-0">
                          {rec.top_predictions?.[0]?.confidencePct ? `${rec.top_predictions[0].confidencePct}%` : rec.confidence_status}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                        {rec.file_name || 'Pasted Resume'} • {new Date(rec.created_at).toLocaleDateString()}
                      </p>
                    </button>
                  ))}
                </div>
              </Card>
            )}
          </div>

          {/* Right Column: ML Results + Skill Gaps + Gemini Roadmap */}
          <div className="lg:col-span-8 space-y-5">
            {mlResult ? (
              <>
                <Card className="p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary">
                          Primary Predicted Role
                        </span>
                        <Badge variant={mlResult.isLowConfidence ? 'warning' : 'success'} size="sm">
                          {mlResult.confidenceStatus === 'insufficient_signal'
                            ? 'Insufficient Signal'
                            : mlResult.isLowConfidence
                            ? 'Low Confidence'
                            : 'Confident Prediction'}
                        </Badge>
                      </div>
                      <h3 className="text-2xl font-extrabold text-slate-900 mt-1">{mlResult.predictedRole}</h3>
                    </div>
                    <Button
                      size="xs"
                      variant="outline"
                      leftIcon={<FileDown className="w-3.5 h-3.5" />}
                      onClick={handleExportMlReportPDF}
                    >
                      Export PDF
                    </Button>
                  </div>

                  {mlResult.isLowConfidence && (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-800">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        This prediction has low confidence or overlapping cross-domain signals. Consider providing more detailed technical projects and skill keywords for sharper classification.
                      </span>
                    </div>
                  )}

                  {/* Top 3 Predicted Categories */}
                  {mlResult.topPredictions?.length > 0 && (
                    <div className="space-y-2.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Top 3 Suitable Career Categories (Model Probabilities)
                      </span>
                      <div className="space-y-2.5">
                        {mlResult.topPredictions.map((item, idx) => (
                          <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-900">
                                #{idx + 1} {item.role}
                              </span>
                              <span className="font-mono font-bold text-primary">
                                {item.confidencePct}% ({item.requiredCoveragePct}% core skill match)
                              </span>
                            </div>
                            <div className="w-full bg-slate-200/70 rounded-full h-2 overflow-hidden">
                              <div
                                className={`h-2 rounded-full ${idx === 0 ? 'bg-primary' : 'bg-indigo-400'}`}
                                style={{ width: `${Math.max(4, Math.min(100, item.confidencePct))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Model Explanation & Top TF-IDF Signals */}
                  <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-100 space-y-2">
                    <span className="text-xs font-bold text-slate-900 block">Why the ML Model Predicted This</span>
                    <p className="text-xs text-slate-700 leading-relaxed">{mlResult.explanation}</p>
                    {mlResult.topFeatures?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {mlResult.topFeatures.map((f, i) => (
                          <span key={i} className="text-[11px] font-mono px-2 py-0.5 rounded bg-white border border-indigo-200 text-indigo-700">
                            {f.term} (+{f.contribution})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Skill Extraction & Gaps */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 space-y-2">
                      <span className="text-xs font-bold text-emerald-800 uppercase">
                        Matched Role Skills ({mlResult.matchedSkills?.length || 0})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {mlResult.matchedSkills?.length ? mlResult.matchedSkills.map((s, i) => (
                          <span key={i} className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                            ✓ {s}
                          </span>
                        )) : (
                          <span className="text-xs text-slate-500">No direct core skills matched</span>
                        )}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-100 space-y-2">
                      <span className="text-xs font-bold text-rose-800 uppercase">
                        Missing / Recommended Skills ({mlResult.missingSkills?.length || 0})
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {mlResult.missingSkills?.length ? mlResult.missingSkills.map((s, i) => (
                          <span key={i} className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-semibold">
                            + {s}
                          </span>
                        )) : (
                          <span className="text-xs text-emerald-700 font-medium">All tracked role skills covered!</span>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>

                {mlRoadmapWarning && (
                  <Card className="p-4 border-amber-200 bg-amber-50 text-xs text-amber-800">
                    Personalized Gemini roadmap could not be generated: {mlRoadmapWarning}
                  </Card>
                )}

                {mlRoadmap && (
                  <Card className="p-6 space-y-4">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-primary">
                        Gemini Personalized Learning Roadmap
                      </span>
                      <h4 className="text-lg font-bold text-slate-900 mt-0.5">
                        8-Week Plan for {mlRoadmap.targetRole || mlResult.predictedRole}
                      </h4>
                      {mlRoadmap.focusSummary && (
                        <p className="text-xs text-slate-600 mt-1">{mlRoadmap.focusSummary}</p>
                      )}
                    </div>

                    <div className="space-y-3">
                      {mlRoadmap.phases?.map((phase, pIdx) => (
                        <div key={pIdx} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2">
                          <div className="flex items-center justify-between">
                            <h5 className="text-sm font-bold text-slate-900">{phase.phaseName}</h5>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-primary border border-indigo-100">
                              {phase.duration}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {phase.topics?.map((t, i) => (
                              <span key={i} className="text-[11px] px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                                {t}
                              </span>
                            ))}
                          </div>
                          {phase.recommendedProjects?.length > 0 && (
                            <p className="text-xs text-slate-700">
                              <strong>Project:</strong> {phase.recommendedProjects.join(', ')}
                            </p>
                          )}
                          {phase.checklist?.length > 0 && (
                            <ul className="text-xs text-slate-600 list-disc pl-4 space-y-0.5">
                              {phase.checklist.map((c, i) => <li key={i}>{c}</li>)}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

                <AiFeedbackWidget
                  module="ml_career_prediction"
                  responseId={`ml:${mlResult.predictedRole}:${mlResult.topPredictions?.[0]?.confidencePct ?? 0}`}
                  metadata={{
                    predictedRole: mlResult.predictedRole,
                    confidenceStatus: mlResult.confidenceStatus,
                  }}
                  evaluationPayload={{
                    prompt: mlResult.predictedRole,
                    responseText: `${mlResult.explanation || ''} ${(mlRoadmap?.focusSummary || '')}`,
                    context: {
                      topPredictionsCount: mlResult.topPredictions?.length || 0,
                      topConfidencePct: mlResult.topPredictions?.[0]?.confidencePct,
                      isLowConfidence: Boolean(mlResult.isLowConfidence),
                      hasExplanation: Boolean(mlResult.explanation),
                      hasSkillGap: Boolean(mlResult.matchedSkills?.length || mlResult.missingSkills?.length),
                    },
                  }}
                />
              </>
            ) : (
              <EmptyState
                title="No ML career prediction yet"
                description="Upload a PDF or DOCX resume (or paste resume text) to classify your best-fit career roles using Scikit-learn TF-IDF + Logistic Regression."
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 2: JOB DESCRIPTION MATCHER */}
      {activeTab === 'match' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <Card className="p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Match Resume with Target Job Description</h3>
            <p className="text-xs text-slate-500">Compares skills and qualifications side-by-side to highlight critical missing requirements.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">Candidate Resume (Upload PDF/DOCX or Paste)</label>
                  <label className="text-[11px] font-semibold text-primary hover:underline cursor-pointer">
                    <span>{matchResumeFile ? matchResumeFile.name : 'Upload PDF/DOCX'}</span>
                    <input
                      type="file"
                      accept=".pdf,.docx"
                      onChange={(e) => setMatchResumeFile(e.target.files?.[0] || null)}
                      className="sr-only"
                    />
                  </label>
                </div>
                <textarea
                  rows={6}
                  placeholder="Paste experience, skills, and summary from your resume..."
                  value={matchResumeText}
                  onChange={(e) => setMatchResumeText(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-700 block">Paste Target Job Description</label>
                <textarea
                  rows={6}
                  placeholder="Paste requirements, responsibilities, and qualifications..."
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                />
              </div>
            </div>

            <Button
              size="sm"
              variant="primary"
              onClick={handleMatchJob}
              disabled={isMatching}
            >
              {isMatching ? 'Calculating Match Score...' : 'Run Match Analysis'}
            </Button>
          </Card>

          {matchResult && (
            <Card className="p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-4 gap-3">
                <div>
                  <h4 className="text-base font-bold text-slate-900">Job Match Results</h4>
                  <p className="text-xs text-slate-500 mt-0.5">{matchResult.matchExplanation}</p>
                  {matchResult.scoreFormula && (
                    <p className="text-[11px] font-mono text-indigo-700 mt-1">{matchResult.scoreFormula}</p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <span className="text-3xl font-extrabold text-primary">{matchResult.estimatedMatchScore ?? matchResult.matchScore}%</span>
                  <span className="text-xs text-slate-400 block font-medium">Deterministic Match</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-2">
                  <span className="text-xs font-bold text-emerald-800 uppercase">Matched Skills</span>
                  <div className="flex flex-wrap gap-1.5">
                    {matchResult.matchedSkills?.map((s, i) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                        ✓ {s}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-4 bg-rose-50/50 rounded-xl border border-rose-100 space-y-2">
                  <span className="text-xs font-bold text-rose-800 uppercase">Missing Skills &amp; Keywords</span>
                  <div className="flex flex-wrap gap-1.5">
                    {matchResult.missingSkills?.map((s, i) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-semibold">
                        ✗ {s}
                      </span>
                    ))}
                    {matchResult.missingKeywords?.slice(0, 6).map((kw, i) => (
                      <span key={`kw-${i}`} className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-medium">
                        + {kw}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {matchResult.keyRecommendations?.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Tailoring Recommendations</span>
                  {matchResult.keyRecommendations.map((rec, i) => (
                    <div key={i} className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200/70">
                      → {rec}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* TAB 3: SKILL GAP & ROADMAP */}
      {activeTab === 'roadmap' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <Card className="p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Generate Accelerated Career Roadmap</h3>
            <p className="text-xs text-slate-500">Maps out weekly learning milestones, project assignments, and key competencies.</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Target Role</label>
                <input
                  type="text"
                  value={roadmapRole}
                  onChange={(e) => setRoadmapRole(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Current Background</label>
                <input
                  type="text"
                  value={currentSkills}
                  onChange={(e) => setCurrentSkills(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Timeframe</label>
                <select
                  value={timeframe}
                  onChange={(e) => setTimeframe(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                >
                  <option value="4 weeks">4 Weeks (Intensive)</option>
                  <option value="8 weeks">8 Weeks (Balanced)</option>
                  <option value="12 weeks">12 Weeks (Comprehensive)</option>
                </select>
              </div>
            </div>

            <Button
              size="sm"
              variant="primary"
              onClick={handleGenerateRoadmap}
              disabled={isGeneratingRoadmap}
            >
              {isGeneratingRoadmap ? 'Synthesizing Roadmap...' : 'Generate Learning Roadmap'}
            </Button>
          </Card>

          {roadmapResult && (
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                <span className="text-xs font-bold text-slate-700">
                  Curated Roadmap for {roadmapRole} ({roadmapResult.phases?.length || 0} Phases)
                </span>
                <Button
                  size="xs"
                  variant="outline"
                  leftIcon={<FileDown className="w-3.5 h-3.5" />}
                  onClick={handleExportRoadmapPDF}
                >
                  Download Roadmap PDF
                </Button>
              </div>
              {roadmapResult.phases?.map((phase, pIdx) => (
                <Card key={pIdx} className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-base font-bold text-slate-900">{phase.phaseName}</h4>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-primary border border-indigo-100">
                      {phase.duration}
                    </span>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-400">Core Topics</span>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {phase.topics?.map((t, i) => (
                        <span key={i} className="px-2.5 py-0.5 rounded-md text-xs bg-slate-100 text-slate-700">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-400">Milestone Project</span>
                    <p className="text-xs text-slate-800 font-medium mt-0.5 bg-slate-50 p-2.5 rounded-lg border border-slate-200/60">
                      🚀 {phase.recommendedProjects?.join(', ')}
                    </p>
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-400">Weekly Checklist</span>
                    <ul className="text-xs text-slate-600 space-y-1 mt-1 pl-4 list-disc">
                      {phase.checklist?.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: INTERVIEW PREP */}
      {activeTab === 'interview' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <Card className="p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">AI Technical & Scenario Interview Preparation</h3>
            <p className="text-xs text-slate-500">Practice with role-based interview prompts and receive immediate feedback on your answers.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Target Role</label>
                <input
                  type="text"
                  value={interviewRole}
                  onChange={(e) => setInterviewRole(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Experience Level</label>
                <select
                  value={interviewLevel}
                  onChange={(e) => setInterviewLevel(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                >
                  <option value="Junior / Entry">Junior / Entry Level</option>
                  <option value="Mid-Level">Mid-Level Engineer</option>
                  <option value="Senior">Senior Engineer</option>
                  <option value="Staff / Principal">Staff / Principal</option>
                </select>
              </div>
            </div>

            <Button
              size="sm"
              variant="primary"
              onClick={handleGenerateQuestions}
              disabled={isGeneratingQuestions}
            >
              {isGeneratingQuestions ? 'Generating Questions...' : 'Generate Practice Questions'}
            </Button>
          </Card>

          {questions.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Questions List</span>
                {questions.map((q, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      setSelectedQuestion(q)
                      setAnswerFeedback(null)
                      setModelAnswer(null)
                      setUserAnswer('')
                      setActiveFeedbackTab('feedback')
                    }}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      selectedQuestion?.id === q.id
                        ? 'bg-indigo-50 border-primary text-primary font-semibold shadow-2xs'
                        : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">{q.category}</span>
                    <p className="text-xs line-clamp-2">{q.question}</p>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-7 space-y-4">
                {selectedQuestion && (
                  <Card className="p-5 sm:p-6 space-y-5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] uppercase font-bold text-primary bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
                          {selectedQuestion.category}
                        </span>
                        <span className="text-xs text-slate-400 font-medium">
                          {interviewRole} • {interviewLevel}
                        </span>
                      </div>
                      <h4 className="text-base sm:text-lg font-bold text-slate-900 mt-2 leading-snug">
                        {selectedQuestion.question}
                      </h4>
                      <p className="text-xs text-slate-500 mt-1 italic">
                        {selectedQuestion.context}
                      </p>
                    </div>

                    {selectedQuestion.keyPointsExpected?.length > 0 && (
                      <div className="bg-slate-50/80 rounded-xl p-3 border border-slate-100">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                          Evaluation Criteria & Core Signals
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedQuestion.keyPointsExpected.map((pt, i) => (
                            <span key={i} className="text-xs bg-white text-slate-700 px-2.5 py-1 rounded-md border border-slate-200/60 font-medium">
                              • {pt}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-700">
                          Your Practice Answer
                        </label>
                        <span className="text-[11px] text-slate-400">
                          Type an answer or click &apos;View Expert Model Answer&apos;
                        </span>
                      </div>
                      <textarea
                        rows={4}
                        placeholder="Draft how you would respond to the interviewer... or click '💡 View Expert Model Answer' to see a complete, high-scoring answer instantly!"
                        value={userAnswer}
                        onChange={(e) => setUserAnswer(e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all leading-relaxed"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={handleEvaluateAnswer}
                        disabled={isEvaluatingAnswer || !userAnswer.trim()}
                        leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                      >
                        {isEvaluatingAnswer ? 'Evaluating Answer...' : 'Submit Answer for Feedback'}
                      </Button>

                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={handleGetModelAnswer}
                        disabled={isLoadingModelAnswer}
                        className="bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200"
                        leftIcon={<Target className="w-3.5 h-3.5 text-indigo-600" />}
                      >
                        {isLoadingModelAnswer ? 'Generating Model Answer...' : '💡 View Expert Model Answer'}
                      </Button>
                    </div>

                    {(answerFeedback || modelAnswer) && (
                      <div className="mt-5 rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-xs">
                        {/* Tab Switcher Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 gap-2">
                          <div className="flex items-center gap-2">
                            {answerFeedback && (
                              <button
                                onClick={() => setActiveFeedbackTab('feedback')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                  activeFeedbackTab === 'feedback'
                                    ? 'bg-white text-primary shadow-xs border border-slate-200/60'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                                AI Coach Assessment
                              </button>
                            )}

                            {modelAnswer && (
                              <button
                                onClick={() => setActiveFeedbackTab('model')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                                  activeFeedbackTab === 'model'
                                    ? 'bg-white text-emerald-700 shadow-xs border border-slate-200/60'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                <Target className="w-3.5 h-3.5 text-emerald-600" />
                                💡 Expert Model Answer
                              </button>
                            )}
                          </div>

                          {/* Quick Actions (Copy & PDF Export) */}
                          <div className="flex items-center gap-1.5 self-end sm:self-auto">
                            <button
                              onClick={() =>
                                handleCopyInterviewContent(
                                  activeFeedbackTab === 'feedback' ? answerFeedback : modelAnswer,
                                  activeFeedbackTab
                                )
                              }
                              className="inline-flex items-center gap-1 text-xs px-2.5 py-1 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 rounded-lg border border-slate-200 transition-all cursor-pointer"
                              title="Copy text"
                            >
                              {copiedKey === activeFeedbackTab ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  <span className="text-emerald-700 font-medium">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>

                            <button
                              onClick={() => handleExportInterviewPdf(activeFeedbackTab)}
                              className="inline-flex items-center gap-1 text-xs px-2.5 py-1 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 rounded-lg border border-slate-200 transition-all cursor-pointer"
                              title="Download PDF"
                            >
                              <FileDown className="w-3.5 h-3.5 text-slate-500" />
                              <span>Export PDF</span>
                            </button>
                          </div>
                        </div>

                        {/* Content Area Rendered with MarkdownRenderer */}
                        <div className="p-5 sm:p-6 bg-white overflow-y-auto max-h-[600px]">
                          {activeFeedbackTab === 'feedback' && answerFeedback && (
                            <div className="space-y-3">
                              <div className="flex items-center gap-2 mb-2 pb-2 border-b border-slate-100">
                                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                                  <Sparkles className="w-3.5 h-3.5" /> Interview Coach Assessment
                                </span>
                                <span className="text-xs text-slate-400">
                                  Evaluated against {interviewLevel} {interviewRole} expectations
                                </span>
                              </div>
                              <MarkdownRenderer content={answerFeedback} />
                            </div>
                          )}

                          {activeFeedbackTab === 'model' && modelAnswer && (
                            <div className="space-y-3">
                              <div className="flex items-center gap-2 mb-2 pb-2 border-b border-slate-100">
                                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-100">
                                  <Target className="w-3.5 h-3.5 text-emerald-600" /> Benchmark 10/10 Answer
                                </span>
                                <span className="text-xs text-slate-400">
                                  Industry standard for {interviewLevel} {interviewRole}
                                </span>
                              </div>
                              <MarkdownRenderer content={modelAnswer} />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </Card>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: APPLICATION TRACKER */}
      {activeTab === 'tracker' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Job Application Tracker</h3>
              <p className="text-xs text-slate-500">Track outreach, interview stages, and follow-up milestones.</p>
            </div>
            <Button
              size="sm"
              variant="primary"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setCreateAppModal(true)}
            >
              Add Application
            </Button>
          </div>

          {applications.length === 0 ? (
            <EmptyState
              title="No applications tracked"
              description="Keep track of target companies, interview dates, and offer statuses in your private tracker."
              actionLabel="Add First Application"
              onAction={() => setCreateAppModal(true)}
            />
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-4">Company</th>
                    <th className="py-3 px-4">Job Title</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Notes</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {applications.map(app => (
                    <tr key={app.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900">{app.company}</td>
                      <td className="py-3.5 px-4 font-medium text-slate-700">{app.title}</td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          app.status === 'Offer' ? 'bg-emerald-100 text-emerald-800' :
                          app.status === 'Interview' ? 'bg-indigo-100 text-primary' :
                          app.status === 'Applied' ? 'bg-amber-100 text-amber-800' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          {app.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 text-xs truncate max-w-xs">{app.data?.notes || '—'}</td>
                      <td className="py-3.5 px-4 text-slate-400 text-xs">{new Date(app.created_at).toLocaleDateString()}</td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleDeleteApp(app.id)}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL: ADD APPLICATION */}
      {createAppModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-xl border border-slate-200 space-y-4">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">Track New Job Application</h3>

            <form onSubmit={handleCreateApp} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Company Name</label>
                <input
                  type="text"
                  placeholder="e.g. Google, Stripe, OpenAI"
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Job Title</label>
                <input
                  type="text"
                  placeholder="e.g. Senior Software Engineer"
                  value={newJobTitle}
                  onChange={(e) => setNewJobTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                >
                  <option value="Interested">Interested</option>
                  <option value="Applied">Applied</option>
                  <option value="Assessment">Technical Assessment</option>
                  <option value="Interview">Interview</option>
                  <option value="Offer">Offer</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Notes / Links</label>
                <textarea
                  rows={2}
                  placeholder="Referral name, salary range, interview date..."
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setCreateAppModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm">
                  Save Application
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default CareerAssistant
