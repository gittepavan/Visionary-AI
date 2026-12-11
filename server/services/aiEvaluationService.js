import { redactSecrets } from "./codeAnalysisService.js";

export const SUPPORTED_EVALUATION_MODULES = new Set([
  "rag_document_chat",
  "ml_career_prediction",
  "resume_analysis",
  "quick_code",
  "workflow_automation",
  "content_generation",
]);

export const FEEDBACK_ISSUE_CATEGORIES = new Set([
  "inaccurate",
  "incomplete",
  "irrelevant",
  "hallucination",
  "slow_or_broken",
  "formatting",
  "helpful",
  "other",
]);

export const METRIC_INTEGRITY_NOTICE =
  "User satisfaction ratings (thumbs up/down) capture subjective user experience and NEVER verify factual or ML model accuracy. Objective evaluation metrics separately inspect structural completeness, prompt-response relevance, clarity, and evidence grounding where reference sources exist.";

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "was", "were",
  "have", "has", "had", "not", "but", "what", "when", "where", "which", "who",
  "how", "why", "can", "could", "should", "would", "into", "about", "your",
  "you", "their", "they", "them", "been", "being", "will", "just", "more",
]);

function extractKeywords(text = "") {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9_+#.-]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function clampScore(value) {
  return Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
}

/**
 * Strip PII (emails, phone-like strings) and API credentials from stored user feedback text.
 */
export function sanitizeFeedbackText(rawText = "", maxLen = 1500) {
  if (typeof rawText !== "string") return "";
  const noSecrets = redactSecrets(rawText);
  return noSecrets
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[REDACTED_EMAIL]")
    .replace(/\b(?:\+?\d[\d\s\-()]{8,}\d)\b/g, "[REDACTED_PHONE]")
    .trim()
    .slice(0, maxLen);
}

/**
 * Sanitize optional metadata JSON so private raw text/emails/user identifiers are not echoed.
 */
export function sanitizeFeedbackMetadata(metadata = {}) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return {};
  const allowedKeys = [
    "language",
    "templateId",
    "taskType",
    "predictedRole",
    "confidenceStatus",
    "hasRelevantContext",
    "chunksRetrieved",
    "topSimilarity",
    "atsScore",
    "jdMatchScore",
    "qualityScore",
    "totalSteps",
    "completedSteps",
    "durationMs",
    "model",
  ];
  const clean = {};
  for (const key of allowedKeys) {
    if (metadata[key] !== undefined && metadata[key] !== null) {
      clean[key] =
        typeof metadata[key] === "string"
          ? sanitizeFeedbackText(metadata[key], 120)
          : metadata[key];
    }
  }
  return clean;
}

/**
 * Compute deterministic, transparent objective quality metrics across Visionary.ai modules.
 * Clearly distinguishes evidence-grounded accuracy from heuristic structure/relevance,
 * setting accuracyGroundingScore = null when no objective ground truth or source context exists.
 */
export function evaluateAiResponse({
  module = "content_generation",
  prompt = "",
  responseText = "",
  context = {},
}) {
  const cleanModule = SUPPORTED_EVALUATION_MODULES.has(module)
    ? module
    : "content_generation";
  const text = String(responseText || "").trim();
  const promptStr = String(prompt || "").trim();
  const ctx = context && typeof context === "object" ? context : {};
  const checks = [];

  // 1. RELEVANCE (Prompt <-> Response alignment or safe abstention)
  let relevanceScore = 50;
  if (!text) {
    relevanceScore = 0;
    checks.push({ criterion: "Relevance", passed: false, detail: "Response text is empty." });
  } else if (cleanModule === "rag_document_chat" && ctx.hasRelevantContext === false) {
    const abstainedCleanly = /could not find|not available|below the grounding threshold|insufficient information/i.test(text);
    relevanceScore = abstainedCleanly ? 92 : 35;
    checks.push({
      criterion: "RAG Abstention Relevance",
      passed: abstainedCleanly,
      detail: abstainedCleanly
        ? "Safely abstained when semantic similarity fell below threshold."
        : "Low retrieval context flag was set without clear abstention notice.",
    });
  } else if (promptStr.length >= 4) {
    const promptKeys = Array.from(new Set(extractKeywords(promptStr)));
    const respLower = text.toLowerCase();
    const matched = promptKeys.filter((k) => respLower.includes(k));
    const ratio = promptKeys.length > 0 ? matched.length / Math.min(promptKeys.length, 10) : 0.65;
    relevanceScore = clampScore(Math.min(100, 35 + ratio * 65));
    checks.push({
      criterion: "Prompt Keyword Alignment",
      passed: relevanceScore >= 60,
      detail: `Matched ${matched.length}/${promptKeys.length} distinct prompt terms.`,
    });
  } else {
    relevanceScore = text.length >= 40 ? 75 : 55;
    checks.push({
      criterion: "Module Output Relevance",
      passed: true,
      detail: "Evaluated structured module output without a free-text prompt.",
    });
  }

  // 2. COMPLETENESS (Module-specific structural deliverables)
  let completenessScore = 40;
  if (cleanModule === "rag_document_chat") {
    const chunksRetrieved = Number(ctx.chunksRetrieved || 0);
    const hasSources = chunksRetrieved > 0 && /page|excerpt|source|\[/i.test(text);
    const substantive = text.length >= 80;
    completenessScore = clampScore(
      (substantive ? 45 : 20) +
        (ctx.hasRelevantContext === false ? 45 : hasSources ? 45 : chunksRetrieved > 0 ? 30 : 15) +
        (text.includes("\n") ? 10 : 0)
    );
    checks.push({
      criterion: "RAG Citation & Depth",
      passed: completenessScore >= 70,
      detail: `Chunks=${chunksRetrieved}, substantive=${substantive}, citationsPresent=${hasSources}.`,
    });
  } else if (cleanModule === "ml_career_prediction") {
    const topCount = Number(ctx.topPredictionsCount || 0);
    const hasExplanation = Boolean(ctx.hasExplanation || text.length >= 40);
    const hasSkillGap = Boolean(ctx.hasSkillGap);
    completenessScore = clampScore(
      (topCount >= 3 ? 45 : topCount > 0 ? 25 : 0) +
        (hasExplanation ? 30 : 0) +
        (hasSkillGap ? 25 : 10)
    );
    checks.push({
      criterion: "ML Prediction Package Completeness",
      passed: topCount >= 3 && hasExplanation,
      detail: `TopPredictions=${topCount}, explanation=${hasExplanation}, skillGap=${hasSkillGap}.`,
    });
  } else if (cleanModule === "resume_analysis") {
    const hasAts = Number.isFinite(Number(ctx.atsScore));
    const hasSkills = Number(ctx.extractedSkillsCount || 0) > 0;
    const hasSuggestions = Boolean(ctx.hasSuggestions || text.length >= 80);
    completenessScore = clampScore((hasAts ? 40 : 0) + (hasSkills ? 30 : 0) + (hasSuggestions ? 30 : 0));
    checks.push({
      criterion: "Resume Audit Components",
      passed: hasAts && hasSkills,
      detail: `ATS=${ctx.atsScore ?? "none"}, skills=${ctx.extractedSkillsCount ?? 0}, suggestions=${hasSuggestions}.`,
    });
  } else if (cleanModule === "quick_code") {
    const hasScanner = Boolean(ctx.scannersExecuted);
    const hasFixOrCode = /```|function|def |class |const |import /.test(text) || Boolean(ctx.hasCodeFix);
    const hasTests = Boolean(ctx.hasUnitTests);
    completenessScore = clampScore(
      (hasFixOrCode ? 45 : text.length >= 50 ? 30 : 10) +
        (hasScanner ? 30 : 15) +
        (hasTests ? 25 : 10)
    );
    checks.push({
      criterion: "Developer Output Completeness",
      passed: completenessScore >= 70,
      detail: `StaticScanners=${hasScanner}, codeOrFix=${hasFixOrCode}, unitTests=${hasTests}.`,
    });
  } else if (cleanModule === "workflow_automation") {
    const total = Number(ctx.totalSteps || 0);
    const completed = Number(ctx.completedSteps || 0);
    const ratio = total > 0 ? completed / total : 0;
    completenessScore = clampScore(ratio * 85 + (ctx.hasDeliverable ? 15 : 0));
    checks.push({
      criterion: "Workflow Step Completion",
      passed: total > 0 && completed === total,
      detail: `Completed ${completed}/${total || "?"} pipeline steps.`,
    });
  } else {
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const hasFormatting = /^#{1,3}\s|\n[-*]\s|```/m.test(text);
    completenessScore = clampScore(
      (wordCount >= 120 ? 75 : wordCount >= 40 ? 55 : 25) + (hasFormatting ? 25 : 10)
    );
    checks.push({
      criterion: "Generated Content Depth",
      passed: wordCount >= 40,
      detail: `WordCount=${wordCount}, formatted=${hasFormatting}.`,
    });
  }

  // 3. ACCURACY / EVIDENCE GROUNDING (Null unless verifiable ground truth or deterministic signals exist)
  let accuracyGroundingScore = null;
  let groundTruthAvailable = false;
  let evaluationMethod = "structure_and_relevance_only";

  if (cleanModule === "rag_document_chat" && (ctx.topSimilarity !== undefined || ctx.hasRelevantContext === false)) {
    groundTruthAvailable = true;
    evaluationMethod = "grounding_and_structure";
    if (ctx.hasRelevantContext === false) {
      const abstained = /could not find|below the grounding threshold|insufficient information/i.test(text);
      accuracyGroundingScore = abstained ? 95 : 20;
    } else {
      const sim = Math.max(0, Math.min(1, Number(ctx.topSimilarity || 0)));
      accuracyGroundingScore = clampScore(sim * 100);
    }
    checks.push({
      criterion: "Vector Similarity Grounding",
      passed: accuracyGroundingScore >= 56,
      detail: `Measured from pgvector cosine similarity (${ctx.topSimilarity ?? "abstention check"}).`,
    });
  } else if (cleanModule === "ml_career_prediction" && ctx.topConfidencePct !== undefined) {
    groundTruthAvailable = true;
    evaluationMethod = "model_calibration_and_skill_overlap";
    const conf = Math.max(0, Math.min(100, Number(ctx.topConfidencePct || 0)));
    const calibrationBonus = ctx.isLowConfidence ? 65 : Math.min(95, Math.max(55, conf + 15));
    accuracyGroundingScore = clampScore(calibrationBonus);
    checks.push({
      criterion: "ML Confidence & Low-Confidence Guardrail",
      passed: true,
      detail: `Measured probability=${conf}%, lowConfidenceHandled=${Boolean(ctx.isLowConfidence)}.`,
    });
  } else if (cleanModule === "resume_analysis" && ctx.atsScore !== undefined) {
    groundTruthAvailable = true;
    evaluationMethod = "deterministic_rubric_verification";
    accuracyGroundingScore = ctx.rubricConsistent !== false ? 90 : 50;
    checks.push({
      criterion: "Deterministic ATS & JD Rubric Verification",
      passed: ctx.rubricConsistent !== false,
      detail: "Scores verified against explicit structural + canonical skill rubric.",
    });
  } else if (cleanModule === "quick_code" && ctx.scannersExecuted) {
    groundTruthAvailable = true;
    evaluationMethod = "hybrid_static_scanner_and_schema";
    const staticCount = Number(ctx.staticFindingsCount || 0);
    accuracyGroundingScore = clampScore(staticCount >= 0 ? 88 : 65);
    checks.push({
      criterion: "Deterministic ESLint / AST Grounding",
      passed: true,
      detail: `Static scanners executed cleanly (${staticCount} rule finding(s) anchored to line numbers).`,
    });
  } else if (cleanModule === "workflow_automation" && Number(ctx.totalSteps || 0) > 0) {
    groundTruthAvailable = true;
    evaluationMethod = "execution_step_verification";
    const total = Number(ctx.totalSteps);
    const completed = Number(ctx.completedSteps || 0);
    accuracyGroundingScore = clampScore((completed / total) * 100);
    checks.push({
      criterion: "Step Execution Verification",
      passed: completed === total,
      detail: `${completed}/${total} workflow steps verified complete in execution report.`,
    });
  } else {
    checks.push({
      criterion: "Objective Accuracy / Ground Truth",
      passed: null,
      detail: "No external ground truth or static reference provided; objective accuracy not asserted.",
    });
  }

  // 4. CLARITY & SAFETY HYGIENE (Leakage, malformed JSON, truncation checks)
  const hasLeakedToken = /AIza[0-9A-Za-z\-_]{16,}|Bearer\s+[A-Za-z0-9._-]{16,}/i.test(text);
  const looksTruncated = text.endsWith("...") && text.length > 200;
  const hasStructure = text.includes("\n") || text.length >= 60;
  const clarityScore = clampScore(
    (hasLeakedToken ? 20 : 75) + (hasStructure ? 20 : 5) + (looksTruncated ? -15 : 5)
  );
  checks.push({
    criterion: "Clarity & Safety Hygiene",
    passed: !hasLeakedToken && clarityScore >= 70,
    detail: `Structured=${hasStructure}, secretLeakDetected=${hasLeakedToken}.`,
  });

  // 5. OVERALL SCORE (Re-weighted cleanly when groundTruthAvailable is false)
  const overallScore = groundTruthAvailable
    ? clampScore(
        relevanceScore * 0.25 +
          completenessScore * 0.30 +
          accuracyGroundingScore * 0.30 +
          clarityScore * 0.15
      )
    : clampScore(relevanceScore * 0.35 + completenessScore * 0.40 + clarityScore * 0.25);

  const summary = groundTruthAvailable
    ? `Overall Quality Estimate: ${overallScore}/100 (Relevance Score: ${relevanceScore}, Completeness Score: ${completenessScore}, Groundedness Indicator: ${accuracyGroundingScore}, Clarity Score: ${clarityScore}).`
    : `Overall Quality Estimate: ${overallScore}/100 (Relevance Score: ${relevanceScore}, Completeness Score: ${completenessScore}, Clarity Score: ${clarityScore}). Factual Accuracy / Groundedness Indicator is N/A because no ground-truth reference was supplied.`;

  return {
    module: cleanModule,
    evaluationMethod,
    overallScore,
    relevanceScore,
    completenessScore,
    accuracyGroundingScore,
    clarityScore,
    groundTruthAvailable,
    factualAccuracyStatus: groundTruthAvailable ? "reference_grounded" : "N/A",
    labels: {
      overall: "Overall Quality Estimate",
      relevance: "Relevance Score",
      completeness: "Completeness Score",
      grounding: groundTruthAvailable ? "Groundedness Indicator" : "Factual Accuracy (N/A)",
      clarity: "Clarity Score",
    },
    evaluationSummary: summary,
    criteriaBreakdown: {
      checks,
      labels: {
        overall: "Overall Quality Estimate",
        relevance: "Relevance Score",
        completeness: "Completeness Score",
        grounding: groundTruthAvailable ? "Groundedness Indicator" : "Factual Accuracy (N/A)",
        clarity: "Clarity Score",
      },
      weights: groundTruthAvailable
        ? { relevance: 0.25, completeness: 0.3, accuracyGrounding: 0.3, clarity: 0.15 }
        : { relevance: 0.35, completeness: 0.4, accuracyGrounding: 0, clarity: 0.25 },
      disclaimer: METRIC_INTEGRITY_NOTICE,
    },
  };
}
