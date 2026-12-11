import sql from "../configs/db.js";
import { v2 as cloudinary } from "cloudinary";
import { callGeminiAI, sanitizeErrorText } from "../controllers/aiController.js";

export const MAX_WORKFLOW_TEXT_CHARS = 30000;
const ALLOWED_REPORT_TYPES = new Set(["Executive", "Technical", "Research"]);

export class WorkflowValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "WorkflowValidationError";
    this.statusCode = 400;
  }
}

export const WORKFLOW_DEFINITIONS = {
  "document-to-report": {
    id: "document-to-report",
    title: "Document to Report",
    creditCost: 3,
    steps: [
      { step: 1, key: "ingest", name: "Document Text Ingestion" },
      { step: 2, key: "summarize", name: "Executive Summarization" },
      { step: 3, key: "report", name: "Structured Report Synthesis" },
      { step: 4, key: "archive", name: "Workspace Archival" },
    ],
  },
  "resume-to-learning-plan": {
    id: "resume-to-learning-plan",
    title: "Resume to Roadmap",
    creditCost: 3,
    steps: [
      { step: 1, key: "parse", name: "Resume & JD Parsing" },
      { step: 2, key: "gaps", name: "ATS Gap Analysis" },
      { step: 3, key: "roadmap", name: "Accelerated Roadmap Generation" },
      { step: 4, key: "save", name: "Career Tracker Save" },
    ],
  },
  "code-review-to-tests": {
    id: "code-review-to-tests",
    title: "Code Review to Tests",
    creditCost: 3,
    steps: [
      { step: 1, key: "ingest", name: "Code Ingestion & Validation" },
      { step: 2, key: "review", name: "Architecture & Security Review" },
      { step: 3, key: "tests", name: "Unit Test Suite Synthesis" },
      { step: 4, key: "save", name: "Workspace Save" },
    ],
  },
  "research-to-visual-content": {
    id: "research-to-visual-content",
    title: "Article to Visual",
    creditCost: 3,
    steps: [
      { step: 1, key: "topic", name: "Research Topic Synthesis" },
      { step: 2, key: "article", name: "Article Draft Synthesis" },
      { step: 3, key: "prompt", name: "Visual Asset Prompt Engineering" },
      { step: 4, key: "image", name: "AI Visual Asset Generation" },
      { step: 5, key: "save", name: "Workspace Save" },
    ],
  },
};

export function validateWorkflowInputs(templateId, rawInputs = {}) {
  const def = WORKFLOW_DEFINITIONS[templateId];
  if (!def) {
    throw new WorkflowValidationError(`Unsupported workflow template: ${String(templateId || "")}`);
  }
  if (!rawInputs || typeof rawInputs !== "object" || Array.isArray(rawInputs)) {
    throw new WorkflowValidationError("Workflow inputs must be a valid object.");
  }

  if (templateId === "document-to-report") {
    const fileId = Number(rawInputs.fileId);
    if (!Number.isInteger(fileId) || fileId <= 0) {
      throw new WorkflowValidationError("A valid document fileId is required for Document to Report.");
    }
    const reportType = rawInputs.reportType || "Executive";
    if (!ALLOWED_REPORT_TYPES.has(reportType)) {
      throw new WorkflowValidationError("Invalid reportType. Allowed: Executive, Technical, Research.");
    }
    return { fileId, reportType };
  }

  if (templateId === "resume-to-learning-plan") {
    const resumeText = String(rawInputs.resumeText || "").trim();
    const jobDescription = String(rawInputs.jobDescription || "").trim();
    const targetRole = String(rawInputs.targetRole || "Target Role").trim().slice(0, 120);
    if (!resumeText || !jobDescription) {
      throw new WorkflowValidationError("Resume text and job description are required.");
    }
    if (resumeText.length > MAX_WORKFLOW_TEXT_CHARS || jobDescription.length > MAX_WORKFLOW_TEXT_CHARS) {
      throw new WorkflowValidationError(`Inputs exceed maximum allowed ${MAX_WORKFLOW_TEXT_CHARS.toLocaleString()} characters.`);
    }
    return { resumeText, jobDescription, targetRole: targetRole || "Target Role" };
  }

  if (templateId === "code-review-to-tests") {
    const code = String(rawInputs.code || "").trim();
    const language = String(rawInputs.language || "JavaScript").trim().slice(0, 40) || "JavaScript";
    if (!code) {
      throw new WorkflowValidationError("Source code is required for Code Review to Tests.");
    }
    if (code.length > MAX_WORKFLOW_TEXT_CHARS) {
      throw new WorkflowValidationError(`Source code exceeds maximum allowed ${MAX_WORKFLOW_TEXT_CHARS.toLocaleString()} characters.`);
    }
    return { code, language };
  }

  // research-to-visual-content
  const topic = String(rawInputs.topic || "").trim();
  const audience = String(rawInputs.audience || "General Tech").trim().slice(0, 140) || "General Tech";
  if (!topic) {
    throw new WorkflowValidationError("Research topic or notes are required.");
  }
  if (topic.length > 5000) {
    throw new WorkflowValidationError("Research topic exceeds maximum allowed 5,000 characters.");
  }
  return { topic, audience };
}

export function initializeSteps(templateId) {
  const def = WORKFLOW_DEFINITIONS[templateId];
  if (!def) return [];
  return def.steps.map((s) => ({
    step: s.step,
    key: s.key,
    name: s.name,
    status: "pending",
    startedAt: null,
    completedAt: null,
    durationMs: null,
    attempts: 0,
    error: null,
    outputSummary: null,
  }));
}

export function buildExecutionReport({
  runId = null,
  templateId,
  title,
  status,
  startedAt,
  completedAt,
  totalDurationMs = 0,
  steps = [],
  outputs = {},
  retryCount = 0,
  errorMessage = null,
}) {
  const completedTasks = steps
    .filter((s) => s.status === "completed")
    .map((s) => ({
      step: s.step,
      name: s.name,
      durationMs: s.durationMs ?? 0,
      attempts: s.attempts ?? 1,
      outputSummary: s.outputSummary || "Completed",
    }));

  const failedTasks = steps
    .filter((s) => s.status === "failed" || s.status === "skipped")
    .map((s) => ({
      step: s.step,
      name: s.name,
      status: s.status,
      durationMs: s.durationMs ?? 0,
      attempts: s.attempts ?? 0,
      error: s.error || "Did not complete",
    }));

  const deliverables = {};
  if (outputs?.creationId) deliverables.creationId = outputs.creationId;
  if (outputs?.trackerId) deliverables.trackerId = outputs.trackerId;
  if (outputs?.articleId) deliverables.articleId = outputs.articleId;
  if (outputs?.imageId) deliverables.imageId = outputs.imageId;
  if (outputs?.fileName) deliverables.sourceDocument = outputs.fileName;
  if (outputs?.imageUrl) deliverables.imageUrl = outputs.imageUrl;

  return {
    runId,
    templateId,
    title,
    overallStatus: status,
    startedAt,
    completedAt,
    totalDurationMs,
    retryCount,
    stepSummary: {
      totalSteps: steps.length,
      completedCount: completedTasks.length,
      failedCount: steps.filter((s) => s.status === "failed").length,
      skippedCount: steps.filter((s) => s.status === "skipped").length,
      pendingCount: steps.filter((s) => s.status === "pending").length,
    },
    completedTasks,
    failedTasks,
    deliverables,
    ...(errorMessage ? { errorMessage } : {}),
  };
}

async function defaultGenerateVisualAsset(imagePrompt) {
  const seed = Math.floor(Math.random() * 1000000);
  const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    imagePrompt
  )}?width=1024&height=576&nologo=true&seed=${seed}`;
  try {
    const uploadRes = await cloudinary.uploader.upload(pollinationsUrl, {
      folder: "quickai_creations",
    });
    return uploadRes.secure_url;
  } catch {
    return pollinationsUrl;
  }
}

/**
 * Execute (or resume/retry from failed step) a workflow pipeline with step-level tracking,
 * duration measurement, partial output preservation, and final execution reporting.
 */
export async function executeWorkflowPipeline({
  runId,
  templateId,
  title,
  userId,
  projectId = null,
  inputs,
  existingSteps = null,
  existingOutputs = null,
  resumeFromStep = 1,
  retryCount = 0,
  startedAt = new Date().toISOString(),
  deps = {},
}) {
  const aiFn = deps.aiFn || callGeminiAI;
  const db = deps.db || sql;
  const imageFn = deps.generateImageFn || defaultGenerateVisualAsset;

  const baseSteps = Array.isArray(existingSteps) && existingSteps.length > 0
    ? existingSteps.map((s) => ({ ...s }))
    : initializeSteps(templateId);

  // Reset failed/skipped steps at or after resumeFromStep to pending before execution
  for (const s of baseSteps) {
    if (s.step >= resumeFromStep) {
      s.status = "pending";
      s.error = null;
      s.completedAt = null;
    }
  }

  // Clone prior outputs so completed earlier step artifacts persist across retries
  const state = existingOutputs && typeof existingOutputs === "object"
    ? { ...existingOutputs }
    : {};
  delete state.steps;

  let docRecordCache = null;
  const loadDocRecord = async () => {
    if (docRecordCache) return docRecordCache;
    const [file] = await db`
      SELECT id, name, extracted_text
      FROM files
      WHERE id = ${inputs.fileId} AND user_id = ${userId}
    `;
    if (!file || !file.extracted_text) {
      throw new Error("Document text could not be found or access is denied.");
    }
    docRecordCache = file;
    return file;
  };

  const runHandlers = {
    "document-to-report": {
      1: async () => {
        const file = await loadDocRecord();
        state.fileName = file.name;
        return `Loaded '${file.name}' (${file.extracted_text.length.toLocaleString()} chars)`;
      },
      2: async () => {
        const file = await loadDocRecord();
        const summaryPrompt = `Provide a concise executive summary (3 paragraphs) of the following document:\n\n${file.extracted_text.slice(0, 7000)}`;
        state.summary = await aiFn({ prompt: summaryPrompt, temperature: 0.3, maxTokens: 800 });
        return `Generated summary (${state.summary.length.toLocaleString()} chars)`;
      },
      3: async () => {
        const file = await loadDocRecord();
        const reportType = inputs.reportType || "Executive";
        const reportPrompt = `System: You are a Principal Research Analyst.
Generate an extensive ${reportType} Report based on the following document excerpts and summary.
Structure:
# ${file.name} — ${reportType} Analytical Report
## 1. Problem Statement & Background
## 2. Methodology & Findings
## 3. Critical Risks & Strategic Opportunities
## 4. Key Recommendations & Action Plan

Document Summary:
${state.summary || ""}

Document Excerpt:
${file.extracted_text.slice(0, 6000)}`;
        state.report = await aiFn({ prompt: reportPrompt, temperature: 0.4, maxTokens: 1600 });
        return `Synthesized ${reportType} report (${state.report.length.toLocaleString()} chars)`;
      },
      4: async () => {
        const [creation] = await db`
          INSERT INTO creations (user_id, project_id, prompt, content, type, title)
          VALUES (${userId}, ${projectId}, ${`Workflow Report from "${state.fileName || "Document"}"`}, ${state.report}, 'article', ${`Report: ${state.fileName || "Document"}`})
          RETURNING id
        `;
        state.creationId = creation.id;
        return `Saved deliverable #${creation.id} to Workspace`;
      },
    },

    "resume-to-learning-plan": {
      1: async () => {
        if (!inputs.resumeText || !inputs.jobDescription) {
          throw new Error("Resume text and Job Description are required");
        }
        return `Parsed resume (${inputs.resumeText.length} chars) & JD (${inputs.jobDescription.length} chars)`;
      },
      2: async () => {
        const gapPrompt = `Identify the top 5 missing skills between this resume and this job description:
Resume: ${inputs.resumeText.slice(0, 5000)}
Job Description: ${inputs.jobDescription.slice(0, 5000)}
Return a bullet list of gaps and an overall readiness evaluation.`;
        state.gaps = await aiFn({ prompt: gapPrompt, temperature: 0.2, maxTokens: 800 });
        return `Completed ATS skill gap analysis (${state.gaps.length} chars)`;
      },
      3: async () => {
        const role = inputs.targetRole || "Target Role";
        const planPrompt = `System: You are an engineering mentor.
Based on the following identified skill gaps for a "${role}", build an 8-week accelerated mastery roadmap.
Skill Gaps:
${state.gaps || ""}

Include weekly objectives, hands-on project milestones, and a self-assessment checklist.`;
        state.roadmap = await aiFn({ prompt: planPrompt, temperature: 0.3, maxTokens: 1400 });
        return `Generated 8-week roadmap (${state.roadmap.length} chars)`;
      },
      4: async () => {
        const role = inputs.targetRole || "Target Role";
        const [saved] = await db`
          INSERT INTO career_tracker (user_id, type, title, status, data)
          VALUES (${userId}, 'roadmap', ${`Workflow Roadmap: ${role}`}, 'active', ${JSON.stringify({ gaps: state.gaps, roadmap: state.roadmap, targetRole: role })}::jsonb)
          RETURNING id
        `;
        state.trackerId = saved.id;
        return `Saved roadmap #${saved.id} to Career Tracker`;
      },
    },

    "code-review-to-tests": {
      1: async () => {
        if (!inputs.code) throw new Error("Source code is required");
        return `Validated ${inputs.language || "JavaScript"} snippet (${inputs.code.length} chars)`;
      },
      2: async () => {
        const lang = inputs.language || "JavaScript";
        const reviewPrompt = `System: You are a Principal Software Architect.
Perform a thorough code review of the following ${lang} code:
${inputs.code.slice(0, 5000)}

Cover:
1. Architectural quality & best practices
2. Potential bugs, edge cases, and security vulnerabilities
3. Time & space complexity
4. Recommended refactored code`;
        state.review = await aiFn({ prompt: reviewPrompt, temperature: 0.2, maxTokens: 1200 });
        return `Completed architectural & security review`;
      },
      3: async () => {
        const lang = inputs.language || "JavaScript";
        const testPrompt = `System: You are an expert automated testing engineer.
Write a comprehensive unit test suite (using popular framework for ${lang}) for the following code and edge cases:
Original Code:
${inputs.code.slice(0, 4000)}

Review Findings:
${(state.review || "").slice(0, 2000)}

Provide clean, runnable test cases with clear assertions.`;
        state.unitTests = await aiFn({ prompt: testPrompt, temperature: 0.2, maxTokens: 1200 });
        return `Synthesized ${lang} unit test suite`;
      },
      4: async () => {
        const lang = inputs.language || "JavaScript";
        const combinedOutput = `## Code Review & Security Analysis\n\n${state.review}\n\n---\n\n## Automated Unit Test Suite\n\n${state.unitTests}`;
        const [creation] = await db`
          INSERT INTO creations (user_id, project_id, prompt, content, type, title)
          VALUES (${userId}, ${projectId}, ${`Code Review & Tests (${lang})`}, ${combinedOutput}, 'quick-code', ${`Code Review: ${lang}`})
          RETURNING id
        `;
        state.creationId = creation.id;
        return `Archived review & tests (#${creation.id})`;
      },
    },

    "research-to-visual-content": {
      1: async () => {
        if (!inputs.topic) throw new Error("Research topic or notes are required");
        return `Scoped topic '${inputs.topic.slice(0, 60)}'`;
      },
      2: async () => {
        const audience = inputs.audience || "General Tech";
        const articlePrompt = `Write a compelling, structured tech article on "${inputs.topic}" for an audience of "${audience}". Include catchy subheadings, key industry statistics, and future trends.`;
        state.article = await aiFn({ prompt: articlePrompt, temperature: 0.6, maxTokens: 1000 });
        return `Drafted article (${state.article.length} chars)`;
      },
      3: async () => {
        const visualPromptGen = `Based on the following article about "${inputs.topic}", create a concise, visually rich 1-sentence prompt for an AI image generator (e.g. photorealistic, 8k, vibrant lighting, modern editorial style):\n\n${(state.article || "").slice(0, 1500)}`;
        state.imagePrompt = (await aiFn({ prompt: visualPromptGen, temperature: 0.7, maxTokens: 150 }))
          .replace(/["\n]/g, "")
          .trim();
        return `Engineered visual prompt (${state.imagePrompt.length} chars)`;
      },
      4: async () => {
        state.imageUrl = await imageFn(state.imagePrompt);
        return `Generated visual asset`;
      },
      5: async () => {
        const [creation] = await db`
          INSERT INTO creations (user_id, project_id, prompt, content, type, title)
          VALUES (${userId}, ${projectId}, ${inputs.topic}, ${state.article}, 'article', ${`Article: ${inputs.topic.slice(0, 50)}`})
          RETURNING id
        `;
        const [imgCreation] = await db`
          INSERT INTO creations (user_id, project_id, prompt, content, type, title)
          VALUES (${userId}, ${projectId}, ${state.imagePrompt}, ${state.imageUrl}, 'image', ${`Visual: ${inputs.topic.slice(0, 50)}`})
          RETURNING id
        `;
        state.articleId = creation.id;
        state.imageId = imgCreation.id;
        return `Saved article #${creation.id} & visual #${imgCreation.id}`;
      },
    },
  };

  const handlers = runHandlers[templateId];
  const pipelineStartMs = Date.now();

  for (let idx = 0; idx < baseSteps.length; idx += 1) {
    const stepMeta = baseSteps[idx];
    if (stepMeta.step < resumeFromStep && stepMeta.status === "completed") {
      continue;
    }

    const stepStartMs = Date.now();
    stepMeta.status = "running";
    stepMeta.attempts = (stepMeta.attempts || 0) + 1;
    stepMeta.startedAt = new Date(stepStartMs).toISOString();
    stepMeta.error = null;

    try {
      const fn = handlers[stepMeta.step];
      if (!fn) throw new Error(`Missing step handler for step ${stepMeta.step}`);
      const summary = await fn();
      const stepEndMs = Date.now();

      stepMeta.status = "completed";
      stepMeta.completedAt = new Date(stepEndMs).toISOString();
      stepMeta.durationMs = Math.max(1, stepEndMs - stepStartMs);
      stepMeta.outputSummary = summary;
    } catch (err) {
      const stepEndMs = Date.now();
      const cleanErr = sanitizeErrorText(err);

      stepMeta.status = "failed";
      stepMeta.completedAt = new Date(stepEndMs).toISOString();
      stepMeta.durationMs = Math.max(1, stepEndMs - stepStartMs);
      stepMeta.error = cleanErr;

      // Mark subsequent unexecuted steps clearly as skipped
      for (let j = idx + 1; j < baseSteps.length; j += 1) {
        baseSteps[j].status = "skipped";
        baseSteps[j].error = `Skipped due to failure at Step ${stepMeta.step} (${stepMeta.name})`;
      }

      const completedAt = new Date().toISOString();
      const totalDurationMs =
        baseSteps.reduce((acc, s) => acc + (Number(s.durationMs) || 0), 0) ||
        Math.max(1, Date.now() - pipelineStartMs);

      const partialOutputs = { ...state, steps: baseSteps };
      const executionReport = buildExecutionReport({
        runId,
        templateId,
        title,
        status: "failed",
        startedAt,
        completedAt,
        totalDurationMs,
        steps: baseSteps,
        outputs: partialOutputs,
        retryCount,
        errorMessage: cleanErr,
      });

      return {
        success: false,
        status: "failed",
        failedStep: stepMeta.step,
        errorMessage: cleanErr,
        steps: baseSteps,
        outputs: partialOutputs,
        durationMs: totalDurationMs,
        executionReport,
      };
    }
  }

  const completedAt = new Date().toISOString();
  const totalDurationMs =
    baseSteps.reduce((acc, s) => acc + (Number(s.durationMs) || 0), 0) ||
    Math.max(1, Date.now() - pipelineStartMs);

  const finalOutputs = { ...state, steps: baseSteps };
  const executionReport = buildExecutionReport({
    runId,
    templateId,
    title,
    status: "completed",
    startedAt,
    completedAt,
    totalDurationMs,
    steps: baseSteps,
    outputs: finalOutputs,
    retryCount,
  });

  return {
    success: true,
    status: "completed",
    failedStep: null,
    errorMessage: null,
    steps: baseSteps,
    outputs: finalOutputs,
    durationMs: totalDurationMs,
    executionReport,
  };
}
