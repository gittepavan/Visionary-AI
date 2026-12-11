import sql from "../configs/db.js";
import { sanitizeErrorText } from "./aiController.js";
import {
  evaluateAiResponse,
  FEEDBACK_ISSUE_CATEGORIES,
  METRIC_INTEGRITY_NOTICE,
  sanitizeFeedbackMetadata,
  sanitizeFeedbackText,
  SUPPORTED_EVALUATION_MODULES,
} from "../services/aiEvaluationService.js";

function parsePositiveInt(val) {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/**
 * Prevent users from submitting feedback or evaluations against another user's database-backed response ID.
 */
async function verifyResponseOwnership(userId, responseId) {
  const match = /^(creation|workflow_run|code_analysis|doc_msg|resume_analysis|ml_prediction):(\d+)$/.exec(
    String(responseId || "").trim()
  );
  if (!match) return true; // Non-DB / composite session keys remain scoped to caller user_id on insert

  const [, entityType, rawId] = match;
  const entityId = parsePositiveInt(rawId);
  if (!entityId) return false;

  if (entityType === "creation") {
    const rows = await sql`SELECT id FROM creations WHERE id = ${entityId} AND user_id = ${userId} LIMIT 1`;
    return rows.length > 0;
  }
  if (entityType === "workflow_run") {
    const rows = await sql`SELECT id FROM workflow_runs WHERE id = ${entityId} AND user_id = ${userId} LIMIT 1`;
    return rows.length > 0;
  }
  if (entityType === "code_analysis") {
    const rows = await sql`SELECT id FROM code_analyses WHERE id = ${entityId} AND user_id = ${userId} LIMIT 1`;
    return rows.length > 0;
  }
  if (entityType === "resume_analysis") {
    const rows = await sql`SELECT id FROM career_tracker WHERE id = ${entityId} AND user_id = ${userId} LIMIT 1`;
    return rows.length > 0;
  }
  if (entityType === "ml_prediction") {
    const rows = await sql`SELECT id FROM career_predictions WHERE id = ${entityId} AND user_id = ${userId} LIMIT 1`;
    return rows.length > 0;
  }
  if (entityType === "doc_msg") {
    const rows = await sql`
      SELECT m.id
      FROM doc_messages m
      INNER JOIN doc_conversations c ON c.id = m.conversation_id
      WHERE m.id = ${entityId} AND c.user_id = ${userId}
      LIMIT 1
    `;
    return rows.length > 0;
  }
  return true;
}

export const submitAiFeedback = async (req, res) => {
  try {
    const { userId } = req.auth();
    const {
      module,
      responseId,
      rating,
      issueCategory = null,
      comment = "",
      metadata = {},
      evaluationPayload = null,
    } = req.body || {};

    if (!module || !SUPPORTED_EVALUATION_MODULES.has(module)) {
      return res.status(400).json({
        success: false,
        message: "Valid AI module name is required.",
      });
    }

    const cleanResponseId = String(responseId || "").trim().slice(0, 150);
    if (!cleanResponseId) {
      return res.status(400).json({
        success: false,
        message: "responseId is required.",
      });
    }

    if (rating !== "up" && rating !== "down") {
      return res.status(400).json({
        success: false,
        message: "rating must be 'up' or 'down'.",
      });
    }

    const ownsTarget = await verifyResponseOwnership(userId, cleanResponseId);
    if (!ownsTarget) {
      return res.status(404).json({
        success: false,
        message: "Target AI response was not found or belongs to another user.",
      });
    }

    let cleanIssueCategory = null;
    if (issueCategory) {
      if (!FEEDBACK_ISSUE_CATEGORIES.has(issueCategory)) {
        return res.status(400).json({
          success: false,
          message: "Invalid issueCategory value.",
        });
      }
      cleanIssueCategory = issueCategory;
    } else if (rating === "up") {
      cleanIssueCategory = "helpful";
    }

    if (typeof comment !== "string" && comment !== null && comment !== undefined) {
      return res.status(400).json({ success: false, message: "comment must be text." });
    }
    if (String(comment || "").length > 1500) {
      return res.status(400).json({
        success: false,
        message: "Feedback comment exceeds maximum allowed length (1,500 characters).",
      });
    }

    const sanitizedComment = sanitizeFeedbackText(comment || "", 1500);
    const sanitizedMeta = sanitizeFeedbackMetadata(metadata);

    const [feedback] = await sql`
      INSERT INTO ai_feedback (
        user_id,
        module,
        response_id,
        rating,
        issue_category,
        comment,
        metadata
      )
      VALUES (
        ${userId},
        ${module},
        ${cleanResponseId},
        ${rating},
        ${cleanIssueCategory},
        ${sanitizedComment || null},
        ${JSON.stringify(sanitizedMeta)}::jsonb
      )
      ON CONFLICT (user_id, module, response_id)
      DO UPDATE SET
        rating = EXCLUDED.rating,
        issue_category = EXCLUDED.issue_category,
        comment = EXCLUDED.comment,
        metadata = EXCLUDED.metadata,
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, module, response_id, rating, issue_category, comment, metadata, created_at, updated_at
    `;

    let evaluation = null;
    if (evaluationPayload && typeof evaluationPayload === "object") {
      const evalResult = evaluateAiResponse({
        module,
        prompt: String(evaluationPayload.prompt || "").slice(0, 5000),
        responseText: String(evaluationPayload.responseText || "").slice(0, 20000),
        context: evaluationPayload.context || {},
      });

      const [savedEval] = await sql`
        INSERT INTO ai_evaluations (
          user_id,
          module,
          response_id,
          evaluation_method,
          overall_score,
          relevance_score,
          completeness_score,
          accuracy_grounding_score,
          clarity_score,
          ground_truth_available,
          criteria_breakdown,
          evaluation_summary
        )
        VALUES (
          ${userId},
          ${evalResult.module},
          ${cleanResponseId},
          ${evalResult.evaluationMethod},
          ${evalResult.overallScore},
          ${evalResult.relevanceScore},
          ${evalResult.completenessScore},
          ${evalResult.accuracyGroundingScore},
          ${evalResult.clarityScore},
          ${evalResult.groundTruthAvailable},
          ${JSON.stringify(evalResult.criteriaBreakdown)}::jsonb,
          ${evalResult.evaluationSummary}
        )
        RETURNING id, module, response_id, evaluation_method, overall_score, relevance_score, completeness_score, accuracy_grounding_score, clarity_score, ground_truth_available, criteria_breakdown, evaluation_summary, created_at
      `;
      evaluation = savedEval;
    }

    await sql`
      INSERT INTO usage_events (user_id, module, operation, status, metadata)
      VALUES (
        ${userId},
        'ai_feedback',
        'submit_feedback',
        'success',
        ${JSON.stringify({
          targetModule: module,
          rating,
          issueCategory: cleanIssueCategory,
          hasComment: Boolean(sanitizedComment),
        })}::jsonb
      )
    `.catch(() => {});

    return res.json({
      success: true,
      feedback,
      evaluation,
      metricIntegrityNotice: METRIC_INTEGRITY_NOTICE,
    });
  } catch (error) {
    console.error("submitAiFeedback error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to save feedback." });
  }
};

export const getMyFeedback = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { module, responseId } = req.query || {};

    let rows;
    if (module && responseId) {
      rows = await sql`
        SELECT id, module, response_id, rating, issue_category, comment, metadata, created_at, updated_at
        FROM ai_feedback
        WHERE user_id = ${userId} AND module = ${String(module)} AND response_id = ${String(responseId)}
        ORDER BY updated_at DESC
        LIMIT 1
      `;
    } else if (module) {
      rows = await sql`
        SELECT id, module, response_id, rating, issue_category, comment, metadata, created_at, updated_at
        FROM ai_feedback
        WHERE user_id = ${userId} AND module = ${String(module)}
        ORDER BY updated_at DESC
        LIMIT 50
      `;
    } else {
      rows = await sql`
        SELECT id, module, response_id, rating, issue_category, comment, metadata, created_at, updated_at
        FROM ai_feedback
        WHERE user_id = ${userId}
        ORDER BY updated_at DESC
        LIMIT 50
      `;
    }

    return res.json({ success: true, feedback: rows });
  } catch (error) {
    console.error("getMyFeedback error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to fetch feedback." });
  }
};

export const deleteMyFeedback = async (req, res) => {
  try {
    const { userId } = req.auth();
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid feedback ID." });
    }

    const deleted = await sql`
      DELETE FROM ai_feedback
      WHERE id = ${id} AND user_id = ${userId}
      RETURNING id
    `;

    if (deleted.length === 0) {
      return res.status(404).json({ success: false, message: "Feedback record not found." });
    }

    return res.json({ success: true, deletedId: deleted[0].id });
  } catch (error) {
    console.error("deleteMyFeedback error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to delete feedback record." });
  }
};

export const evaluateResponseEndpoint = async (req, res) => {
  try {
    const { userId } = req.auth();
    const {
      module,
      responseId,
      prompt = "",
      responseText = "",
      context = {},
    } = req.body || {};

    if (!module || !SUPPORTED_EVALUATION_MODULES.has(module)) {
      return res.status(400).json({ success: false, message: "Valid AI module name is required." });
    }

    const cleanResponseId = String(responseId || "").trim().slice(0, 150);
    if (!cleanResponseId) {
      return res.status(400).json({ success: false, message: "responseId is required." });
    }

    if (typeof responseText !== "string" && (!context || Object.keys(context).length === 0)) {
      return res.status(400).json({ success: false, message: "responseText or evaluation context is required." });
    }

    if (String(responseText || "").length > 35000) {
      return res.status(400).json({
        success: false,
        message: "Evaluated response exceeds maximum length (35,000 characters).",
      });
    }

    const ownsTarget = await verifyResponseOwnership(userId, cleanResponseId);
    if (!ownsTarget) {
      return res.status(404).json({
        success: false,
        message: "Target AI response was not found or belongs to another user.",
      });
    }

    const evalResult = evaluateAiResponse({
      module,
      prompt: String(prompt || "").slice(0, 5000),
      responseText: String(responseText || "").slice(0, 35000),
      context: context && typeof context === "object" ? context : {},
    });

    const [savedEval] = await sql`
      INSERT INTO ai_evaluations (
        user_id,
        module,
        response_id,
        evaluation_method,
        overall_score,
        relevance_score,
        completeness_score,
        accuracy_grounding_score,
        clarity_score,
        ground_truth_available,
        criteria_breakdown,
        evaluation_summary
      )
      VALUES (
        ${userId},
        ${evalResult.module},
        ${cleanResponseId},
        ${evalResult.evaluationMethod},
        ${evalResult.overallScore},
        ${evalResult.relevanceScore},
        ${evalResult.completenessScore},
        ${evalResult.accuracyGroundingScore},
        ${evalResult.clarityScore},
        ${evalResult.groundTruthAvailable},
        ${JSON.stringify(evalResult.criteriaBreakdown)}::jsonb,
        ${evalResult.evaluationSummary}
      )
      RETURNING id, module, response_id, evaluation_method, overall_score, relevance_score, completeness_score, accuracy_grounding_score, clarity_score, ground_truth_available, criteria_breakdown, evaluation_summary, created_at
    `;

    await sql`
      INSERT INTO usage_events (user_id, module, operation, status, metadata)
      VALUES (
        ${userId},
        'ai_evaluation',
        'evaluate_response',
        'success',
        ${JSON.stringify({
          targetModule: evalResult.module,
          overallScore: evalResult.overallScore,
          groundTruthAvailable: evalResult.groundTruthAvailable,
        })}::jsonb
      )
    `.catch(() => {});

    return res.json({
      success: true,
      evaluation: savedEval,
      metricIntegrityNotice: METRIC_INTEGRITY_NOTICE,
    });
  } catch (error) {
    console.error("evaluateResponseEndpoint error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to evaluate AI response." });
  }
};

export const getMyEvaluations = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { module } = req.query || {};

    const rows = module
      ? await sql`
          SELECT id, module, response_id, evaluation_method, overall_score, relevance_score, completeness_score, accuracy_grounding_score, clarity_score, ground_truth_available, criteria_breakdown, evaluation_summary, created_at
          FROM ai_evaluations
          WHERE user_id = ${userId} AND module = ${String(module)}
          ORDER BY created_at DESC
          LIMIT 30
        `
      : await sql`
          SELECT id, module, response_id, evaluation_method, overall_score, relevance_score, completeness_score, accuracy_grounding_score, clarity_score, ground_truth_available, criteria_breakdown, evaluation_summary, created_at
          FROM ai_evaluations
          WHERE user_id = ${userId}
          ORDER BY created_at DESC
          LIMIT 30
        `;

    return res.json({ success: true, evaluations: rows });
  } catch (error) {
    console.error("getMyEvaluations error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to fetch evaluation history." });
  }
};
