import React, { useState, useEffect } from 'react'
import {
  Sparkles,
  Clipboard,
  FileDown,
  FileText,
  SquarePen,
  Download,
  Copy,
  Check,
  FolderOpen,
  Edit3,
  Eye,
  BookOpen,
  Layers,
  Plus,
  X,
  FolderPlus
} from 'lucide-react'
import api from '../utils/api'
import { useAuth } from '@clerk/clerk-react'
import toast from 'react-hot-toast'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
import AiFeedbackWidget from '../components/AiFeedbackWidget'
import { exportToPdf } from '../utils/exportPdf'
import { Card, Button, Badge } from '../components/ui'

const writingModes = [
  { id: 'article', label: 'Article' },
  { id: 'report', label: 'Analytical Report' },
  { id: 'rewrite', label: 'Rewrite' },
  { id: 'expand', label: 'Expand' },
  { id: 'shorten', label: 'Shorten' }
]

const tones = [
  'Professional',
  'Technical',
  'Academic',
  'Persuasive',
  'Formal',
  'Friendly'
]

const lengths = [
  { length: 800, text: 'Short (~600 words)' },
  { length: 1200, text: 'Medium (~1000 words)' },
  { length: 1800, text: 'Comprehensive (~1500+ words)' }
]

const WriteArticle = () => {
  const { getToken } = useAuth()
  const [mode, setMode] = useState('article')
  const [topic, setTopic] = useState('')
  const [instructions, setInstructions] = useState('')
  const [selectedTone, setSelectedTone] = useState('Professional')
  const [audience, setAudience] = useState('General Tech')
  const [selectedLength, setSelectedLength] = useState(lengths[1])
  const [targetProjectId, setTargetProjectId] = useState('')
  const [projects, setProjects] = useState([])

  const [loading, setLoading] = useState(false)
  const [content, setContent] = useState('')
  const [creationId, setCreationId] = useState(null)
  const [isEditing, setIsEditing] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showNewProjectModal, setShowNewProjectModal] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [creatingProject, setCreatingProject] = useState(false)

  const handleCreateInlineProject = async (e) => {
    e.preventDefault()
    if (!newProjectName.trim()) return toast.error('Please enter a folder name')

    try {
      setCreatingProject(true)
      const token = await getToken()
      const { data } = await api.post(
        '/api/workspace/projects',
        {
          name: newProjectName.trim(),
          description: 'Created from Research & Writing Studio',
          category: 'Research'
        },
        { headers: { Authorization: `Bearer ${token}` } }
      )

      if (data.success && data.project) {
        setProjects((prev) => [data.project, ...prev])
        setTargetProjectId(String(data.project.id))
        setNewProjectName('')
        setShowNewProjectModal(false)
        toast.success(`Folder "${data.project.name}" created and selected!`)
      } else {
        toast.error(data.message || 'Failed to create folder')
      }
    } catch (err) {
      toast.error(err.message || 'Error creating folder')
    } finally {
      setCreatingProject(false)
    }
  }

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const token = await getToken()
        const { data } = await api.get('/api/workspace/projects', {
          headers: { Authorization: `Bearer ${token}` }
        })
        if (data.success) setProjects(data.projects || [])
      } catch (e) {
        console.error(e)
      }
    }
    fetchProjects()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onSubmitHandler = async (e) => {
    e.preventDefault()
    if (!topic.trim()) {
      toast.error('Please enter a topic or text')
      return
    }

    try {
      setLoading(true)
      const token = await getToken()

      const { data } = await api.post(
        '/api/ai/generate-article',
        {
          prompt: topic.trim(),
          length: selectedLength.length,
          tone: selectedTone,
          audience,
          mode,
          instructions,
          projectId: targetProjectId || null
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (data.success) {
        setContent(data.content)
        setCreationId(data.creationId || null)
        setIsEditing(false)
        toast.success('Written draft generated!')
      } else {
        toast.error(data.message || 'Failed to generate content')
      }
    } catch (error) {
      toast.error(error.message || 'Generation failed')
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = () => {
    if (!content) return
    navigator.clipboard.writeText(content)
    setCopied(true)
    toast.success('Copied to clipboard!')
    setTimeout(() => setCopied(false), 2000)
  }

  const handleExportPdf = () => {
    if (!content) return toast.error('No content to export')
    
    // Extract document title from first Markdown header if available
    let docTitle = topic || 'Research & Writing Report'
    const firstHeader = content.split('\n').find(l => /^#+\s+/.test(l.trim()))
    if (firstHeader) {
      docTitle = firstHeader.replace(/^#+\s+/, '').replace(/\*\*/g, '').trim()
    }

    const categoryMap = {
      article: 'Article',
      report: 'Analytical Report',
      analytical: 'Analytical Report',
      rewrite: 'Content Rewrite',
      expand: 'Expanded Draft',
      shorten: 'Executive Summary'
    }
    const categoryName = categoryMap[mode] || 'Analytical Report'

    exportToPdf({
      title: docTitle,
      content,
      category: categoryName
    })
  }

  const handleDownloadMarkdown = () => {
    if (!content) return
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(topic.slice(0, 30) || 'article').replace(/[^a-zA-Z0-9]/g, '_')}.md`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Downloaded Markdown file!')
  }

  const wordCount = content ? content.trim().split(/\s+/).length : 0
  const readingTime = Math.ceil(wordCount / 200)

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <SquarePen className="w-4 h-4" /> Writing Studio
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Research & Writing
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Write articles, essays, and reports with AI in seconds.
          </p>
        </div>
      </div>

      {/* Writing Mode Selector */}
      <div className="flex items-center gap-1.5 p-1 bg-slate-200/60 rounded-xl w-fit overflow-x-auto">
        {writingModes.map(m => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              mode === m.id
                ? 'bg-white text-primary shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Form */}
        <div className="lg:col-span-5">
          <Card className="p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Write New Content</h3>

            <form onSubmit={onSubmitHandler} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">
                  {mode === 'rewrite' || mode === 'expand' || mode === 'shorten' ? 'Your Content to Edit' : 'Topic or Subject'}
                </label>
                <textarea
                  rows={4}
                  placeholder={
                    mode === 'report' ? "e.g. Trends in AI and cloud computing..." :
                    mode === 'rewrite' ? "Paste text here to rewrite and improve..." :
                    "e.g. Future of remote work and digital collaboration..."
                  }
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                  required
                />
              </div>

              {/* Tone Selection */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1.5">Writing Tone</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {tones.map(t => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setSelectedTone(t)}
                      className={`px-2 py-1.5 rounded-lg text-xs font-medium text-center transition-all cursor-pointer ${
                        selectedTone === t
                          ? 'bg-primary text-white font-semibold shadow-2xs'
                          : 'bg-slate-50 border border-slate-200/80 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Audience and Length */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Target Audience</label>
                  <input
                    type="text"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Target Length</label>
                  <select
                    value={selectedLength.length}
                    onChange={(e) => setSelectedLength(lengths.find(l => l.length === parseInt(e.target.value)) || lengths[0])}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                  >
                    {lengths.map(l => (
                      <option key={l.length} value={l.length}>{l.text}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Attach to Project / Folder */}
              <div className="bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <FolderOpen className="w-4 h-4 text-primary" />
                    <span>Save to Workspace Folder</span>
                    <span className="text-[11px] font-normal text-slate-400">(Optional)</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowNewProjectModal(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:text-indigo-700 hover:bg-indigo-50 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Folder</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 leading-normal">
                  Organize this document inside a specific project folder in <strong>My Workspace</strong>, or leave as General Library.
                </p>

                <select
                  value={targetProjectId}
                  onChange={(e) => setTargetProjectId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer"
                >
                  <option value="">📂 No Specific Folder (Saved in General Workspace)</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      📁 {p.name} ({p.category || 'Folder'})
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                  {targetProjectId ? (
                    <span>
                      Will be filed inside folder: <strong className="text-slate-800">{projects.find(p => String(p.id) === String(targetProjectId))?.name}</strong>
                    </span>
                  ) : (
                    <span>
                      Saved automatically to your main <strong className="text-slate-700">My Workspace</strong> library.
                    </span>
                  )}
                </div>
              </div>

              {/* Specific Guidelines */}
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Special Instructions (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Include comparison table, focus on latency..."
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                />
              </div>

              <Button
                type="submit"
                size="sm"
                variant="primary"
                className="w-full"
                disabled={loading || !topic.trim()}
              >
                {loading ? 'Synthesizing Writing Draft...' : 'Generate Document'}
              </Button>
            </form>
          </Card>
        </div>

        {/* Right Output Editor */}
        <div className="lg:col-span-7">
          <Card className="p-0 overflow-hidden border border-slate-200 flex flex-col justify-between min-h-[500px]">
            {/* Action Bar */}
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {isEditing ? 'Editing Document' : 'Document Preview'}
                </span>
                {content && (
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                    <span>{wordCount} words</span>
                    <span>•</span>
                    <span>{readingTime} min read</span>
                  </div>
                )}
              </div>

              {content && (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setIsEditing(!isEditing)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 transition-colors text-xs font-medium flex items-center gap-1 cursor-pointer"
                    title={isEditing ? "Switch to Preview" : "Edit Markdown"}
                  >
                    {isEditing ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                    <span>{isEditing ? 'Preview' : 'Edit'}</span>
                  </button>
                  <button
                    onClick={handleCopy}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 transition-colors cursor-pointer"
                    title="Copy Markdown"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={handleDownloadMarkdown}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 transition-colors cursor-pointer"
                    title="Download Markdown"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <Button
                    size="xs"
                    variant="outline"
                    leftIcon={<FileDown className="w-3 h-3" />}
                    onClick={handleExportPdf}
                  >
                    Export PDF
                  </Button>
                </div>
              )}
            </div>

            {/* Document Content */}
            <div className="p-6 flex-1 overflow-y-auto min-h-[460px]">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-24 text-slate-400 space-y-2">
                  <Sparkles className="w-6 h-6 animate-spin text-primary" />
                  <p className="text-xs">Generating document draft with structured insights...</p>
                </div>
              ) : content ? (
                isEditing ? (
                  <textarea
                    rows={18}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="w-full p-3 font-mono text-xs sm:text-sm text-slate-800 bg-slate-50/50 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />
                ) : (
                  <div className="space-y-4">
                    <MarkdownRenderer content={content} />
                    <AiFeedbackWidget
                      module="content_generation"
                      responseId={creationId ? `creation:${creationId}` : `article:${mode}:${content.length}`}
                      metadata={{ taskType: mode, language: 'English' }}
                      evaluationPayload={{
                        prompt: topic,
                        responseText: content,
                        context: {},
                      }}
                    />
                  </div>
                )
              ) : (
                <div className="flex flex-col items-center justify-center py-24 text-slate-400 text-center space-y-2">
                  <FileText className="w-12 h-12 opacity-30 text-primary" />
                  <p className="text-sm font-semibold text-slate-600">Your generated document will appear here</p>
                  <p className="text-xs text-slate-400 max-w-sm">
                    Configure your subject, choose your tone, and generate formatted articles or reports.
                  </p>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Quick New Folder / Project Modal */}
      {showNewProjectModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-sm w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200 relative">
            <button
              type="button"
              onClick={() => setShowNewProjectModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary">
              <FolderOpen className="w-5 h-5" />
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900 tracking-tight">Create Workspace Folder</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Create a folder in My Workspace to organize related articles, reports, and drafts together.
              </p>
            </div>

            <form onSubmit={handleCreateInlineProject} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700 block mb-1">Folder / Project Name</label>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. AI Engineering Blog, Q3 Marketing..."
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  required
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="flex-1 justify-center text-xs"
                  onClick={() => setShowNewProjectModal(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="flex-1 justify-center text-xs font-bold"
                  disabled={creatingProject || !newProjectName.trim()}
                >
                  {creatingProject ? 'Creating...' : 'Create & Select'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default WriteArticle
