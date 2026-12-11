import { exportToPdf } from './exportPdf'

export const exportStructuredResumePdf = ({ analysis, mlPrediction, jdMatch }) => {
  if (!analysis) return
  const resolvedMatch = jdMatch || analysis.jdMatch
  const resolvedMl = mlPrediction || analysis.mlPrediction
  const profile = analysis.extractedProfile || {}

  const pillarsMd = (analysis.atsBreakdown?.pillars || [])
    .map((p) => `- **${p.label}:** ${p.score} / ${p.maxScore} — ${p.explanation}`)
    .join('\n')

  const sectionsMd = (analysis.sectionQuality || [])
    .map((s) => `- **${s.section} (${s.rating}, ${s.score}/100):** ${s.feedback}`)
    .join('\n')

  const eduMd = (profile.education || [])
    .map((e) => `- **${e.degree || 'Degree'}** — ${e.institution || ''} ${e.year ? `(${e.year})` : ''} ${e.details ? `• ${e.details}` : ''}`)
    .join('\n')

  const expMd = (profile.experience || [])
    .map((e) => `- **${e.role || 'Role'}** at ${e.organization || 'Organization'} ${e.duration ? `(${e.duration})` : ''}`)
    .join('\n')

  const projMd = (profile.projects || [])
    .map((p) => `- **${p.name || 'Project'}** [${(p.techStack || []).join(', ')}]: ${p.impactSummary || ''}`)
    .join('\n')

  const jdMd = resolvedMatch
    ? `\n## Resume vs. Job Description Match (${resolvedMatch.matchScore}%)\n**Formula:** ${resolvedMatch.scoreFormula}\n\n**Matched Skills:** ${(resolvedMatch.matchedSkills || []).join(', ') || 'None'}\n\n**Missing Skills:** ${(resolvedMatch.missingSkills || []).join(', ') || 'None'}\n\n**Missing Keywords:** ${(resolvedMatch.missingKeywords || []).join(', ') || 'None'}\n\n**Explanation:** ${resolvedMatch.matchExplanation || ''}`
    : ''

  const mlMd = resolvedMl
    ? `\n## ML Career Suitability (Separate from ATS Score)\n**Primary Predicted Role:** ${resolvedMl.predictedRole} (${resolvedMl.confidenceStatus})\n\n${(resolvedMl.topPredictions || []).map((p, i) => `${i + 1}. **${p.role}** — ${p.confidencePct}% probability`).join('\n')}\n\n**Matched Role Skills:** ${(resolvedMl.matchedSkills || []).join(', ') || 'None'}\n\n**Missing Role Skills:** ${(resolvedMl.missingSkills || []).join(', ') || 'None'}\n\n**Model Explanation:** ${resolvedMl.explanation || ''}`
    : ''

  const content = `# Structured Resume Analysis Report
**File:** ${analysis.fileName || 'Uploaded Resume'}
${analysis.targetRole ? `**Target Role:** ${analysis.targetRole}\n` : ''}
**Explainable ATS Score:** ${analysis.atsScore ?? 0} / 100
**Scoring Formula:** ${analysis.atsBreakdown?.formulaSummary || 'Weighted 5-pillar rubric'}

## Executive Summary
${analysis.summary || 'No summary generated.'}

## Explainable ATS Score Breakdown
${pillarsMd || 'No breakdown recorded.'}

## Section-Wise Quality Analysis
${sectionsMd || 'No section analysis recorded.'}

## Extracted Profile Entities
**Skills (${(analysis.extractedSkills || profile.skills || []).length}):** ${(analysis.extractedSkills || profile.skills || []).join(', ') || 'None detected'}

### Education
${eduMd || 'No education entries extracted.'}

### Experience
${expMd || 'No work experience entries extracted.'}

### Projects
${projMd || 'No project entries extracted.'}
${jdMd}
${mlMd}

## Key Strengths
${(analysis.strengths || []).map((s) => `- ${s}`).join('\n') || '- None listed'}

## Weaknesses & Formatting Gaps
${(analysis.weaknesses || []).map((w) => `- ${w}`).join('\n') || '- None listed'}

## Actionable Gemini Recommendations
${(analysis.actionableImprovements || []).map((item) => `- ${item}`).join('\n') || '- None listed'}
`

  exportToPdf({
    title: `Resume Analysis Report: ${analysis.fileName || analysis.targetRole || 'Candidate'}`,
    content,
    category: 'Resume Intelligence Report',
    filename: `resume-analysis-${(analysis.fileName || 'report').replace(/\.[^/.]+$/, '')}.pdf`,
  })
}
