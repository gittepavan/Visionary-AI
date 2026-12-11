import React, { useEffect, useState } from 'react'
import { Sparkles, Clipboard, FileDown, FileText, UploadCloud, History as HistoryIcon } from 'lucide-react'
import axios from 'axios'
import { useAuth } from '@clerk/clerk-react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
import ResumeAnalysisDashboard from '../components/ResumeAnalysisDashboard'
import AiFeedbackWidget from '../components/AiFeedbackWidget'
import { exportStructuredResumePdf } from '../utils/exportResumePdf'
import { exportToPdf } from '../utils/exportPdf'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  EmptyState,
  LoadingIndicator,
} from '../components/ui'

const ReviewResume = () => {
  const [input, setInput] = useState(null)
  const [targetRole, setTargetRole] = useState('')
  const [jobDescription, setJobDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [content, setContent] = useState('')
  const [analysis, setAnalysis] = useState(null)
  const [mlPrediction, setMlPrediction] = useState(null)
  const [mlWarning, setMlWarning] = useState(null)
  const [jdMatch, setJdMatch] = useState(null)
  const [history, setHistory] = useState([])

  const { getToken } = useAuth()
  const navigate = useNavigate()

  const fetchHistory = async () => {
    try {
      const token = await getToken()
      const { data } = await axios.get('/api/ai/resume-reviews', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (data.success) setHistory(data.reviews || [])
    } catch {
      // non-fatal
    }
  }

  useEffect(() => {
    fetchHistory()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      const lower = file.name.toLowerCase()
      const isPdfOrDocx =
        file.type === 'application/pdf' ||
        file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        lower.endsWith('.pdf') ||
        lower.endsWith('.docx')
      if (!isPdfOrDocx) {
        toast.error('Only PDF or DOCX documents are supported for resume review.')
        return
      }
      setInput(file)
    }
  }

  const onSubmitHandler = async (e) => {
    e.preventDefault()
    if (!input) {
      toast.error('Please upload a PDF or DOCX resume first')
      return
    }

    try {
      setLoading(true)
      setMlPrediction(null)
      setMlWarning(null)
      setJdMatch(null)
      const formData = new FormData()
      formData.append('resume', input)
      if (targetRole.trim()) formData.append('targetRole', targetRole.trim())
      if (jobDescription.trim()) formData.append('jobDescription', jobDescription.trim())

      const { data } = await axios.post(
        '/api/ai/resume-review',
        formData,
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      )

      if (data.success) {
        setContent(data.content || '')
        setAnalysis(data.analysis || null)
        setMlPrediction(data.mlPrediction || null)
        setMlWarning(data.mlWarning || null)
        setJdMatch(data.jdMatch || null)
        toast.success('Structured resume analysis complete!')
        fetchHistory()
      } else {
        toast.error(data.message || 'Failed to review resume')
      }
    } catch (error) {
      toast.error(error.message || 'Something went wrong')
    }
    setLoading(false)
  }

  const handleLoadHistory = (rec) => {
    const savedData = rec.data || {}
    setAnalysis(savedData)
    setMlPrediction(savedData.mlPrediction || null)
    setMlWarning(null)
    setJdMatch(savedData.jdMatch || null)
    setContent('')
  }

  const handleCopy = () => {
    const textToCopy = content || analysis?.summary || ''
    if (!textToCopy) return
    navigator.clipboard.writeText(textToCopy).then(() => {
      toast.success('Analysis summary copied to clipboard!')
    })
  }

  const handleDownloadPdf = () => {
    if (analysis) {
      exportStructuredResumePdf({ analysis, mlPrediction, jdMatch })
      toast.success('Generated structured PDF report!')
      return
    }
    if (!content) return
    exportToPdf({
      title: 'Resume Review & ATS Feedback',
      content,
      category: 'Career Document',
    })
    toast.success('Generated PDF report!')
  }

  const handleDownloadMarkdown = () => {
    if (!content && !analysis) return
    const mdText =
      content ||
      `# Resume Analysis (${analysis?.atsScore ?? 0}/100)\n\n${analysis?.summary || ''}\n\n## Actionable Improvements\n${(analysis?.actionableImprovements || []).map((a) => `- ${a}`).join('\n')}`
    const blob = new Blob([mdText], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `resume-review-${Date.now()}.md`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Review downloaded as Markdown!')
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          AI Resume Analyzer
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Explainable ATS rubric scoring, entity &amp; section quality analysis, optional JD matching, and ML career suitability.
        </p>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Upload Form + History */}
        <div className="lg:col-span-4 space-y-5">
          <Card>
            <form onSubmit={onSubmitHandler}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary stroke-[2]" />
                  Resume Document
                </CardTitle>
                <CardDescription>
                  Upload your latest resume in PDF or DOCX format.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Target Role (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Full Stack Developer"
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                  />
                </div>

                {/* Dropzone container */}
                <label className="relative border-2 border-dashed border-slate-200 hover:border-primary/60 rounded-2xl p-5 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-slate-50/50 hover:bg-slate-50 block">
                  <input
                    type="file"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleFileChange}
                    className="sr-only"
                    required
                  />
                  {input ? (
                    <div className="space-y-1.5 py-1">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary mx-auto">
                        <FileText className="w-5 h-5 stroke-[1.8]" />
                      </div>
                      <p className="text-xs font-semibold text-slate-900 truncate max-w-[220px] mx-auto">
                        {input.name}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {(input.size / (1024 * 1024)).toFixed(2)} MB • Click to replace
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5 py-1">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary mx-auto">
                        <UploadCloud className="w-5 h-5 stroke-[1.8]" />
                      </div>
                      <p className="text-xs font-semibold text-slate-800">
                        Upload PDF or DOCX Resume
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Up to 5MB
                      </p>
                    </div>
                  )}
                </label>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Job Description (Optional)
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Paste a target JD to include deterministic skill & keyword matching..."
                    value={jobDescription}
                    onChange={(e) => setJobDescription(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs bg-white"
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={loading}
                  className="w-full justify-center"
                  leftIcon={<Sparkles className="w-4 h-4" />}
                >
                  Analyze Resume (2 Credits)
                </Button>
              </CardContent>
            </form>
          </Card>

          {history.length > 0 && (
            <Card className="p-5 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <HistoryIcon className="w-3.5 h-3.5 text-primary" /> Saved History ({history.length})
              </h4>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {history.map((rev) => (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => handleLoadHistory(rev)}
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
                    </p>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Right Column: Analysis Results Dashboard */}
        <div className="lg:col-span-8 space-y-4">
          {loading ? (
            <Card className="p-8">
              <LoadingIndicator
                message="Running explainable ATS, entity extraction & ML suitability analysis..."
                subtext="Evaluating sections, quantified impact, canonical skills, and role predictions."
              />
            </Card>
          ) : analysis ? (
            <>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Clipboard className="w-3.5 h-3.5" />}
                  onClick={handleCopy}
                >
                  Copy Summary
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<FileText className="w-3.5 h-3.5" />}
                  onClick={handleDownloadMarkdown}
                >
                  Markdown
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<FileDown className="w-3.5 h-3.5" />}
                  onClick={handleDownloadPdf}
                >
                  Download PDF
                </Button>
              </div>
              <ResumeAnalysisDashboard
                analysis={analysis}
                mlPrediction={mlPrediction}
                mlWarning={mlWarning}
                jdMatch={jdMatch}
                onOpenMlPredictor={() => navigate('/ai/career')}
              />
              <AiFeedbackWidget
                module="resume_analysis"
                responseId={`resume:${analysis.atsScore}:${mlPrediction?.predictedRole || targetRole || 'general'}`}
                metadata={{
                  atsScore: analysis.atsScore,
                  jdMatchScore: jdMatch?.matchScore ?? null,
                  predictedRole: mlPrediction?.predictedRole || null,
                }}
                evaluationPayload={{
                  prompt: targetRole || 'Resume ATS Analysis',
                  responseText: `${analysis.summary || ''} ${(analysis.improvementSuggestions || []).join(' ')}`,
                  context: {
                    atsScore: analysis.atsScore,
                    extractedSkillsCount: analysis.extractedSkills?.length || 0,
                    hasSuggestions: Boolean(analysis.improvementSuggestions?.length),
                    rubricConsistent: true,
                  },
                }}
              />
            </>
          ) : content ? (
            <Card className="p-6">
              <MarkdownRenderer content={content} />
            </Card>
          ) : (
            <Card className="min-h-[460px] flex items-center justify-center p-6">
              <EmptyState
                icon={FileText}
                title="No analysis report yet"
                description="Upload your PDF or DOCX resume on the left to view explainable ATS rubric scoring, section quality, extracted entities, and ML career suitability."
              />
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

export default ReviewResume
