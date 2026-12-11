import React, { useMemo, useState } from 'react'
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Bug,
  Zap,
  CheckCircle2,
  Wrench,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Info,
  Cpu,
  Calculator
} from 'lucide-react'
import toast from 'react-hot-toast'
import { Card } from './ui'

const SEVERITIES = ['All', 'Critical', 'High', 'Medium', 'Low', 'Informational']

const SEVERITY_STYLES = {
  Critical: 'bg-rose-100 text-rose-800 border-rose-200',
  High: 'bg-orange-100 text-orange-800 border-orange-200',
  Medium: 'bg-amber-100 text-amber-800 border-amber-200',
  Low: 'bg-sky-100 text-sky-800 border-sky-200',
  Informational: 'bg-slate-100 text-slate-700 border-slate-200',
}

const getScoreBadge = (score) => {
  if (score >= 85) return { label: 'Strong', color: 'text-emerald-700 bg-emerald-50 border-emerald-200' }
  if (score >= 65) return { label: 'Moderate Risk', color: 'text-amber-700 bg-amber-50 border-amber-200' }
  return { label: 'Needs Remediation', color: 'text-rose-700 bg-rose-50 border-rose-200' }
}

const CodeAnalysisDashboard = ({ analysis, isHistoryPreview = false }) => {
  const [activeTab, setActiveTab] = useState('findings')
  const [severityFilter, setSeverityFilter] = useState('All')
  const [sourceFilter, setSourceFilter] = useState('All')
  const [expandedKeys, setExpandedKeys] = useState({})
  const [showScoringMath, setShowScoringMath] = useState(false)
  const [copiedFix, setCopiedFix] = useState(false)
  const [copiedTests, setCopiedTests] = useState(false)

  const staticAnalysis = useMemo(
    () => analysis?.staticAnalysis || {},
    [analysis]
  )
  const staticFindings = useMemo(
    () => (Array.isArray(staticAnalysis.findings) ? staticAnalysis.findings : []),
    [staticAnalysis]
  )
  const aiFindings = useMemo(
    () => (Array.isArray(analysis?.aiReview?.findings) ? analysis.aiReview.findings : []),
    [analysis]
  )

  const combinedFindings = useMemo(() => {
    const taggedStatic = staticFindings.map((f, i) => ({
      ...f,
      _uid: `static-${f.ruleId}-${f.line}-${i}`,
      sourceGroup: 'Static Scanner',
    }))
    const taggedAi = aiFindings.map((f, i) => ({
      ...f,
      _uid: `ai-${f.ruleId || i}-${f.line || 0}-${i}`,
      sourceGroup: 'AI Review',
    }))
    return [...taggedStatic, ...taggedAi]
  }, [staticFindings, aiFindings])

  const filteredFindings = useMemo(() => {
    return combinedFindings.filter((item) => {
      if (severityFilter !== 'All' && item.severity !== severityFilter) return false
      if (sourceFilter !== 'All' && item.sourceGroup !== sourceFilter) return false
      return true
    })
  }, [combinedFindings, severityFilter, sourceFilter])

  if (!analysis) return null

  const qualityScore = Number(staticAnalysis.qualityScore ?? 0)
  const scoreMeta = getScoreBadge(qualityScore)
  const countsBySeverity = staticAnalysis.findingsSummary?.countsBySeverity || {}
  const categoryCounts = staticAnalysis.findingsSummary?.categoryCounts || {}
  const scannersUsed = Array.isArray(staticAnalysis.scannersUsed) ? staticAnalysis.scannersUsed : []
  const scoringBreakdown = staticAnalysis.scoringBreakdown || {}
  const perfItems = Array.isArray(analysis.performanceRecommendations)
    ? analysis.performanceRecommendations
    : []
  const unitTests = analysis.unitTests || null
  const codeFix = analysis.codeFix || null

  const toggleExpand = (uid) => {
    setExpandedKeys((prev) => ({ ...prev, [uid]: !prev[uid] }))
  }

  const copyText = (text, label, setter) => {
    if (!text) return
    navigator.clipboard.writeText(text)
    setter(true)
    toast.success(`${label} copied!`)
    setTimeout(() => setter(false), 2000)
  }

  return (
    <div className="space-y-4">
      {/* Safety Disclaimer Banner */}
      <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-900 flex items-start gap-2.5 text-xs">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-semibold">Security & Execution Scope Notice</p>
          <p className="text-amber-800/90 leading-relaxed">
            {analysis.disclaimer ||
              'Static analysis and AI review identify common bug and vulnerability patterns, but do not guarantee complete security. Generated unit tests are not executed on the backend.'}
          </p>
        </div>
      </div>

      {/* Top Metrics & Score Card */}
      <Card className="p-5 space-y-4 bg-white">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white flex flex-col items-center justify-center shrink-0 shadow-sm">
              <span className="text-xl font-extrabold leading-none">{qualityScore}</span>
              <span className="text-[10px] text-slate-400 mt-0.5">/ 100</span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {analysis.language} Audit Score
                </h3>
                <span className={`text-[11px] px-2 py-0.5 rounded-full border font-semibold ${scoreMeta.color}`}>
                  {scoreMeta.label}
                </span>
                {analysis.fileName && (
                  <span className="text-[11px] font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                    {analysis.fileName}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {staticAnalysis.lineCount || 0} lines scanned • {staticFindings.length} static finding(s)
                {staticAnalysis.deduplicatedCount > 0 && (
                  <> • {staticAnalysis.deduplicatedCount} duplicate(s) merged</>
                )}
                {aiFindings.length > 0 && <> • {aiFindings.length} AI suggestion(s)</>}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowScoringMath((p) => !p)}
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer self-start sm:self-center"
          >
            <Calculator className="w-3.5 h-3.5" />
            {showScoringMath ? 'Hide Score Formula' : 'How Score Is Calculated'}
          </button>
        </div>

        {/* Transparent Scoring Formula */}
        {showScoringMath && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
            <p className="font-semibold text-slate-800">{scoringBreakdown.formula}</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(scoringBreakdown.deductionBreakdown || []).map((row) => (
                <div key={row.severity} className="p-2 rounded-lg bg-white border border-slate-200">
                  <div className="font-semibold text-slate-700">{row.severity}</div>
                  <div className="text-slate-500 mt-0.5">
                    {row.count} × -{row.weightPerFinding} = <strong className="text-slate-900">-{row.deduction}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Severity Counts Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {['Critical', 'High', 'Medium', 'Low', 'Informational'].map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => {
                setActiveTab('findings')
                setSeverityFilter(severityFilter === sev ? 'All' : sev)
              }}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                severityFilter === sev
                  ? 'ring-2 ring-primary/40 border-primary bg-indigo-50/40'
                  : 'border-slate-200 hover:bg-slate-50 bg-white'
              }`}
            >
              <div className="text-[11px] font-semibold text-slate-500">{sev}</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{countsBySeverity[sev] || 0}</div>
            </button>
          ))}
        </div>

        {/* Active Scanners & Category Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-600">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-slate-700 mr-1">Scanners:</span>
            {scannersUsed.map((sc) => (
              <span
                key={sc.name}
                title={sc.skippedReason || `${sc.findingCount} raw diagnostic(s)`}
                className={`px-2 py-0.5 rounded-full border font-medium ${
                  sc.executed
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-500 border-slate-200'
                }`}
              >
                {sc.name}: {sc.executed ? `Ran (${sc.findingCount})` : 'Skipped'}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-3 font-medium text-slate-600">
            <span>Security: {categoryCounts.Security || 0}</span>
            <span>Quality: {categoryCounts.Quality || 0}</span>
            <span>Perf: {categoryCounts.Performance || 0}</span>
          </div>
        </div>

        {/* Executive AI Summary */}
        {analysis.aiReview?.executiveSummary && (
          <div className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-100 text-xs text-slate-700 leading-relaxed">
            <span className="font-bold text-indigo-950 block mb-1">Engineering Assessment:</span>
            {analysis.aiReview.executiveSummary}
            {analysis.aiDegraded && (
              <span className="block mt-1 text-amber-700 font-medium">
                Note: Contextual AI enrichment was unavailable; deterministic static findings are shown in full.
              </span>
            )}
          </div>
        )}
      </Card>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'findings', label: `Findings (${combinedFindings.length})`, icon: ShieldAlert },
          { id: 'performance', label: `Performance (${perfItems.length})`, icon: Zap },
          { id: 'tests', label: 'Unit Tests', icon: CheckCircle2 },
          { id: 'fix', label: 'AI Code Fix', icon: Wrench },
        ].map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-all cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* TAB 1: FINDINGS */}
      {activeTab === 'findings' && (
        <Card className="p-5 space-y-4 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {SEVERITIES.map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    severityFilter === sev
                      ? 'bg-primary text-white border-primary'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>

            <div className="flex gap-1.5">
              {['All', 'Static Scanner', 'AI Review'].map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSourceFilter(src)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    sourceFilter === src
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>
          </div>

          {filteredFindings.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-500">
              <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">
                No findings match the current filter
              </p>
              <p className="text-xs text-slate-500">
                Adjust severity/source filters or review AI recommendations in the other tabs.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredFindings.map((finding) => {
                const isOpen = !!expandedKeys[finding._uid]
                const sevStyle = SEVERITY_STYLES[finding.severity] || SEVERITY_STYLES.Informational
                return (
                  <div
                    key={finding._uid}
                    className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50/40"
                  >
                    <button
                      type="button"
                      onClick={() => toggleExpand(finding._uid)}
                      className="w-full p-3.5 text-left flex items-start justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${sevStyle}`}>
                            {finding.severity}
                          </span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${
                              finding.sourceGroup === 'Static Scanner'
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                : 'bg-purple-50 text-purple-700 border-purple-200'
                            }`}
                          >
                            {finding.sourceGroup === 'Static Scanner' ? 'Static Scanner' : 'AI Review'}
                          </span>
                          {finding.ruleId && (
                            <span className="text-[10px] font-mono bg-slate-200/70 text-slate-700 px-1.5 py-0.5 rounded">
                              {finding.ruleId}
                            </span>
                          )}
                          {finding.line && (
                            <span className="text-[10px] font-mono text-slate-500">
                              Line {finding.line}
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                          {finding.title}
                        </p>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                      )}
                    </button>

                    {isOpen && (
                      <div className="px-4 pb-4 pt-1 border-t border-slate-200/70 bg-white space-y-2.5 text-xs">
                        <p className="text-slate-700 leading-relaxed">{finding.description}</p>
                        {finding.evidence && (
                          <div className="p-2.5 rounded-lg bg-slate-950 text-slate-100 font-mono text-[11px] overflow-x-auto">
                            {finding.evidence}
                          </div>
                        )}
                        {finding.reason && (
                          <p className="text-slate-600">
                            <strong className="text-slate-800">Why it matters: </strong>
                            {finding.reason}
                          </p>
                        )}
                        {finding.recommendation && (
                          <p className="text-emerald-800 bg-emerald-50 border border-emerald-200/70 rounded-lg p-2.5">
                            <strong>Recommended Fix: </strong>
                            {finding.recommendation}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 pt-1">
                          <span>Engine: {finding.scanner || finding.sourceGroup}</span>
                          {finding.confidence && <span>Confidence: {finding.confidence}</span>}
                          {finding.category && <span>Category: {finding.category}</span>}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAB 2: PERFORMANCE */}
      {activeTab === 'performance' && (
        <Card className="p-5 space-y-3 bg-white">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-500" /> Performance Observations
            </h4>
            <span className="text-[11px] text-slate-500">
              Code inspection only (no synthetic runtime benchmarks)
            </span>
          </div>

          {perfItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              {isHistoryPreview
                ? 'Performance recommendations are generated during live code analysis runs.'
                : 'No significant static performance anti-patterns flagged.'}
            </div>
          ) : (
            <div className="space-y-3">
              {perfItems.map((item, idx) => (
                <div key={idx} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{item.title}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                      {item.impact} Impact {item.line ? `• Line ${item.line}` : ''}
                    </span>
                  </div>
                  <p className="text-slate-700">{item.concern}</p>
                  <p className="text-emerald-800 bg-emerald-50 border border-emerald-100 p-2 rounded-lg">
                    <strong>Optimization: </strong>
                    {item.suggestion}
                  </p>
                  <p className="text-[10px] text-slate-400">{item.basis}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: UNIT TESTS */}
      {activeTab === 'tests' && (
        <Card className="p-5 space-y-4 bg-white">
          {!unitTests || (!unitTests.testCode && !(unitTests.testCases || []).length) ? (
            <div className="py-10 text-center text-xs text-slate-500 space-y-1">
              <Bug className="w-6 h-6 text-slate-400 mx-auto" />
              <p>
                {isHistoryPreview
                  ? 'Full generated unit test code is displayed during live runs and omitted from compact history.'
                  : 'No unit test output returned for this run.'}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900">
                      Generated {unitTests.framework} Test Suite
                    </h4>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-semibold">
                      Generated Only • Not Executed
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{unitTests.executionNote}</p>
                </div>

                {unitTests.testCode && (
                  <button
                    type="button"
                    onClick={() => copyText(unitTests.testCode, 'Unit tests', setCopiedTests)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-slate-800 cursor-pointer self-start"
                  >
                    {copiedTests ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    Copy Tests
                  </button>
                )}
              </div>

              {(unitTests.testCases || []).length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {unitTests.testCases.map((tc, i) => (
                    <div key={i} className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="font-semibold text-slate-900 truncate">{tc.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 uppercase font-bold shrink-0">
                          {tc.type}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">{tc.expectedBehavior}</p>
                    </div>
                  ))}
                </div>
              )}

              {unitTests.testCode && (
                <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                  {unitTests.testCode}
                </pre>
              )}
            </>
          )}
        </Card>
      )}

      {/* TAB 4: AI CODE FIX ASSISTANT */}
      {activeTab === 'fix' && (
        <Card className="p-5 space-y-4 bg-white">
          {!codeFix || !codeFix.correctedCode ? (
            <div className="py-10 text-center text-xs text-slate-500 space-y-1">
              <Info className="w-6 h-6 text-slate-400 mx-auto" />
              <p>
                {isHistoryPreview
                  ? 'Raw source code and fix diffs are intentionally omitted from stored DB history to protect privacy.'
                  : 'No automated code fix suggestion available for this snippet.'}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-primary" /> Suggested Code Correction (Non-Destructive)
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Your original source code is preserved unchanged. Review and copy the suggested fix below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(codeFix.correctedCode, 'Corrected code', setCopiedFix)}
                  className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold flex items-center gap-1.5 hover:opacity-95 cursor-pointer self-start"
                >
                  {copiedFix ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  Copy Corrected Code
                </button>
              </div>

              {(codeFix.problemSummary || codeFix.whyBetter) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {codeFix.problemSummary && (
                    <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/70">
                      <span className="font-bold text-rose-900 block mb-1">Identified Problems</span>
                      <p className="text-rose-800/90 leading-relaxed">{codeFix.problemSummary}</p>
                    </div>
                  )}
                  {codeFix.whyBetter && (
                    <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                      <span className="font-bold text-emerald-900 block mb-1">Why This Fix Is Safer & Cleaner</span>
                      <p className="text-emerald-800/90 leading-relaxed">{codeFix.whyBetter}</p>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Original Source (Preserved)
                  </div>
                  <pre className="p-3.5 rounded-xl bg-slate-900 text-slate-300 font-mono text-[11px] overflow-x-auto max-h-96 leading-relaxed">
                    {codeFix.originalCode}
                  </pre>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Suggested Corrected Code
                  </div>
                  <pre className="p-3.5 rounded-xl bg-slate-950 text-emerald-100 font-mono text-[11px] overflow-x-auto max-h-96 leading-relaxed border border-emerald-800/40">
                    {codeFix.correctedCode}
                  </pre>
                </div>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  )
}

export default CodeAnalysisDashboard
