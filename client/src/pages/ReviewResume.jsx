import React, { useState } from 'react'
import { Sparkles, Clipboard, FileDown, FileText, UploadCloud } from 'lucide-react'
import axios from 'axios'
import { useAuth } from '@clerk/clerk-react'
import toast from 'react-hot-toast'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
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

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const ReviewResume = () => {
  const [input, setInput] = useState(null)
  const [loading, setLoading] = useState(false)
  const [content, setContent] = useState('')

  const { getToken } = useAuth()

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      if (file.type !== 'application/pdf') {
        toast.error('Only PDF documents are supported for resume review.')
        return
      }
      setInput(file)
    }
  }

  const onSubmitHandler = async (e) => {
    e.preventDefault()
    if (!input) {
      toast.error('Please upload a PDF resume first')
      return
    }

    try {
      setLoading(true)
      const formData = new FormData()
      formData.append('resume', input)

      const { data } = await axios.post(
        '/api/ai/resume-review',
        formData,
        { headers: { Authorization: `Bearer ${await getToken()}` } }
      )

      if (data.success) {
        setContent(data.content)
      } else {
        toast.error(data.message || 'Failed to review resume')
      }
    } catch (error) {
      toast.error(error.message || 'Something went wrong')
    }
    setLoading(false)
  }

  const handleCopy = () => {
    if (!content) return
    navigator.clipboard.writeText(content).then(() => {
      toast.success('Review copied to clipboard!')
    })
  }

  const handleDownloadPdf = () => {
    if (!content) return
    exportToPdf({
      title: 'Resume Review & ATS Feedback',
      content: content,
      category: 'Career Document',
    })
    toast.success('Generated PDF report!')
  }

  const handleDownloadMarkdown = () => {
    if (!content) return
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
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
          AI Resume Reviewer
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Receive detailed ATS analysis, actionable critiques, and career-boosting suggestions.
        </p>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Upload Form */}
        <Card className="lg:col-span-5">
          <form onSubmit={onSubmitHandler}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary stroke-[2]" />
                Resume Document
              </CardTitle>
              <CardDescription>
                Upload your latest resume in PDF format.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              {/* Dropzone container */}
              <label className="relative border-2 border-dashed border-slate-200 hover:border-primary/60 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors bg-slate-50/50 hover:bg-slate-50 block">
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleFileChange}
                  className="sr-only"
                  required
                />
                {input ? (
                  <div className="space-y-2 py-2">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary mx-auto">
                      <FileText className="w-6 h-6 stroke-[1.8]" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate max-w-xs mx-auto">
                      {input.name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {(input.size / (1024 * 1024)).toFixed(2)} MB • Click to replace PDF
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 py-2">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary mx-auto">
                      <UploadCloud className="w-6 h-6 stroke-[1.8]" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      Upload PDF Resume
                    </p>
                    <p className="text-xs text-slate-400">
                      Standard PDF documents up to 10MB
                    </p>
                  </div>
                )}
              </label>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={loading}
                  className="w-full justify-center"
                  leftIcon={<Sparkles className="w-4 h-4" />}
                >
                  Analyze Resume
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>

        {/* Right Column: Analysis Results Panel */}
        <Card className="lg:col-span-7 min-h-[460px] flex flex-col justify-between">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <CardTitle>Analysis & Recommendations</CardTitle>
              <CardDescription>Comprehensive recruiter & ATS evaluation</CardDescription>
            </div>

            {content && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={<Clipboard className="w-3.5 h-3.5" />}
                  onClick={handleCopy}
                >
                  Copy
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
            )}
          </CardHeader>

          <CardContent className="flex-1 flex flex-col justify-center p-6">
            {loading ? (
              <LoadingIndicator
                message="Analyzing your resume with AI..."
                subtext="Scanning formatting, action verbs, keyword impact, and ATS score."
              />
            ) : !content ? (
              <EmptyState
                icon={FileText}
                title="No analysis report yet"
                description="Upload your PDF resume on the left and click 'Analyze Resume' to review detailed feedback."
              />
            ) : (
              <div className="max-h-[600px] overflow-y-auto pr-2">
                <MarkdownRenderer content={content} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default ReviewResume
