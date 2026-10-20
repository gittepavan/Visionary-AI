import React, { useEffect, useState } from 'react'
import {
  Briefcase,
  FileText,
  Target,
  Compass,
  Mic,
  Plus,
  CheckCircle2,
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
  Check
} from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import toast from 'react-hot-toast'
import { Card, Button, Badge, EmptyState } from '../components/ui'
import { exportToPdf } from '../utils/exportPdf'
import { MarkdownRenderer } from '../components/MarkdownRenderer'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const CareerAssistant = () => {
  const { getToken } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState('resume') // 'resume' | 'match' | 'roadmap' | 'interview' | 'tracker'
  const [userPlan, setUserPlan] = useState('free')
  const [userCredits, setUserCredits] = useState(10)

  // Resume states
  const [resumeFile, setResumeFile] = useState(null)
  const [targetRole, setTargetRole] = useState('')
  const [resumeAnalysis, setResumeAnalysis] = useState(null)
  const [analyzingResume, setAnalyzingResume] = useState(false)

  // Job Matcher states
  const [matchResumeText, setMatchResumeText] = useState('')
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
    } catch (e) {
      // fallback
    }
  }

  useEffect(() => {
    fetchUserData()
    if (activeTab === 'tracker') {
      fetchApplications()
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

    if (!resumeFile) return toast.error('Please select a resume PDF file')

    try {
      setAnalyzingResume(true)
      const token = await getToken()
      const formData = new FormData()
      formData.append('resume', resumeFile)
      if (targetRole) formData.append('targetRole', targetRole)

      const { data } = await axios.post('/api/career/analyze-resume', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      })

      if (data.success) {
        setResumeAnalysis(data.analysis)
        toast.success('Resume analysis complete!')
      } else {
        toast.error(data.message)
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setAnalyzingResume(false)
    }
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

    if (!matchResumeText.trim() || !jobDescription.trim()) {
      return toast.error('Both resume content and job description are required')
    }

    try {
      setIsMatching(true)
      const token = await getToken()
      const { data } = await axios.post('/api/career/match-job', {
        resumeText: matchResumeText,
        jobDescription
      }, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (data.success) {
        setMatchResult(data.match)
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

  const handleExportResumeAnalysisPDF = () => {
    if (!resumeAnalysis) return
    const content = `
# ATS Resume Evaluation & Feedback Report
**Overall Summary:** ${resumeAnalysis.summary || 'Comprehensive Resume Review'}
**ATS Compatibility Score:** ${resumeAnalysis.atsScore || 0} / 100

## Identified Strengths
${(resumeAnalysis.strengths || []).map(s => `- ${s}`).join('\n')}

## Critical Areas for Improvement
${(resumeAnalysis.weaknesses || []).map(w => `- ${w}`).join('\n')}

## Extracted Professional Skills
${(resumeAnalysis.extractedSkills || []).map(k => `- ${k}`).join('\n')}

## High-Impact Recommended Bullet Revisions
${(resumeAnalysis.improvements || []).map(imp => `### ${imp.section || 'Experience Bullet'}\n- **Original:** ${imp.original || ''}\n- **Optimized (Action + Metric):** ${imp.better || ''}\n- **Strategic Rationale:** ${imp.reason || ''}`).join('\n\n')}
`
    exportToPdf({
      title: `Resume ATS Audit: ${targetRole || 'Professional Resume'}`,
      content,
      category: 'Career ATS Audit'
    })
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4">
            <Card className="p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">Upload Resume PDF</h3>
              <p className="text-xs text-slate-500">Check ATS compatibility score, strengths, and recommended improvements.</p>

              <form onSubmit={handleAnalyzeResume} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Target Role (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Senior Full-Stack Engineer"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                  />
                </div>

                <div className="border-2 border-dashed border-slate-200 rounded-xl p-5 text-center">
                  <Upload className="w-6 h-6 mx-auto text-primary mb-1.5" />
                  <p className="text-xs font-semibold text-slate-700">Select Resume File (PDF)</p>
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => setResumeFile(e.target.files[0])}
                    className="mt-2 text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:bg-indigo-50 file:text-primary cursor-pointer"
                  />
                </div>

                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  className="w-full"
                  disabled={analyzingResume || !resumeFile}
                >
                  {analyzingResume ? 'Analyzing Resume...' : 'Analyze Resume'}
                </Button>
              </form>
            </Card>
          </div>

          <div className="lg:col-span-8">
            {resumeAnalysis ? (
              <Card className="p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-4 gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">ATS Evaluation & Analysis</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{resumeAnalysis.summary}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Button
                      size="xs"
                      variant="outline"
                      leftIcon={<FileDown className="w-3.5 h-3.5" />}
                      onClick={handleExportResumeAnalysisPDF}
                    >
                      Export PDF
                    </Button>
                    <div className="text-right">
                      <span className="text-2xl sm:text-3xl font-extrabold text-emerald-600">{resumeAnalysis.atsScore}</span>
                      <span className="text-xs text-slate-400 block font-medium">/ 100 ATS Score</span>
                    </div>
                  </div>
                </div>

                {/* Strengths & Weaknesses */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-2">
                    <span className="text-xs font-bold text-emerald-800 uppercase flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Key Strengths
                    </span>
                    <ul className="text-xs text-slate-700 space-y-1 list-disc pl-4">
                      {resumeAnalysis.strengths?.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 bg-amber-50/50 rounded-xl border border-amber-100 space-y-2">
                    <span className="text-xs font-bold text-amber-800 uppercase flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-amber-600" /> Areas to Improve
                    </span>
                    <ul className="text-xs text-slate-700 space-y-1 list-disc pl-4">
                      {resumeAnalysis.weaknesses?.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Extracted Skills */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Extracted Skills</span>
                  <div className="flex flex-wrap gap-1.5">
                    {resumeAnalysis.extractedSkills?.map((skill, i) => (
                      <span key={i} className="px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Actionable Recommendations */}
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">High-Impact Bullet Recommendations</span>
                  <div className="space-y-1.5">
                    {resumeAnalysis.actionableImprovements?.map((item, i) => (
                      <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 text-xs text-slate-800 leading-relaxed font-normal">
                        💡 {item}
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            ) : (
              <EmptyState
                title="No resume analyzed yet"
                description="Upload your resume PDF to receive ATS scores, identified skill gaps, and bullet point rewrites."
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
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Paste Candidate Resume Content</label>
                <textarea
                  rows={6}
                  placeholder="Paste experience, skills, and summary from your resume..."
                  value={matchResumeText}
                  onChange={(e) => setMatchResumeText(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Paste Target Job Description</label>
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
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h4 className="text-base font-bold text-slate-900">Job Match Results</h4>
                  <p className="text-xs text-slate-500">{matchResult.matchExplanation}</p>
                </div>
                <div className="text-right">
                  <span className="text-3xl font-extrabold text-primary">{matchResult.estimatedMatchScore}%</span>
                  <span className="text-xs text-slate-400 block font-medium">Estimated Match</span>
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
                  <span className="text-xs font-bold text-rose-800 uppercase">Missing / Gaps</span>
                  <div className="flex flex-wrap gap-1.5">
                    {matchResult.missingSkills?.map((s, i) => (
                      <span key={i} className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-semibold">
                        ✗ {s}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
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
