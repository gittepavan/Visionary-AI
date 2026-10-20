import React, { useState } from 'react'
import {
  Code2,
  Sparkles,
  Clipboard,
  Download,
  Terminal,
  Bug,
  BookOpen,
  Wrench,
  CheckCircle2,
  ShieldCheck,
  Send,
  Copy,
  Check,
  Layers,
  FileDown,
  Maximize2,
  Minimize2
} from 'lucide-react'
import axios from 'axios'
import { useAuth } from '@clerk/clerk-react'
import toast from 'react-hot-toast'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
import { Card, Button, Badge } from '../components/ui'
import { exportToPdf } from '../utils/exportPdf'

axios.defaults.baseURL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && (!import.meta.env.VITE_BASE_URL || import.meta.env.VITE_BASE_URL.includes('localhost'))) ? 'https://visionary-ai-8k4n.onrender.com' : (import.meta.env.VITE_BASE_URL || 'https://visionary-ai-8k4n.onrender.com')

const languages = [
  'JavaScript',
  'TypeScript',
  'Python',
  'Java',
  'C++',
  'Go',
  'SQL',
  'HTML/CSS',
  'C#',
  'Rust',
  'PHP'
]

const taskModes = [
  { id: 'generate', label: 'Code Generator', icon: Code2, desc: 'Generate clean, production-ready code snippets' },
  { id: 'explain', label: 'Explain Code', icon: BookOpen, desc: 'Analyze time/space complexity and algorithms' },
  { id: 'debug', label: 'Debug & Fix', icon: Bug, desc: 'Identify root-cause bugs and vulnerabilities' },
  { id: 'refactor', label: 'Refactor', icon: Wrench, desc: 'Modernize syntax, eliminate code smells' },
  { id: 'tests', label: 'Unit Tests', icon: CheckCircle2, desc: 'Synthesize comprehensive automated test suites' },
  { id: 'review', label: 'PR & Security Review', icon: ShieldCheck, desc: 'Security audit, edge cases, best practices' },
  { id: 'api-tests', label: 'REST API Scenarios', icon: Terminal, desc: 'Generate endpoints, headers, payloads & assertions' }
]

const QuickCode = () => {
  const [selectedLanguage, setSelectedLanguage] = useState(languages[0])
  const [taskType, setTaskType] = useState('generate')
  const [prompt, setPrompt] = useState('')
  const [codeInput, setCodeInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [generatedCode, setGeneratedCode] = useState('')
  const [copied, setCopied] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)

  const { getToken } = useAuth()

  const onSubmitHandler = async (e) => {
    e.preventDefault()
    if (!prompt.trim() && !codeInput.trim()) {
      toast.error('Please provide a prompt or code snippet')
      return
    }

    try {
      setLoading(true)
      setGeneratedCode('')

      const token = await getToken()
      const { data } = await axios.post(
        '/api/ai/generate-quick-code',
        {
          prompt: prompt.trim(),
          codeInput: codeInput.trim(),
          language: selectedLanguage,
          taskType,
          maxTokens: 1200,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      )

      if (data.success) {
        setGeneratedCode(data.code)
        toast.success('Developer response generated!')
      } else {
        toast.error(data.message || 'Failed to generate code')
      }
    } catch (error) {
      toast.error(error.message || 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  const extractCleanCode = (text) => {
    if (!text) return ''
    const match = /```(?:[a-zA-Z0-9_+-]+)?\s*([\s\S]*?)```/.exec(text)
    if (match && match[1]) {
      return match[1].trim()
    }
    return text.trim()
  }

  const handleCopy = () => {
    const cleanCode = extractCleanCode(generatedCode)
    navigator.clipboard.writeText(cleanCode)
    setCopied(true)
    toast.success('Clean runnable code copied!')
    setTimeout(() => setCopied(false), 2000)
  }

  const handleDownload = () => {
    const cleanCode = extractCleanCode(generatedCode)
    const extMap = {
      JavaScript: 'js',
      TypeScript: 'ts',
      Python: 'py',
      Java: 'java',
      'C++': 'cpp',
      Go: 'go',
      SQL: 'sql',
      'HTML/CSS': 'html',
      Rust: 'rs',
      'C#': 'cs',
      PHP: 'php'
    }
    const ext = extMap[selectedLanguage] || 'txt'
    const blob = new Blob([cleanCode], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `solution.${ext}`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`Downloaded solution.${ext}`)
  }

  const handleExportPdf = () => {
    if (!generatedCode) return toast.error('No generated code to export')
    exportToPdf({
      title: `Developer Assistant: ${taskType.toUpperCase()} (${selectedLanguage})`,
      content: generatedCode,
      category: 'Code Analysis & Tests'
    })
  }

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary uppercase tracking-wider">
            <Terminal className="w-4 h-4" /> Coding Assistant
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
            Developer Assistant
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Write clean code, debug syntax errors, and generate unit tests.
          </p>
        </div>
      </div>

      {/* Task Mode Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {taskModes.map(mode => {
          const isSelected = taskType === mode.id
          const Icon = mode.icon
          return (
            <button
              key={mode.id}
              onClick={() => { setTaskType(mode.id); setGeneratedCode('') }}
              className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                isSelected
                  ? 'bg-indigo-50 border-primary text-primary font-bold shadow-2xs'
                  : 'bg-white border-slate-200/80 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <Icon className="w-4 h-4 mb-2" />
              <span className="text-xs leading-snug">{mode.label}</span>
            </button>
          )
        })}
      </div>

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Input Form - collapsible if user expands output */}
        {!isExpanded && (
          <div className="lg:col-span-5">
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Code Generator</h3>
                <span className="text-xs text-primary font-semibold">
                  {taskModes.find(m => m.id === taskType)?.label}
                </span>
              </div>

              <form onSubmit={onSubmitHandler} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">Language</label>
                  <select
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                  >
                    {languages.map(lang => (
                      <option key={lang} value={lang}>{lang}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    {taskType === 'debug' ? 'Error Message or Problem' :
                     taskType === 'api-tests' ? 'API Endpoint Requirements' :
                     'What code do you want to build?'}
                  </label>
                  <textarea
                    rows={taskType === 'generate' ? 5 : 3}
                    placeholder={
                      taskType === 'debug' ? "e.g. TypeError: Cannot read property 'map' of undefined..." :
                      taskType === 'api-tests' ? "e.g. POST /api/v1/auth/register endpoint with validation..." :
                      "Describe the function, algorithm, or component to create..."
                    }
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white font-mono"
                    required={taskType === 'generate'}
                  />
                </div>

                {taskType !== 'generate' && (
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Existing Source Code
                    </label>
                    <textarea
                      rows={6}
                      placeholder="Paste code snippet to analyze, debug, refactor, or test..."
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-800 rounded-xl text-xs sm:text-sm bg-slate-950 text-slate-100 font-mono leading-relaxed"
                    />
                  </div>
                )}

                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  className="w-full"
                  disabled={loading}
                >
                  {loading ? 'Synthesizing Developer Solution...' : 'Execute Task'}
                </Button>
              </form>
            </Card>
          </div>
        )}

        {/* Right Output Terminal */}
        <div className={isExpanded ? 'lg:col-span-12' : 'lg:col-span-7'}>
          <Card className="p-0 overflow-hidden border border-slate-800 bg-slate-950 flex flex-col justify-between shadow-xl">
            {/* Terminal Header Bar */}
            <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500/80"></div>
                <div className="w-3 h-3 rounded-full bg-amber-500/80"></div>
                <div className="w-3 h-3 rounded-full bg-emerald-500/80"></div>
                <span className="ml-2 text-xs font-mono text-slate-400">
                  {selectedLanguage.toLowerCase()}_solution
                </span>
                {generatedCode && (
                  <span className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                    Completed
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {generatedCode && (
                  <>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Copy Code"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Download Source"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleExportPdf}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                      title="Export as PDF"
                    >
                      <FileDown className="w-4 h-4" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  title={isExpanded ? 'Collapse View' : 'Expand Full Width'}
                >
                  {isExpanded ? <Minimize2 className="w-4 h-4 text-indigo-400" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Terminal Body */}
            <div className="p-5 sm:p-6 flex-1 font-mono text-xs text-slate-100 leading-relaxed min-h-[460px]">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 text-slate-400 space-y-3">
                  <Sparkles className="w-7 h-7 animate-spin text-primary" />
                  <p className="font-sans text-sm font-medium text-slate-300">Synthesizing code and verifying syntax...</p>
                </div>
              ) : generatedCode ? (
                <div className="bg-slate-900/80 p-5 rounded-2xl border border-slate-800 shadow-inner">
                  <MarkdownRenderer content={generatedCode} dark={true} />
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-24 text-slate-500 text-center space-y-3 font-sans">
                  <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-600">
                    <Code2 className="w-7 h-7" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-300">Your generated code and review will appear here</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                      Select a development mode above, describe the logic or paste existing code, then click Execute Task.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default QuickCode
