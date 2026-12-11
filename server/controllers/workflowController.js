import sql from "../configs/db.js";
import { deductUserCredits } from "../middlewares/auth.js";
import { sanitizeErrorText } from "./aiController.js";
import {
  buildExecutionReport,
  executeWorkflowPipeline,
  initializeSteps,
  validateWorkflowInputs,
  WorkflowValidationError,
} from "../services/workflowEngineService.js";

function parsePositiveInt(val) {
  const n = Number(val);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export const getWorkflowRuns = async (req, res) => {
  try {
    const { userId } = req.auth();
    const runs = await sql`
      SELECT r.*, p.name AS project_name
      FROM workflow_runs r
      LEFT JOIN projects p ON p.id = r.project_id
      WHERE r.user_id = ${userId}
      ORDER BY r.created_at DESC
      LIMIT 50
    `;
    return res.json({ success: true, runs });
  } catch (error) {
    console.error("getWorkflowRuns error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to fetch workflow runs." });
  }
};

export const getWorkflowRunById = async (req, res) => {
  try {
    const { userId } = req.auth();
    const runId = parsePositiveInt(req.params.id);
    if (!runId) {
      return res.status(400).json({ success: false, message: "Invalid workflow run ID." });
    }

    const [run] = await sql`
      SELECT r.*, p.name AS project_name
      FROM workflow_runs r
      LEFT JOIN projects p ON p.id = r.project_id
      WHERE r.id = ${runId} AND r.user_id = ${userId}
    `;

    if (!run) {
      return res.status(404).json({ success: false, message: "Workflow run not found." });
    }

    return res.json({ success: true, run });
  } catch (error) {
    console.error("getWorkflowRunById error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to fetch workflow run." });
  }
};

export const runWorkflow = async (req, res, _next, deps = {}) => {
  try {
    const { userId } = req.auth();
    const { templateId, title, projectId, inputs = {} } = req.body || {};

    if (!templateId || typeof templateId !== "string") {
      return res.status(400).json({ success: false, message: "Template ID is required." });
    }

    let validatedInputs;
    try {
      validatedInputs = validateWorkflowInputs(templateId, inputs);
    } catch (valErr) {
      return res.status(400).json({
        success: false,
        message: valErr instanceof WorkflowValidationError ? valErr.message : "Invalid workflow inputs.",
      });
    }

    let cleanProjectId = null;
    if (projectId !== undefined && projectId !== null && projectId !== "") {
      cleanProjectId = parsePositiveInt(projectId);
      if (!cleanProjectId) {
        return res.status(400).json({ success: false, message: "Invalid projectId." });
      }
      const [ownedProj] = await sql`
        SELECT id FROM projects WHERE id = ${cleanProjectId} AND user_id = ${userId}
      `;
      if (!ownedProj) {
        return res.status(404).json({ success: false, message: "Target project not found or access denied." });
      }
    }

    const runTitle = String(title || `Workflow: ${templateId}`).trim().slice(0, 200);
    const initialSteps = initializeSteps(templateId);
    const startedAt = new Date().toISOString();

    const [run] = await sql`
      INSERT INTO workflow_runs (
        user_id,
        template_id,
        title,
        project_id,
        status,
        inputs,
        outputs,
        steps,
        started_at
      )
      VALUES (
        ${userId},
        ${templateId},
        ${runTitle},
        ${cleanProjectId},
        'running',
        ${JSON.stringify(validatedInputs)}::jsonb,
        '{}'::jsonb,
        ${JSON.stringify(initialSteps)}::jsonb,
        ${startedAt}
      )
      RETURNING *
    `;

    const result = await executeWorkflowPipeline({
      runId: run.id,
      templateId,
      title: runTitle,
      userId,
      projectId: cleanProjectId,
      inputs: validatedInputs,
      existingSteps: initialSteps,
      existingOutputs: {},
      resumeFromStep: 1,
      retryCount: 0,
      startedAt,
      deps,
    });

    const [updatedRun] = await sql`
      UPDATE workflow_runs
      SET status = ${result.status},
          steps = ${JSON.stringify(result.steps)}::jsonb,
          outputs = ${JSON.stringify(result.outputs)}::jsonb,
          duration_ms = ${result.durationMs},
          failed_step = ${result.failedStep},
          error_message = ${result.errorMessage},
          execution_report = ${JSON.stringify(result.executionReport)}::jsonb,
          completed_at = CURRENT_TIMESTAMP
      WHERE id = ${run.id}
      RETURNING *
    `;

    await sql`
      INSERT INTO usage_events (user_id, module, operation, status, metadata)
      VALUES (
        ${userId},
        'workflow_automation',
        'run_workflow',
        ${result.success ? "success" : "failed"},
        ${JSON.stringify({
          templateId,
          runId: run.id,
          durationMs: result.durationMs,
          failedStep: result.failedStep,
          creditsUsed: result.success ? 3 : 0,
        })}::jsonb
      )
    `;

    if (result.success) {
      const remainingCredits = await deductUserCredits(userId, 3);
      return res.json({
        success: true,
        run: updatedRun,
        outputs: result.outputs,
        steps: result.steps,
        durationMs: result.durationMs,
        executionReport: result.executionReport,
        credits: remainingCredits,
      });
    }

    return res.status(500).json({
      success: false,
      message: result.errorMessage || "Workflow execution failed.",
      runId: updatedRun.id,
      run: updatedRun,
      outputs: result.outputs,
      steps: result.steps,
      failedStep: result.failedStep,
      durationMs: result.durationMs,
      executionReport: result.executionReport,
    });
  } catch (error) {
    console.error("runWorkflow error:", sanitizeErrorText(error));
    return res.status(500).json({
      success: false,
      message: "Failed to execute workflow.",
    });
  }
};

export const retryWorkflowRun = async (req, res, _next, deps = {}) => {
  try {
    const { userId } = req.auth();
    const runId = parsePositiveInt(req.params.id);
    if (!runId) {
      return res.status(400).json({ success: false, message: "Invalid workflow run ID." });
    }

    const [existingRun] = await sql`
      SELECT * FROM workflow_runs WHERE id = ${runId} AND user_id = ${userId}
    `;

    if (!existingRun) {
      return res.status(404).json({ success: false, message: "Workflow run not found." });
    }

    if (existingRun.status !== "failed") {
      return res.status(400).json({
        success: false,
        message: `Only failed workflow runs can be retried (current status: ${existingRun.status}).`,
      });
    }

    let validatedInputs;
    try {
      validatedInputs = validateWorkflowInputs(existingRun.template_id, existingRun.inputs);
    } catch (valErr) {
      return res.status(400).json({
        success: false,
        message: valErr instanceof WorkflowValidationError ? valErr.message : "Stored workflow inputs are invalid.",
      });
    }

    const priorSteps = Array.isArray(existingRun.steps) && existingRun.steps.length > 0
      ? existingRun.steps
      : initializeSteps(existingRun.template_id);
    const failedStepObj = priorSteps.find((s) => s.status === "failed");
    const resumeFromStep = existingRun.failed_step || failedStepObj?.step || 1;
    const nextRetryCount = (existingRun.retry_count || 0) + 1;

    await sql`
      UPDATE workflow_runs
      SET status = 'running', retry_count = ${nextRetryCount}
      WHERE id = ${runId} AND user_id = ${userId}
    `;

    const result = await executeWorkflowPipeline({
      runId: existingRun.id,
      templateId: existingRun.template_id,
      title: existingRun.title,
      userId,
      projectId: existingRun.project_id,
      inputs: validatedInputs,
      existingSteps: priorSteps,
      existingOutputs: existingRun.outputs || {},
      resumeFromStep,
      retryCount: nextRetryCount,
      startedAt: existingRun.started_at || existingRun.created_at,
      deps,
    });

    const [updatedRun] = await sql`
      UPDATE workflow_runs
      SET status = ${result.status},
          steps = ${JSON.stringify(result.steps)}::jsonb,
          outputs = ${JSON.stringify(result.outputs)}::jsonb,
          duration_ms = ${result.durationMs},
          failed_step = ${result.failedStep},
          error_message = ${result.errorMessage},
          execution_report = ${JSON.stringify(result.executionReport)}::jsonb,
          retry_count = ${nextRetryCount},
          completed_at = CURRENT_TIMESTAMP
      WHERE id = ${existingRun.id}
      RETURNING *
    `;

    await sql`
      INSERT INTO usage_events (user_id, module, operation, status, metadata)
      VALUES (
        ${userId},
        'workflow_automation',
        'retry_workflow',
        ${result.success ? "success" : "failed"},
        ${JSON.stringify({
          templateId: existingRun.template_id,
          runId: existingRun.id,
          resumedFromStep: resumeFromStep,
          retryCount: nextRetryCount,
          durationMs: result.durationMs,
          creditsUsed: result.success ? 3 : 0,
        })}::jsonb
      )
    `;

    if (result.success) {
      const remainingCredits = await deductUserCredits(userId, 3);
      return res.json({
        success: true,
        run: updatedRun,
        outputs: result.outputs,
        steps: result.steps,
        durationMs: result.durationMs,
        executionReport: result.executionReport,
        resumedFromStep: resumeFromStep,
        credits: remainingCredits,
      });
    }

    return res.status(500).json({
      success: false,
      message: result.errorMessage || "Workflow retry failed.",
      run: updatedRun,
      outputs: result.outputs,
      steps: result.steps,
      failedStep: result.failedStep,
      durationMs: result.durationMs,
      executionReport: result.executionReport,
    });
  } catch (error) {
    console.error("retryWorkflowRun error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to retry workflow run." });
  }
};

export const cancelWorkflowRun = async (req, res) => {
  try {
    const { userId } = req.auth();
    const runId = parsePositiveInt(req.params.id);
    if (!runId) {
      return res.status(400).json({ success: false, message: "Invalid workflow run ID." });
    }

    const [existing] = await sql`
      SELECT * FROM workflow_runs WHERE id = ${runId} AND user_id = ${userId} AND status = 'running'
    `;

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Run not found, not owned by user, or not in running state.",
      });
    }

    const steps = (Array.isArray(existing.steps) ? existing.steps : []).map((s) =>
      s.status === "running" || s.status === "pending"
        ? { ...s, status: "skipped", error: "Cancelled by user" }
        : s
    );
    const completedAt = new Date().toISOString();
    const executionReport = buildExecutionReport({
      runId: existing.id,
      templateId: existing.template_id,
      title: existing.title,
      status: "cancelled",
      startedAt: existing.started_at || existing.created_at,
      completedAt,
      totalDurationMs: existing.duration_ms || 0,
      steps,
      outputs: existing.outputs || {},
      retryCount: existing.retry_count || 0,
      errorMessage: "Cancelled by user",
    });

    const [cancelled] = await sql`
      UPDATE workflow_runs
      SET status = 'cancelled',
          steps = ${JSON.stringify(steps)}::jsonb,
          execution_report = ${JSON.stringify(executionReport)}::jsonb,
          error_message = 'Cancelled by user',
          completed_at = CURRENT_TIMESTAMP
      WHERE id = ${runId} AND user_id = ${userId} AND status = 'running'
      RETURNING *
    `;

    return res.json({ success: true, message: "Workflow run cancelled.", run: cancelled });
  } catch (error) {
    console.error("cancelWorkflowRun error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to cancel workflow run." });
  }
};

export const deleteWorkflowRun = async (req, res) => {
  try {
    const { userId } = req.auth();
    const runId = parsePositiveInt(req.params.id);
    if (!runId) {
      return res.status(400).json({ success: false, message: "Invalid workflow run ID." });
    }

    const deleted = await sql`
      DELETE FROM workflow_runs
      WHERE id = ${runId} AND user_id = ${userId}
      RETURNING id
    `;

    if (deleted.length === 0) {
      return res.status(404).json({ success: false, message: "Workflow run not found." });
    }

    return res.json({ success: true, deletedId: deleted[0].id });
  } catch (error) {
    console.error("deleteWorkflowRun error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to delete workflow run." });
  }
};
