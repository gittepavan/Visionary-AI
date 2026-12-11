import React from 'react'
import {
  CheckCircle2,
  AlertTriangle,
  Brain,
  FileDown,
  Target,
  GraduationCap,
  Briefcase,
  FolderGit2,
  Layers,
  Sparkles,
  ArrowRight,
  Info
} from 'lucide-react'
import { Card, Badge, Button } from './ui'
import { exportStructuredResumePdf } from '../utils/exportResumePdf'

const getRatingVariant = (rating = '') => {
  const lower = rating.toLowerCase()
  if (lower === 'strong') return 'success'
  if (lower === 'good') return 'primary'
  if (lower === 'missing') return 'danger'
  return 'warning'
}

const ResumeAnalysisDashboard = ({
  analysis,
  mlPrediction,
  mlWarning,
  jdMatch,
  onOpenMlPredictor,
}) => {
  if (!analysis) return null

  const resolvedMl = mlPrediction || analysis.mlPrediction || null
  const resolvedJd = jdMatch || analysis.jdMatch || null
  const profile = analysis.extractedProfile || {}
  const skills = analysis.extractedSkills || profile.skills || []
  const pillars = analysis.atsBreakdown?.pillars || []

  const atsScore = Number(analysis.atsScore || 0)
  const atsColor =
    atsScore >= 80 ? 'text-emerald-600' : atsScore >= 60 ? 'text-indigo-600' : 'text-amber-600'

  return (
    <div className="space-y-5">
      {/* Header & Top Metrics Row */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-extrabold text-slate-900">
                Resume Intelligence Dashboard
              </h3>
              {analysis.fileName && (
                <Badge variant="neutral" size="sm">{analysis.fileName}</Badge>
              )}
              {analysis.targetRole && (
                <Badge variant="primary" size="sm">Target: {analysis.targetRole}</Badge>
              )}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{analysis.summary}</p>
          </div>

          <Button
            size="sm"
            variant="primary"
            leftIcon={<FileDown className="w-3.5 h-3.5" />}
            onClick={() => exportStructuredResumePdf({ analysis, mlPrediction: resolvedMl, jdMatch: resolvedJd })}
            className="shrink-0"
          >
            Download PDF Report
          </Button>
        </div>

        {/* 3 Distinct Metric Summary Cards (ATS vs JD Match vs ML Prediction kept separate) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Explainable ATS Score */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
              Explainable ATS Score
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className={`text-3xl font-black ${atsColor}`}>{atsScore}</span>
              <span className="text-xs font-semibold text-slate-400">/ 100</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Computed deterministically across 5 weighted resume pillars ({analysis.atsBreakdown?.wordCount || 0} words).
            </p>
          </div>

          {/* Card 2: JD Match or Extracted Skills */}
          {resolvedJd ? (
            <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200/80 space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 block">
                Job Description Match
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black text-primary">{resolvedJd.matchScore}%</span>
                <Badge variant={resolvedJd.matchScore >= 75 ? 'success' : resolvedJd.matchScore >= 45 ? 'primary' : 'warning'} size="sm">
                  {resolvedJd.experienceMatch}
                </Badge>
              </div>
              <p className="text-[11px] text-slate-600 leading-snug">
                65% Skill Match ({resolvedJd.breakdown?.matchedSkillCount}/{resolvedJd.breakdown?.totalJdSkillCount}) + 35% Keyword Overlap.
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Extracted Profile Signals
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-black text-slate-900">{skills.length}</span>
                <span className="text-xs font-semibold text-slate-500">Skills</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-snug">
                {(profile.experience || []).length} experience • {(profile.projects || []).length} projects • {(profile.education || []).length} education
              </p>
            </div>
          )}

          {/* Card 3: Separate ML Career Model Output */}
          <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                ML Career Classifier
              </span>
              <span className="text-[10px] font-semibold text-emerald-700">Separate from ATS</span>
            </div>
            {resolvedMl ? (
              <>
                <div className="text-base font-extrabold text-slate-900 truncate" title={resolvedMl.predictedRole}>
                  {resolvedMl.predictedRole}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={resolvedMl.isLowConfidence ? 'warning' : 'success'} size="sm">
                    {resolvedMl.topPredictions?.[0]?.confidencePct ?? 0}% ML probability
                  </Badge>
                </div>
              </>
            ) : (
              <p className="text-xs text-amber-700">
                {mlWarning || 'ML microservice unavailable for this run.'}
              </p>
            )}
          </div>
        </div>

        {/* Explainable ATS Breakdown Bars */}
        {pillars.length > 0 && (
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-primary" />
                How Your ATS Score ({atsScore}/100) Was Calculated
              </span>
              <span className="text-[11px] text-slate-400">
                {analysis.atsBreakdown?.scoringMethod}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {pillars.map((pillar) => {
                const pct = pillar.maxScore > 0 ? Math.round((pillar.score / pillar.maxScore) * 100) : 0
                return (
                  <div key={pillar.id} className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/70 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">{pillar.label}</span>
                      <span className="font-mono font-bold text-primary">
                        {pillar.score} / {pillar.maxScore}
                      </span>
                    </div>
                    <div className="w-full bg-slate-200/80 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-2 rounded-full ${pct >= 75 ? 'bg-emerald-500' : pct >= 50 ? 'bg-primary' : 'bg-amber-500'}`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 leading-snug">{pillar.explanation}</p>
                    {pillar.missingSignals?.length > 0 && (
                      <p className="text-[10px] text-amber-700 font-medium">
                        Missing: {pillar.missingSignals.join(', ')}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </Card>

      {/* Section-Wise Resume Quality Analysis */}
      {analysis.sectionQuality?.length > 0 && (
        <Card className="p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary" /> Section-Wise Quality Analysis
            </h4>
            <span className="text-xs text-slate-400">{analysis.sectionQuality.length} sections evaluated</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {analysis.sectionQuality.map((sec, idx) => (
              <div key={idx} className="p-3.5 rounded-xl border border-slate-200/80 bg-white space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">{sec.section}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-mono font-bold text-slate-700">{sec.score ?? 0}/100</span>
                    <Badge variant={getRatingVariant(sec.rating)} size="sm">{sec.rating}</Badge>
                  </div>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-primary h-1.5 rounded-full"
                    style={{ width: `${Math.max(5, Math.min(100, Number(sec.score) || 0))}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{sec.feedback}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Extracted Entities: Skills, Education, Experience, Projects */}
      <Card className="p-6 space-y-5">
        <h4 className="text-sm font-bold text-slate-900">Extracted Resume Entities</h4>

        {/* Skills */}
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Detected Technical &amp; Domain Skills ({skills.length})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {skills.length > 0 ? skills.map((skill, i) => (
              <span key={i} className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200/60">
                {skill}
              </span>
            )) : (
              <span className="text-xs text-slate-400">No explicit skills extracted.</span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
          {/* Education */}
          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/70 space-y-2.5">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <GraduationCap className="w-4 h-4 text-primary" /> Education ({(profile.education || []).length})
            </span>
            {(profile.education || []).length > 0 ? (
              <div className="space-y-2">
                {profile.education.map((edu, i) => (
                  <div key={i} className="text-xs bg-white p-2.5 rounded-lg border border-slate-200/60">
                    <p className="font-bold text-slate-900">{edu.degree || 'Degree'}</p>
                    <p className="text-slate-600 text-[11px]">{edu.institution}{edu.year ? ` • ${edu.year}` : ''}</p>
                    {edu.details && <p className="text-slate-400 text-[10px] mt-0.5">{edu.details}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">No education entries extracted.</p>
            )}
          </div>

          {/* Experience */}
          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/70 space-y-2.5">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Briefcase className="w-4 h-4 text-primary" /> Experience ({(profile.experience || []).length})
            </span>
            {(profile.experience || []).length > 0 ? (
              <div className="space-y-2">
                {profile.experience.map((exp, i) => (
                  <div key={i} className="text-xs bg-white p-2.5 rounded-lg border border-slate-200/60 space-y-1">
                    <p className="font-bold text-slate-900">{exp.role || 'Role'}</p>
                    <p className="text-slate-600 text-[11px]">{exp.organization}{exp.duration ? ` • ${exp.duration}` : ''}</p>
                    {exp.highlights?.slice(0, 2).map((h, hIdx) => (
                      <p key={hIdx} className="text-[10px] text-slate-500">• {h}</p>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">No work experience entries extracted.</p>
            )}
          </div>

          {/* Projects */}
          <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/70 space-y-2.5">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <FolderGit2 className="w-4 h-4 text-primary" /> Projects ({(profile.projects || []).length})
            </span>
            {(profile.projects || []).length > 0 ? (
              <div className="space-y-2">
                {profile.projects.map((proj, i) => (
                  <div key={i} className="text-xs bg-white p-2.5 rounded-lg border border-slate-200/60 space-y-1">
                    <p className="font-bold text-slate-900">{proj.name || 'Project'}</p>
                    {proj.techStack?.length > 0 && (
                      <p className="text-[10px] font-mono text-indigo-700">{proj.techStack.join(', ')}</p>
                    )}
                    {proj.impactSummary && <p className="text-[11px] text-slate-500">{proj.impactSummary}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">No project entries extracted.</p>
            )}
          </div>
        </div>
      </Card>

      {/* Resume vs Job Description Match (if JD provided) */}
      {resolvedJd && (
        <Card className="p-6 space-y-4 border-indigo-200/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Target className="w-4 h-4 text-primary" /> Resume-to-Job-Description Match Analysis
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">{resolvedJd.scoreFormula}</p>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-primary">{resolvedJd.matchScore}%</span>
              <span className="text-[11px] text-slate-400 block">Deterministic Match</span>
            </div>
          </div>

          <p className="text-xs text-slate-700 leading-relaxed">{resolvedJd.matchExplanation}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-2">
              <span className="text-xs font-bold text-emerald-800 uppercase">
                Matched JD Skills ({resolvedJd.matchedSkills?.length || 0})
              </span>
              <div className="flex flex-wrap gap-1.5">
                {resolvedJd.matchedSkills?.length ? resolvedJd.matchedSkills.map((s, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                    ✓ {s}
                  </span>
                )) : <span className="text-xs text-slate-500">None</span>}
              </div>
            </div>

            <div className="p-3.5 bg-rose-50/50 rounded-xl border border-rose-100 space-y-2">
              <span className="text-xs font-bold text-rose-800 uppercase">
                Missing Skills &amp; Keywords
              </span>
              <div className="flex flex-wrap gap-1.5">
                {resolvedJd.missingSkills?.map((s, i) => (
                  <span key={`ms-${i}`} className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-semibold">
                    ✗ {s}
                  </span>
                ))}
                {resolvedJd.missingKeywords?.slice(0, 6).map((kw, i) => (
                  <span key={`mk-${i}`} className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-medium">
                    + {kw}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {resolvedJd.keyRecommendations?.length > 0 && (
            <div className="space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">JD Tailoring Actions</span>
              {resolvedJd.keyRecommendations.map((rec, i) => (
                <div key={i} className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-200/70">
                  → {rec}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* ML Career Suitability & Skill Gap Panel (kept distinct from ATS score) */}
      {resolvedMl && (
        <Card className="p-6 space-y-4 bg-indigo-50/30 border-indigo-200/80">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-3">
            <div>
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Brain className="w-4 h-4 text-primary" />
                ML Career Suitability &amp; Skill Gap (TF-IDF + Logistic Regression)
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Model probabilities reflect role classification confidence and are calculated independently of your ATS formatting score.
              </p>
            </div>
            {onOpenMlPredictor && (
              <button
                type="button"
                onClick={() => onOpenMlPredictor(resolvedMl)}
                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Open Full ML Predictor</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {resolvedMl.topPredictions?.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {resolvedMl.topPredictions.map((pred, idx) => (
                <div key={idx} className="p-3 rounded-xl bg-white border border-indigo-100 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-900 truncate">#{idx + 1} {pred.role}</span>
                    <span className="font-mono font-bold text-primary shrink-0">{pred.confidencePct}%</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full ${idx === 0 ? 'bg-primary' : 'bg-indigo-400'}`}
                      style={{ width: `${Math.max(4, Math.min(100, pred.confidencePct))}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 block">
                    Core skill coverage: {pred.requiredCoveragePct}%
                  </span>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs text-slate-700 leading-relaxed">{resolvedMl.explanation}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-white rounded-xl border border-emerald-100">
              <span className="text-[11px] font-bold text-emerald-800 uppercase block mb-1.5">
                Matched Role Skills ({resolvedMl.matchedSkills?.length || 0})
              </span>
              <div className="flex flex-wrap gap-1">
                {(resolvedMl.matchedSkills || []).map((s, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[11px] font-medium border border-emerald-200/70">
                    ✓ {s}
                  </span>
                ))}
              </div>
            </div>
            <div className="p-3 bg-white rounded-xl border border-rose-100">
              <span className="text-[11px] font-bold text-rose-800 uppercase block mb-1.5">
                Skill Gaps for {resolvedMl.predictedRole} ({resolvedMl.missingSkills?.length || 0})
              </span>
              <div className="flex flex-wrap gap-1">
                {(resolvedMl.missingSkills || []).slice(0, 10).map((s, i) => (
                  <span key={i} className="px-2 py-0.5 rounded bg-rose-50 text-rose-800 text-[11px] font-medium border border-rose-200/70">
                    + {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Strengths, Weaknesses & Gemini Actionable Improvements */}
      <Card className="p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-2">
            <span className="text-xs font-bold text-emerald-800 uppercase flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Key Strengths
            </span>
            <ul className="text-xs text-slate-700 space-y-1 list-disc pl-4">
              {analysis.strengths?.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>

          <div className="p-4 bg-amber-50/50 rounded-xl border border-amber-100 space-y-2">
            <span className="text-xs font-bold text-amber-800 uppercase flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" /> Weaknesses &amp; Gaps
            </span>
            <ul className="text-xs text-slate-700 space-y-1 list-disc pl-4">
              {analysis.weaknesses?.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" /> Actionable Gemini Improvement Suggestions
          </span>
          {analysis.experienceQuality && (
            <p className="text-xs text-slate-600 italic">{analysis.experienceQuality}</p>
          )}
          <div className="space-y-2">
            {analysis.actionableImprovements?.map((item, i) => (
              <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 text-xs text-slate-800 leading-relaxed">
                💡 {item}
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  )
}

export default ResumeAnalysisDashboard
