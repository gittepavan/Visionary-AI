import sql from "../configs/db.js";
import { deductUserCredits } from "../middlewares/auth.js";
import { callGeminiAI, sanitizeErrorText } from "./aiController.js";
import {
  MAX_CODE_CHARS,
  normalizeSeverity,
  redactSecrets,
  runStaticCodeAnalysis,
} from "../services/codeAnalysisService.js";

const ALLOWED_ANALYSIS_TYPES = new Set([
  "comprehensive",
  "security",
  "review",
  "performance",
  "tests",
  "fix",
]);

export function resolveTestFramework(language = "JavaScript") {
  const lower = String(language || "").toLowerCase();
  if (lower.includes("python")) return "Pytest";
  if (lower === "java") return "JUnit 5";
  if (lower.includes("c#")) return "xUnit / NUnit";
  if (lower.includes("go")) return "Go testing";
  if (lower.includes("rust")) return "cargo test";
  if (lower.includes("php")) return "PHPUnit";
  return "Jest";
}

export function parseAiJsonSafe(rawText) {
  if (typeof rawText !== "string" || !rawText.trim()) return null;
  const trimmed = rawText.trim();
  const stripped = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(stripped);
  } catch {
    const start = stripped.indexOf("{");
    const end = stripped.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(stripped.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function validateAiDevResponse(parsed, { language, testFramework, originalCode }) {
  const safe = parsed && typeof parsed === "object" ? parsed : {};

  const aiFindings = Array.isArray(safe.aiFindings)
    ? safe.aiFindings.slice(0, 15).map((item, idx) => ({
        ruleId: `AI-REV-${idx + 1}`,
        title: String(item?.title || "AI Code Review Observation").slice(0, 160),
        description: redactSecrets(String(item?.description || "").slice(0, 600)),
        severity: normalizeSeverity(item?.severity || "Low"),
        category: ["Security", "Quality", "Performance"].includes(item?.category)
          ? item.category
          : "Quality",
        line: Number.isInteger(item?.line) && item.line > 0 ? item.line : null,
        section: item?.section ? String(item.section).slice(0, 120) : null,
        reason: redactSecrets(String(item?.reason || item?.description || "").slice(0, 400)),
        recommendation: redactSecrets(String(item?.recommendation || "").slice(0, 500)),
        source: "ai-review",
        scanner: "Gemini Contextual AI Review",
        confidence: item?.category === "Security" ? "AI Heuristic (Verify Manually)" : "AI Review",
      }))
    : [];

  const performanceRecommendations = Array.isArray(safe.performanceRecommendations)
    ? safe.performanceRecommendations.slice(0, 10).map((item) => ({
        title: String(item?.title || "Code Performance Observation").slice(0, 160),
        concern: redactSecrets(String(item?.concern || "").slice(0, 500)),
        line: Number.isInteger(item?.line) && item.line > 0 ? item.line : null,
        impact: ["High", "Medium", "Low"].includes(item?.impact) ? item.impact : "Medium",
        suggestion: redactSecrets(String(item?.suggestion || "").slice(0, 500)),
        basis: "Static code inspection (no runtime benchmark executed)",
      }))
    : [];

  const rawTests = safe.unitTests && typeof safe.unitTests === "object" ? safe.unitTests : {};
  const testCases = Array.isArray(rawTests.testCases)
    ? rawTests.testCases.slice(0, 12).map((tc) => ({
        name: String(tc?.name || "Generated test case").slice(0, 160),
        type: ["positive", "negative", "boundary", "edge", "error-handling"].includes(tc?.type)
          ? tc.type
          : "edge",
        expectedBehavior: String(tc?.expectedBehavior || "").slice(0, 300),
      }))
    : [];

  const unitTests = {
    framework: String(rawTests.framework || testFramework || "Jest").slice(0, 40),
    executed: false,
    executionNote:
      "Generated unit test suite for developer verification. Arbitrary user code is never executed inside the backend process.",
    testCases,
    testCode: String(rawTests.testCode || "").slice(0, 12000),
  };

  const rawFix = safe.codeFix && typeof safe.codeFix === "object" ? safe.codeFix : {};
  const codeFix = {
    originalCode: String(originalCode || ""),
    correctedCode: String(rawFix.correctedCode || "").slice(0, 20000),
    problemSummary: redactSecrets(String(rawFix.problemSummary || "").slice(0, 600)),
    whyBetter: redactSecrets(String(rawFix.whyBetter || "").slice(0, 800)),
    keyChanges: Array.isArray(rawFix.keyChanges)
      ? rawFix.keyChanges.slice(0, 8).map((c) => redactSecrets(String(c).slice(0, 200)))
      : [],
  };

  return {
    executiveSummary: redactSecrets(
      String(
        safe.executiveSummary ||
          `Completed static scan and contextual review for ${language}. Review both deterministic scanner findings and AI suggestions below.`
      ).slice(0, 900)
    ),
    aiFindings,
    performanceRecommendations,
    unitTests,
    codeFix,
  };
}

function buildStructuredPrompt({ language, analysisType, sanitizedCode, staticAnalysis, testFramework }) {
  const staticSummaryText = staticAnalysis.findings.length
    ? staticAnalysis.findings
        .slice(0, 20)
        .map(
          (f) =>
            `- [${f.severity}] (${f.ruleId}) Line ${f.line}: ${f.title} — ${f.description}`
        )
        .join("\n")
    : "No static scanner findings were flagged.";

  return `You are a Principal Security & Software Engineer auditing ${language} code (requested focus: ${analysisType}).

CRITICAL RULES:
1. Return ONLY valid JSON matching the exact schema below. Do not wrap in commentary.
2. Static scanners already executed and produced these deterministic findings:
${staticSummaryText}
3. Never echo raw secrets or credentials back; use env var placeholders like process.env.API_KEY or os.environ.get(...).
4. Do NOT fabricate runtime benchmark numbers (no invented ms/MB claims). Ground performance suggestions strictly in static code patterns.
5. For unitTests, generate comprehensive ${testFramework} tests covering positive, negative, boundary, edge, and error-handling cases. Always set "executed": false.
6. For codeFix, provide correctedCode fixing security/quality/error-handling issues cleanly while preserving intent. Do not mark AI heuristics as guaranteed vulnerabilities.

SOURCE CODE (${language}, secret-redacted where detected):
\`\`\`${language.toLowerCase()}
${sanitizedCode}
\`\`\`

Return strictly this JSON structure:
{
  "executiveSummary": "2-3 sentence summary explaining static findings and overall engineering posture",
  "aiFindings": [
    {
      "title": "Concise finding title",
      "description": "What is wrong and where",
      "severity": "Critical|High|Medium|Low|Informational",
      "category": "Security|Quality|Performance",
      "line": 1,
      "section": "function or block name",
      "reason": "Why it matters (readability, error handling, duplicate logic, etc.)",
      "recommendation": "Actionable fix"
    }
  ],
  "performanceRecommendations": [
    {
      "title": "Performance concern title",
      "concern": "Loop, repeated computation, redundant DB/API work, or memory pattern observed in code",
      "line": 1,
      "impact": "High|Medium|Low",
      "suggestion": "Concrete optimization"
    }
  ],
  "unitTests": {
    "framework": "${testFramework}",
    "executed": false,
    "testCases": [
      { "name": "test description", "type": "positive|negative|boundary|edge|error-handling", "expectedBehavior": "expected outcome" }
    ],
    "testCode": "Complete runnable ${testFramework} unit test file"
  },
  "codeFix": {
    "problemSummary": "Summary of problems fixed",
    "whyBetter": "Why the corrected implementation improves security, reliability, and maintainability",
    "keyChanges": ["Bullet 1", "Bullet 2"],
    "correctedCode": "Full improved code ready for developer review"
  }
}`;
}

export const analyzeDeveloperCode = async (req, res) => {
  try {
    const { userId } = req.auth();
    const {
      code,
      language = "JavaScript",
      analysisType = "comprehensive",
      fileName = "",
    } = req.body || {};

    if (typeof code !== "string" || !code.trim()) {
      return res.status(400).json({ success: false, message: "Source code is required." });
    }
    if (code.length > MAX_CODE_CHARS) {
      return res.status(400).json({
        success: false,
        message: `Source code exceeds maximum allowed limit of ${MAX_CODE_CHARS.toLocaleString()} characters.`,
      });
    }

    const normalizedType = ALLOWED_ANALYSIS_TYPES.has(analysisType)
      ? analysisType
      : "comprehensive";
    const cleanLanguage = String(language || "JavaScript").slice(0, 40);
    const cleanFileName = String(fileName || "")
      .replace(/[^a-zA-Z0-9._-]/g, "")
      .slice(0, 120);

    // 1. Run deterministic Static & Security Scanners (ESLint / Python AST / Pattern Scanner)
    const staticAnalysis = await runStaticCodeAnalysis({
      code,
      language: cleanLanguage,
    });

    // 2. Run Gemini Contextual Review, Perf, Unit Tests & Fix Assistant using secret-redacted code
    const sanitizedCode = redactSecrets(code);
    const testFramework = resolveTestFramework(cleanLanguage);
    const prompt = buildStructuredPrompt({
      language: cleanLanguage,
      analysisType: normalizedType,
      sanitizedCode,
      staticAnalysis,
      testFramework,
    });

    let aiDegraded = false;
    let parsedAi = null;

    try {
      const aiRaw = await callGeminiAI({
        prompt,
        temperature: 0.15,
        maxTokens: 2800,
        allowPublicFallback: false,
      });
      parsedAi = parseAiJsonSafe(aiRaw);
      if (!parsedAi) aiDegraded = true;
    } catch (aiErr) {
      console.error("Code analysis Gemini error:", sanitizeErrorText(aiErr));
      aiDegraded = true;
    }

    const validatedAi = validateAiDevResponse(parsedAi, {
      language: cleanLanguage,
      testFramework,
      originalCode: code,
    });

    // 3. Persist sanitized audit summary in Neon PostgreSQL (never store raw source or raw secrets)
    const aiReviewSummary = {
      executiveSummary: validatedAi.executiveSummary,
      aiFindingCount: validatedAi.aiFindings.length,
      performanceCount: validatedAi.performanceRecommendations.length,
      testFramework: validatedAi.unitTests.framework,
      testCaseCount: validatedAi.unitTests.testCases.length,
      aiDegraded,
    };

    const inserted = await sql`
      INSERT INTO code_analyses (
        user_id,
        language,
        analysis_type,
        file_name,
        code_hash,
        line_count,
        quality_score,
        findings_summary,
        findings,
        scoring_breakdown,
        scanners_used,
        ai_review_summary
      )
      VALUES (
        ${userId},
        ${cleanLanguage},
        ${normalizedType},
        ${cleanFileName || null},
        ${staticAnalysis.codeHash},
        ${staticAnalysis.lineCount},
        ${staticAnalysis.qualityScore},
        ${JSON.stringify(staticAnalysis.findingsSummary)}::jsonb,
        ${JSON.stringify(staticAnalysis.findings)}::jsonb,
        ${JSON.stringify(staticAnalysis.scoringBreakdown)}::jsonb,
        ${JSON.stringify(staticAnalysis.scannersUsed)}::jsonb,
        ${JSON.stringify(aiReviewSummary)}::jsonb
      )
      RETURNING id, created_at
    `;

    await sql`
      INSERT INTO usage_events (user_id, module, operation, status, metadata)
      VALUES (
        ${userId},
        'quick-code',
        'code_analyze',
        'success',
        ${JSON.stringify({
          language: cleanLanguage,
          analysisType: normalizedType,
          qualityScore: staticAnalysis.qualityScore,
          staticFindings: staticAnalysis.findings.length,
          creditsUsed: 1,
        })}::jsonb
      )
    `;

    const remainingCredits = await deductUserCredits(userId, 1);

    return res.json({
      success: true,
      analysisId: inserted[0]?.id,
      createdAt: inserted[0]?.created_at,
      credits: remainingCredits,
      language: cleanLanguage,
      analysisType: normalizedType,
      fileName: cleanFileName || null,
      aiDegraded,
      staticAnalysis,
      aiReview: {
        executiveSummary: validatedAi.executiveSummary,
        findings: validatedAi.aiFindings,
      },
      performanceRecommendations: validatedAi.performanceRecommendations,
      unitTests: validatedAi.unitTests,
      codeFix: validatedAi.codeFix,
      disclaimer: staticAnalysis.disclaimer,
    });
  } catch (error) {
    console.error("analyzeDeveloperCode error:", sanitizeErrorText(error));
    return res.status(500).json({
      success: false,
      message: "Failed to complete code analysis.",
    });
  }
};

export const getCodeAnalysisHistory = async (req, res) => {
  try {
    const { userId } = req.auth();
    const rows = await sql`
      SELECT
        id,
        language,
        analysis_type,
        file_name,
        code_hash,
        line_count,
        quality_score,
        findings_summary,
        findings,
        scoring_breakdown,
        scanners_used,
        ai_review_summary,
        created_at
      FROM code_analyses
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT 20
    `;

    return res.json({ success: true, analyses: rows });
  } catch (error) {
    console.error("getCodeAnalysisHistory error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to fetch analysis history." });
  }
};

export const deleteCodeAnalysis = async (req, res) => {
  try {
    const { userId } = req.auth();
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: "Invalid analysis ID." });
    }

    const deleted = await sql`
      DELETE FROM code_analyses
      WHERE id = ${id} AND user_id = ${userId}
      RETURNING id
    `;

    if (deleted.length === 0) {
      return res.status(404).json({ success: false, message: "Analysis record not found." });
    }

    return res.json({ success: true, deletedId: deleted[0].id });
  } catch (error) {
    console.error("deleteCodeAnalysis error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to delete analysis record." });
  }
};
