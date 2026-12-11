import React, { useCallback, useEffect, useState } from 'react'
import {
  Code2,
  Sparkles,
  Download,
  Terminal,
  Bug,
  BookOpen,
  Wrench,
  CheckCircle2,
  ShieldCheck,
  ShieldAlert,
  Copy,
  Check,
  FileDown,
  Maximize2,
  Minimize2,
  History,
  Trash2,
  AlertCircle
} from 'lucide-react'
import { useAuth } from '@clerk/clerk-react'
import toast from 'react-hot-toast'
import api from '../utils/api'
import { MarkdownRenderer } from '../components/MarkdownRenderer'
import CodeAnalysisDashboard from '../components/CodeAnalysisDashboard'
import AiFeedbackWidget from '../components/AiFeedbackWidget'
import { Card, Button } from '../components/ui'
import { exportToPdf } from '../utils/exportPdf'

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
  { id: 'audit', label: 'Code & Security Audit', icon: ShieldAlert, desc: 'Static analysis (ESLint/AST), security, performance, tests & AI fix' },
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
  const [taskType, setTaskType] = useState('audit')
  const [analysisFocus, setAnalysisFocus] = useState('comprehensive')
  const [fileName, setFileName] = useState('')
  const [prompt, setPrompt] = useState('')
  const [codeInput, setCodeInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [generatedCode, setGeneratedCode] = useState('')
  const [quickCreationId, setQuickCreationId] = useState(null)
  const [auditResult, setAuditResult] = useState(null)
  const [isHistoryPreview, setIsHistoryPreview] = useState(false)
  const [historyList, setHistoryList] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)

  const { getToken } = useAuth()

  const fetchHistory = useCallback(async () => {
    try {
      setHistoryLoading(true)
      const token = await getToken()
      if (!token) return
      const { data } = await api.get('/api/ai/code-analyses', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (data.success) {
        setHistoryList(Array.isArray(data.analyses) ? data.analyses : [])
      }
    } catch {
      // silent background fetch fallback
    } finally {
      setHistoryLoading(false)
    }
  }, [getToken])

  useEffect(() => {
    fetchHistory()
  }, [fetchHistory])

  const handleLoadHistoryItem = (item) => {
    setIsHistoryPreview(true)
    setErrorMessage('')
    setAuditResult({
      analysisId: item.id,
      language: item.language,
      analysisType: item.analysis_type,
      fileName: item.file_name,
      staticAnalysis: {
        lineCount: item.line_count,
        qualityScore: item.quality_score,
        findings: item.findings || [],
        findingsSummary: item.findings_summary || {},
        scoringBreakdown: item.scoring_breakdown || {},
        scannersUsed: item.scanners_used || [],
        deduplicatedCount: item.findings_summary?.deduplicatedCount || 0,
      },
      aiReview: {
        executiveSummary: item.ai_review_summary?.executiveSummary || '',
        findings: [],
      },
      performanceRecommendations: [],
      unitTests: null,
      codeFix: null,
      disclaimer:
        'Saved audit record: raw source code and secrets are redacted/omitted from database history.',
    })
  }

  const handleDeleteHistoryItem = async (id, e) => {
    e.stopPropagation()
    try {
      const token = await getToken()
      const { data } = await api.delete(`/api/ai/code-analyses/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (data.success) {
        setHistoryList((prev) => prev.filter((item) => item.id !== id))
        if (auditResult?.analysisId === id) {
          setAuditResult(null)
        }
        toast.success('Audit record deleted')
      }
    } catch {
      toast.error('Failed to delete audit record')
    }
  }

  const onSubmitHandler = async (e) => {
    e.preventDefault()
    setErrorMessage('')

    if (taskType === 'audit') {
      if (!codeInput.trim()) {
        toast.error('Please paste source code to analyze')
        return
      }
      if (codeInput.length > 30000) {
        setErrorMessage('Submitted code exceeds the 30,000 character limit.')
        return
      }
      try {
        setLoading(true)
        setAuditResult(null)
        setIsHistoryPreview(false)
        const token = await getToken()
        const { data } = await api.post(
          '/api/ai/code-analyze',
          {
            code: codeInput,
            language: selectedLanguage,
            analysisType: analysisFocus,
            fileName: fileName.trim(),
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        )
        if (data.success) {
          setAuditResult(data)
          toast.success('Static & AI code audit completed!')
          fetchHistory()
        } else {
          setErrorMessage(data.message || 'Code analysis failed')
          toast.error(data.message || 'Code analysis failed')
        }
      } catch (error) {
        const msg = error?.response?.data?.message || error.message || 'Something went wrong'
        setErrorMessage(msg)
        toast.error(msg)
      } finally {
        setLoading(false)
      }
      return
    }

    if (!prompt.trim() && !codeInput.trim()) {
      toast.error('Please provide a prompt or code snippet')
      return
    }

    try {
      setLoading(true)
      setGeneratedCode('')

      const token = await getToken()
      const { data } = await api.post(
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
        setQuickCreationId(data.creationId || null)
        toast.success('Developer response generated!')
      } else {
        setErrorMessage(data.message || 'Failed to generate code')
        toast.error(data.message || 'Failed to generate code')
      }
    } catch (error) {
      const msg = error?.response?.data?.message || error.message || 'Something went wrong'
      setErrorMessage(msg)
      toast.error(msg)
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
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2">
        {taskModes.map(mode => {
          const isSelected = taskType === mode.id
          const Icon = mode.icon
          return (
            <button
              key={mode.id}
              onClick={() => {
                setTaskType(mode.id)
                setGeneratedCode('')
                setErrorMessage('')
              }}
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
          <div className="lg:col-span-5 space-y-4">
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  {taskType === 'audit' ? 'Static & AI Code Audit' : 'Developer Assistant'}
                </h3>
                <span className="text-xs text-primary font-semibold">
                  {taskModes.find(m => m.id === taskType)?.label}
                </span>
              </div>

              <form onSubmit={onSubmitHandler} className="space-y-4">
                <div className={taskType === 'audit' ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : ''}>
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

                  {taskType === 'audit' && (
                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">Analysis Focus</label>
                      <select
                        value={analysisFocus}
                        onChange={(e) => setAnalysisFocus(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white"
                      >
                        <option value="comprehensive">Comprehensive Audit</option>
                        <option value="security">Security Vulnerabilities</option>
                        <option value="review">Code Quality & Review</option>
                        <option value="performance">Performance Review</option>
                        <option value="tests">Unit Test Generation</option>
                        <option value="fix">AI Code Fix</option>
                      </select>
                    </div>
                  )}
                </div>

                {taskType === 'audit' ? (
                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Optional File Name
                    </label>
                    <input
                      type="text"
                      value={fileName}
                      onChange={(e) => setFileName(e.target.value)}
                      placeholder="e.g. authController.js or payment.py"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-xs sm:text-sm bg-white font-mono"
                    />
                  </div>
                ) : (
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
                )}

                {taskType !== 'generate' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">
                        {taskType === 'audit' ? 'Source Code to Inspect' : 'Existing Source Code'}
                      </label>
                      <span className={`text-[11px] font-mono ${codeInput.length > 30000 ? 'text-rose-600 font-bold' : 'text-slate-400'}`}>
                        {codeInput.length.toLocaleString()} / 30,000
                      </span>
                    </div>
                    <textarea
                      rows={taskType === 'audit' ? 10 : 6}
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
                  {loading
                    ? (taskType === 'audit' ? 'Running Static & AI Security Audit...' : 'Synthesizing Developer Solution...')
                    : (taskType === 'audit' ? 'Run Code & Security Audit' : 'Execute Task')}
                </Button>
              </form>
            </Card>

            {/* Saved Audit History */}
            {taskType === 'audit' && (
              <Card className="p-4 space-y-3 bg-white">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
                    <History className="w-3.5 h-3.5 text-primary" /> Audit History
                  </h4>
                  <span className="text-[11px] text-slate-400">{historyList.length} saved</span>
                </div>

                {historyLoading ? (
                  <p className="text-xs text-slate-400 py-3 text-center">Loading history...</p>
                ) : historyList.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3 text-center">
                    No saved code audits yet.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {historyList.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => handleLoadHistoryItem(item)}
                        className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          auditResult?.analysisId === item.id
                            ? 'border-primary bg-indigo-50/50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {item.file_name || `${item.language} (${item.analysis_type})`}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {item.language} • Score {item.quality_score}/100 • {item.findings_summary?.total ?? 0} findings
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteHistoryItem(item.id, e)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 shrink-0 cursor-pointer"
                          title="Delete record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}
          </div>
        )}

        {/* Right Output Area */}
        <div className={isExpanded ? 'lg:col-span-12' : 'lg:col-span-7'}>
          {errorMessage && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {taskType === 'audit' ? (
            loading ? (
              <Card className="p-12 flex flex-col items-center justify-center text-center space-y-3 bg-white">
                <Sparkles className="w-8 h-8 animate-spin text-primary" />
                <p className="text-sm font-semibold text-slate-800">
                  Running ESLint / Python AST Scanners & AI Review...
                </p>
                <p className="text-xs text-slate-500 max-w-sm">
                  Scanning source statically first, then generating contextual review, test suite, and fix suggestions.
                </p>
              </Card>
            ) : auditResult ? (
              <>
                <CodeAnalysisDashboard analysis={auditResult} isHistoryPreview={isHistoryPreview} />
                <AiFeedbackWidget
                  module="quick_code"
                  responseId={auditResult.analysisId ? `code_analysis:${auditResult.analysisId}` : `audit:${auditResult.language}`}
                  metadata={{
                    language: auditResult.language,
                    taskType: 'audit',
                    qualityScore: auditResult.staticAnalysis?.qualityScore,
                  }}
                  evaluationPayload={{
                    prompt: `${auditResult.language} ${auditResult.analysisType || 'audit'}`,
                    responseText: `${auditResult.aiReview?.executiveSummary || ''} ${auditResult.codeFix?.correctedCode || ''}`,
                    context: {
                      scannersExecuted: Boolean(auditResult.staticAnalysis?.scannersUsed?.some((s) => s.executed)),
                      staticFindingsCount: auditResult.staticAnalysis?.findings?.length || 0,
                      hasCodeFix: Boolean(auditResult.codeFix?.correctedCode),
                      hasUnitTests: Boolean(auditResult.unitTests?.testCode),
                    },
                  }}
                />
              </>
            ) : (
              <Card className="p-12 flex flex-col items-center justify-center text-center space-y-3 bg-white min-h-[460px]">
                <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-primary">
                  <ShieldAlert className="w-7 h-7" />
                </div>
                <div className="space-y-1 max-w-md">
                  <p className="text-sm font-bold text-slate-900">
                    Static Security & Code Quality Dashboard
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Paste JavaScript, Python, Java, SQL, or multi-language source code on the left to inspect deterministic ESLint/AST findings, security risks, transparent quality scoring, unit tests, and non-destructive code fixes.
                  </p>
                </div>
              </Card>
            )
          ) : (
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
                  <div className="space-y-4">
                    <div className="bg-slate-900/80 p-5 rounded-2xl border border-slate-800 shadow-inner">
                      <MarkdownRenderer content={generatedCode} dark={true} />
                    </div>
                    <AiFeedbackWidget
                      module="quick_code"
                      responseId={quickCreationId ? `creation:${quickCreationId}` : `quickcode:${selectedLanguage}:${taskType}:${generatedCode.length}`}
                      dark={true}
                      metadata={{ language: selectedLanguage, taskType }}
                      evaluationPayload={{
                        prompt: prompt || codeInput || taskType,
                        responseText: generatedCode,
                        context: {
                          scannersExecuted: false,
                          hasCodeFix: generatedCode.includes('```'),
                          hasUnitTests: taskType === 'tests',
                        },
                      }}
                    />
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
          )}
        </div>
      </div>
    </div>
  )
}

export default QuickCode
