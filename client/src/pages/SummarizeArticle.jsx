import React, { useState } from 'react'
import { Sparkles, Clipboard, FileDown, FileText, Hash } from 'lucide-react'
import api from '../utils/api'
import { useAuth } from '@clerk/clerk-react'
import toast from 'react-hot-toast'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
import AiFeedbackWidget from '../components/AiFeedbackWidget'
import { exportToPdf } from '../utils/exportPdf'
import { Card, CardHeader, CardTitle, CardDescription, CardContent, Textarea, Button, EmptyState, LoadingIndicator } from '../components/ui'

const quickPercentages = [25, 50, 75]

const SummarizeArticle = () => {
  const [inputText, setInputText] = useState('')
  const [reducePercent, setReducePercent] = useState('50')
  const [loading, setLoading] = useState(false)
  const [summary, setSummary] = useState('')
  const [creationId, setCreationId] = useState(null)

  const { getToken } = useAuth()

  const onSubmitHandler = async (e) => {
    e.preventDefault()
    if (!inputText.trim()) {
      toast.error('Please enter text to summarize.')
      return
    }
    const percent = Number(reducePercent)
    if (isNaN(percent) || percent < 1 || percent > 99) {
      toast.error('Please enter a valid reduce percentage between 1 and 99.')
      return
    }

    try {
      setLoading(true)
      const token = await getToken()

      const { data } = await api.post(
        '/api/ai/summarize-article',
        {
          text: inputText,
          reduce_percent: percent,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (data.success) {
        setSummary(data.summary)
        setCreationId(data.creationId || null)
      } else {
        toast.error(data.message || 'Failed to get summary.')
      }
    } catch (error) {
      toast.error(error.message || 'Something went wrong.')
    }
    setLoading(false)
  }

  const handleCopy = () => {
    if (!summary) return
    navigator.clipboard.writeText(summary).then(() => {
      toast.success('Copied summary to clipboard!')
    })
  }

  const handleDownloadPdf = () => {
    if (!summary) return
    exportToPdf({
      title: 'Document Summary',
      content: summary,
      category: 'Summary',
    })
    toast.success('Generated PDF document!')
  }

  const handleDownloadMarkdown = () => {
    if (!summary) return
    const blob = new Blob([summary], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `summary-${Date.now()}.md`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Summary downloaded as Markdown!')
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Document Summarizer
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Condense lengthy articles, transcripts, or notes into concise, digestible summaries.
        </p>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Input Form */}
        <Card className="lg:col-span-5">
          <form onSubmit={onSubmitHandler}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Hash className="w-5 h-5 text-primary stroke-[2]" />
                Source Text & Settings
              </CardTitle>
              <CardDescription>
                Paste your content and specify target compression ratio.
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-5">
              <Textarea
                label="Source Text"
                placeholder="Paste your article, meeting transcript, or notes here..."
                rows={9}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                required
              />

              <div>
                <label className="text-xs font-semibold tracking-wide text-slate-700 block mb-2">
                  Target Length Reduction (%)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={reducePercent}
                    onChange={(e) => {
                      const val = e.target.value
                      if (val === '' || (val.length <= 2 && /^\d*$/.test(val))) {
                        setReducePercent(val)
                      }
                    }}
                    className="w-24 px-3.5 py-2 text-sm bg-white text-slate-900 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none font-semibold"
                  />
                  <div className="flex gap-2">
                    {quickPercentages.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setReducePercent(String(pct))}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          reducePercent === String(pct)
                            ? 'bg-primary text-white border-primary'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-400 mt-1.5">
                  e.g. 50% will reduce the content to roughly half its original length.
                </p>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={loading}
                  className="w-full justify-center"
                  leftIcon={<Sparkles className="w-4 h-4" />}
                >
                  Generate Summary
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>

        {/* Right Column: Result Panel */}
        <Card className="lg:col-span-7 min-h-[460px] flex flex-col justify-between">
          <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <CardTitle>Condensed Summary</CardTitle>
              <CardDescription>Key takeaways and highlights</CardDescription>
            </div>

            {summary && (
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
                message="Summarizing your document..."
                subtext="Extracting key themes and condensing paragraphs with AI."
              />
            ) : !summary ? (
              <EmptyState
                icon={Hash}
                title="No summary generated yet"
                description="Paste an article or text on the left and click 'Generate Summary' to see the condensed output."
              />
            ) : (
              <div className="space-y-4">
                <div className="max-h-[600px] overflow-y-auto pr-2">
                  <MarkdownRenderer content={summary} />
                </div>
                <AiFeedbackWidget
                  module="content_generation"
                  responseId={creationId ? `creation:${creationId}` : `summary:${reducePercent}:${summary.length}`}
                  metadata={{ taskType: 'summarize', language: 'English' }}
                  evaluationPayload={{
                    prompt: inputText.slice(0, 600),
                    responseText: summary,
                    context: {},
                  }}
                />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default SummarizeArticle
