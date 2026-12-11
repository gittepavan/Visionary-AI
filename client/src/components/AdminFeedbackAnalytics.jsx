import React from 'react'
import {
  ThumbsUp,
  ThumbsDown,
  Gauge,
  AlertTriangle,
  TrendingUp,
  BarChart3,
  MessageSquareWarning,
  ShieldAlert,
  Info
} from 'lucide-react'
import { Card } from './ui'

const formatScore = (val) => (val === null || val === undefined ? 'N/A' : `${val}/100`)

const AdminFeedbackAnalytics = ({ analytics }) => {
  if (!analytics) return null

  const summary = analytics.summary || {}
  const trends = Array.isArray(analytics.trends) ? analytics.trends : []
  const evalTrends = Array.isArray(analytics.evaluationTrends) ? analytics.evaluationTrends : []
  const modules = Array.isArray(analytics.modulePerformance) ? analytics.modulePerformance : []
  const problems = Array.isArray(analytics.frequentProblems) ? analytics.frequentProblems : []
  const lowRated = Array.isArray(analytics.lowRatedResponses) ? analytics.lowRatedResponses : []
  const recentEvals = Array.isArray(analytics.recentEvaluations) ? analytics.recentEvaluations : []

  const maxTrendTotal = Math.max(1, ...trends.map((t) => Number(t.total || 0)))
  const maxProblemCount = Math.max(1, ...problems.map((p) => Number(p.count || 0)))

  return (
    <div className="space-y-6">
      {/* Section Header + Epistemic Integrity Notice */}
      <div className="space-y-3">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Gauge className="w-5 h-5 text-primary" /> AI Feedback &amp; Objective Evaluation Analytics
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Anonymized module-wise satisfaction telemetry paired separately with deterministic quality &amp; grounding evaluations.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-indigo-50/80 border border-indigo-200 text-indigo-950 text-xs flex items-start gap-2.5">
          <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Metric Separation Policy:</strong>{' '}
            {analytics.metricIntegrityNotice ||
              'User satisfaction ratings measure subjective experience and do NOT verify factual or ML model accuracy.'}
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">User Feedback Count</span>
          <div className="text-2xl font-extrabold text-slate-900">{summary.totalFeedback || 0}</div>
          <div className="text-[11px] text-slate-500 flex items-center gap-2">
            <span className="text-emerald-700 font-semibold flex items-center gap-0.5">
              <ThumbsUp className="w-3 h-3" /> {summary.thumbsUpCount || 0}
            </span>
            <span className="text-rose-700 font-semibold flex items-center gap-0.5">
              <ThumbsDown className="w-3 h-3" /> {summary.thumbsDownCount || 0}
            </span>
          </div>
        </Card>

        <Card className="p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">User Satisfaction</span>
          <div className="text-2xl font-extrabold text-emerald-700">
            {summary.userSatisfactionPct !== null && summary.userSatisfactionPct !== undefined
              ? `${summary.userSatisfactionPct}%`
              : 'N/A'}
          </div>
          <span className="text-[11px] text-slate-500 block">Subjective thumbs-up ratio</span>
        </Card>

        <Card className="p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Objective Evaluations</span>
          <div className="text-2xl font-extrabold text-slate-900">{summary.totalEvaluations || 0}</div>
          <span className="text-[11px] text-slate-500 block">
            {summary.groundTruthEvaluations || 0} with reference grounding
          </span>
        </Card>

        <Card className="p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Avg Objective Quality</span>
          <div className="text-2xl font-extrabold text-primary">{formatScore(summary.avgObjectiveScore)}</div>
          <span className="text-[11px] text-slate-500 block">
            Rel: {summary.avgRelevanceScore ?? '—'} • Comp: {summary.avgCompletenessScore ?? '—'}
          </span>
        </Card>

        <Card className="p-4 space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Evidence Grounding</span>
          <div className="text-2xl font-extrabold text-indigo-700">{formatScore(summary.avgGroundingScore)}</div>
          <span className="text-[11px] text-slate-500 block">Computed only when sources exist</span>
        </Card>
      </div>

      {/* Trends & Frequent Problem Categories */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-6 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" /> 14-Day Feedback Trend
          </h3>

          {trends.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No feedback events recorded in the last 14 days.</p>
          ) : (
            <div className="space-y-2.5">
              {trends.map((t) => {
                const upWidth = Math.round((t.thumbsUp / maxTrendTotal) * 100)
                const downWidth = Math.round((t.thumbsDown / maxTrendTotal) * 100)
                return (
                  <div key={t.day} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-slate-600">{t.day}</span>
                      <span className="text-slate-600">
                        <strong className="text-emerald-700">{t.thumbsUp} 👍</strong> •{' '}
                        <strong className="text-rose-700">{t.thumbsDown} 👎</strong>{' '}
                        ({t.satisfactionPct ?? 0}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                      {t.thumbsUp > 0 && (
                        <div className="bg-emerald-500 h-full" style={{ width: `${Math.max(4, upWidth)}%` }} />
                      )}
                      {t.thumbsDown > 0 && (
                        <div className="bg-rose-500 h-full" style={{ width: `${Math.max(4, downWidth)}%` }} />
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5 p-6 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" /> Frequent Reported Problems
          </h3>

          {problems.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No negative feedback problem categories reported yet.</p>
          ) : (
            <div className="space-y-2.5">
              {problems.map((p) => {
                const pct = Math.round((p.count / maxProblemCount) * 100)
                return (
                  <div key={p.issue_category} className="space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800 capitalize">
                        {String(p.issue_category).replace(/_/g, ' ')}
                      </span>
                      <span className="font-mono font-bold text-rose-700">{p.count}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                      <div className="bg-rose-500 h-2 rounded-full" style={{ width: `${Math.max(8, pct)}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Objective Evaluation Quality Trends */}
      <Card className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Gauge className="w-4 h-4 text-primary" /> Objective Quality &amp; Grounding Trends ({analytics.windowDays || 30}d)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Daily average heuristic Overall Quality Estimate and Groundedness Indicator across stored evaluations.
            </p>
          </div>
        </div>

        {evalTrends.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No objective evaluation history recorded in this date window.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {evalTrends.slice(-8).map((ev) => (
              <div key={ev.day} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-slate-600">{ev.day}</span>
                  <span className="text-[11px] font-semibold text-primary">{ev.eval_count} evals</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-slate-500">Avg Quality:</span>
                  <span className="font-extrabold text-slate-900">{ev.avg_overall ?? '—'}/100</span>
                </div>
                <div className="text-[11px] text-slate-500 flex justify-between">
                  <span>Rel: {ev.avg_relevance ?? '—'}</span>
                  <span>Ground: {ev.avg_grounding !== null && ev.avg_grounding !== undefined ? ev.avg_grounding : 'N/A'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Module-Wise Performance Breakdown */}
      <Card className="p-6 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" /> Module-Wise Feedback vs. Objective Evaluation Metrics
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Compares user ratings separately from automated relevance, completeness, and evidence grounding scores.
          </p>
        </div>

        {modules.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No module feedback or evaluations recorded yet.</p>
        ) : (
          <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 px-4">Module</th>
                  <th className="py-2.5 px-4">User Ratings (👍 / 👎)</th>
                  <th className="py-2.5 px-4">Satisfaction</th>
                  <th className="py-2.5 px-4">Eval Runs</th>
                  <th className="py-2.5 px-4">Relevance</th>
                  <th className="py-2.5 px-4">Completeness</th>
                  <th className="py-2.5 px-4">Grounding</th>
                  <th className="py-2.5 px-4">Objective Overall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {modules.map((m) => (
                  <tr key={m.module} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-bold text-slate-900 font-mono">{m.module}</td>
                    <td className="py-2.5 px-4">
                      <span className="text-emerald-700 font-semibold">{m.thumbsUp}</span> /{' '}
                      <span className="text-rose-700 font-semibold">{m.thumbsDown}</span>
                    </td>
                    <td className="py-2.5 px-4 font-semibold">
                      {m.userSatisfactionPct !== null ? `${m.userSatisfactionPct}%` : '—'}
                    </td>
                    <td className="py-2.5 px-4 font-mono">{m.evalCount || 0}</td>
                    <td className="py-2.5 px-4 font-mono">{formatScore(m.avgRelevanceScore)}</td>
                    <td className="py-2.5 px-4 font-mono">{formatScore(m.avgCompletenessScore)}</td>
                    <td className="py-2.5 px-4 font-mono">{formatScore(m.avgGroundingScore)}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-primary">
                      {formatScore(m.avgObjectiveScore)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Low-Rated Responses & Recent Evaluations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <MessageSquareWarning className="w-4 h-4 text-rose-600" /> Low-Rated Responses Queue (PII Redacted)
            </h3>
            <span className="text-[11px] text-slate-400">{lowRated.length} shown</span>
          </div>

          {lowRated.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No thumbs-down feedback reported.</p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {lowRated.map((item) => (
                <div key={item.id} className="p-3 rounded-xl bg-rose-50/50 border border-rose-200/70 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-slate-900">{item.module}</span>
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold uppercase">
                        {String(item.issue_category || 'issue').replace(/_/g, ' ')}
                      </span>
                    </div>
                    {item.linked_evaluation_score !== null && item.linked_evaluation_score !== undefined && (
                      <span className="text-[11px] font-mono text-indigo-700 font-semibold">
                        Eval: {item.linked_evaluation_score}/100
                      </span>
                    )}
                  </div>
                  <p className="text-slate-700">
                    {item.comment || <span className="italic text-slate-400">No written comment provided.</span>}
                  </p>
                  <div className="text-[10px] font-mono text-slate-400">
                    Ref: {item.response_id} • {new Date(item.created_at).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-primary" /> Recent Objective Evaluation Log
            </h3>
            <span className="text-[11px] text-slate-400">{recentEvals.length} shown</span>
          </div>

          {recentEvals.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No objective evaluations logged yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {recentEvals.map((ev) => (
                <div key={ev.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-slate-900">{ev.module}</span>
                    <span className="font-mono font-bold text-primary">{ev.overall_score}/100</span>
                  </div>
                  <p className="text-slate-600 text-[11px] leading-relaxed">{ev.evaluation_summary}</p>
                  <div className="flex flex-wrap gap-2 text-[10px] font-mono text-slate-500">
                    <span>Rel: {ev.relevance_score}</span>
                    <span>Comp: {ev.completeness_score}</span>
                    <span>
                      Ground: {ev.ground_truth_available && ev.accuracy_grounding_score !== null ? ev.accuracy_grounding_score : 'N/A'}
                    </span>
                    <span>Clarity: {ev.clarity_score}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}

export default AdminFeedbackAnalytics
