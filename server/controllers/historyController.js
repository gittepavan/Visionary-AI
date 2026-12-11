import sql from "../configs/db.js";
import { sanitizeErrorText } from "./aiController.js";

function parseDateWindow(query = {}) {
  const { days, startDate, endDate } = query || {};
  const isoRegex = /^\d{4}-\d{2}-\d{2}$/;

  if (startDate || endDate) {
    if ((startDate && !isoRegex.test(startDate)) || (endDate && !isoRegex.test(endDate))) {
      return { error: "Invalid date format. Expected YYYY-MM-DD." };
    }
    const start = startDate ? new Date(`${startDate}T00:00:00.000Z`) : new Date(Date.now() - 30 * 86400000);
    const end = endDate ? new Date(`${endDate}T23:59:59.999Z`) : new Date();
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      return { error: "Invalid custom date range." };
    }
    const diffDays = Math.ceil((end.getTime() - start.getTime()) / 86400000);
    if (diffDays > 366) {
      return { error: "Date range cannot exceed 366 days." };
    }
    return {
      startIso: start.toISOString(),
      endIso: end.toISOString(),
      windowDays: Math.max(1, diffDays),
    };
  }

  const parsedDays = Number(days || 30);
  const windowDays = [7, 30, 90, 365].includes(parsedDays) ? parsedDays : 30;
  const end = new Date();
  const start = new Date(end.getTime() - windowDays * 86400000);
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    windowDays,
  };
}

export const getUnifiedHistory = async (req, res) => {
  try {
    const { userId } = req.auth();
    const { module, status, limit = 50, search } = req.query;
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

    const [creations, workflows, files, codeAnalyses, careerPredictions] = await Promise.all([
      sql`
        SELECT id, type as module, title, prompt, content, is_favorite, created_at, 'completed' as status
        FROM creations
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT ${safeLimit};
      `,
      sql`
        SELECT id, 'workflow' as module, title, template_id as prompt,
               COALESCE(error_message, 'Execution finished') as content,
               false as is_favorite, created_at, status
        FROM workflow_runs
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT ${safeLimit};
      `,
      sql`
        SELECT id, 'document' as module, name as title, file_type as prompt, file_url as content,
               false as is_favorite, created_at, 'completed' as status
        FROM files
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT ${safeLimit};
      `,
      sql`
        SELECT id, 'code-audit' as module, COALESCE(file_name, language || ' (' || analysis_type || ')') as title,
               'Score ' || quality_score || '/100' as prompt,
               COALESCE(ai_review_summary->>'executiveSummary', 'Static security audit completed') as content,
               false as is_favorite, created_at, 'completed' as status
        FROM code_analyses
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT ${safeLimit};
      `.catch(() => []),
      sql`
        SELECT id, 'career-ml' as module, 'ML Role: ' || predicted_role as title,
               confidence_status as prompt,
               COALESCE(explanation, predicted_role) as content,
               false as is_favorite, created_at, 'completed' as status
        FROM career_predictions
        WHERE user_id = ${userId}
        ORDER BY created_at DESC
        LIMIT ${safeLimit};
      `.catch(() => []),
    ]);

    let combined = [...creations, ...workflows, ...files, ...codeAnalyses, ...careerPredictions];
    if (module && module !== 'all') {
      combined = combined.filter((item) => item.module === module);
    }
    if (status && status !== 'all') {
      combined = combined.filter((item) => item.status === status);
    }
    if (search && search.trim()) {
      const q = search.toLowerCase();
      combined = combined.filter(
        (item) =>
          (item.title && item.title.toLowerCase().includes(q)) ||
          (item.prompt && item.prompt.toLowerCase().includes(q))
      );
    }

    combined.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    return res.json({ success: true, history: combined.slice(0, safeLimit) });
  } catch (error) {
    console.error("getUnifiedHistory error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to load unified history." });
  }
};

export const getUsageStats = async (req, res) => {
  try {
    const { userId } = req.auth();
    const plan = req.plan || 'free';
    const free_usage = req.free_usage || 0;

    const window = parseDateWindow(req.query);
    if (window.error) {
      return res.status(400).json({ success: false, message: window.error });
    }
    const { startIso, endIso, windowDays } = window;

    const [
      [creationsCount],
      [projectsCount],
      [filesCount],
      [workflowSummary],
      [resumeCount],
      [careerPredCount],
      [codeAnalysisCount],
      [ragChatCount],
      typeBreakdown,
      periodCreations,
      periodWorkflows,
      periodCode,
      periodCareer,
      periodRag,
      periodUsageEvents,
      periodEvalTrends,
      [creditRow],
      [creditUsageTotals],
    ] = await Promise.all([
      sql`SELECT COUNT(*)::int as count FROM creations WHERE user_id = ${userId}`,
      sql`SELECT COUNT(*)::int as count FROM projects WHERE user_id = ${userId}`,
      sql`SELECT COUNT(*)::int as count FROM files WHERE user_id = ${userId}`,
      sql`
        SELECT
          COUNT(*)::int AS total,
          COUNT(CASE WHEN status = 'completed' THEN 1 END)::int AS completed,
          COUNT(CASE WHEN status = 'failed' THEN 1 END)::int AS failed,
          COUNT(CASE WHEN status = 'cancelled' THEN 1 END)::int AS cancelled,
          ROUND(AVG(duration_ms))::int AS avg_duration_ms
        FROM workflow_runs
        WHERE user_id = ${userId}
      `,
      sql`SELECT COUNT(*)::int as count FROM career_tracker WHERE user_id = ${userId} AND type = 'review'`,
      sql`SELECT COUNT(*)::int as count FROM career_predictions WHERE user_id = ${userId}`.catch(() => [{ count: 0 }]),
      sql`SELECT COUNT(*)::int as count FROM code_analyses WHERE user_id = ${userId}`.catch(() => [{ count: 0 }]),
      sql`
        SELECT COUNT(*)::int as count
        FROM doc_messages m
        INNER JOIN doc_conversations c ON c.id = m.conversation_id
        WHERE c.user_id = ${userId} AND m.role = 'assistant'
      `.catch(() => [{ count: 0 }]),
      sql`
        SELECT type, COUNT(*)::int as count
        FROM creations
        WHERE user_id = ${userId}
        GROUP BY type;
      `,
      sql`
        SELECT TO_CHAR(DATE(created_at), 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
        FROM creations
        WHERE user_id = ${userId} AND created_at >= ${startIso}::timestamptz AND created_at <= ${endIso}::timestamptz
        GROUP BY DATE(created_at)
        ORDER BY DATE(created_at) ASC
      `,
      sql`
        SELECT
          TO_CHAR(DATE(created_at), 'YYYY-MM-DD') AS day,
          COUNT(*)::int AS total,
          COUNT(CASE WHEN status = 'completed' THEN 1 END)::int AS completed,
          COUNT(CASE WHEN status = 'failed' THEN 1 END)::int AS failed
        FROM workflow_runs
        WHERE user_id = ${userId} AND created_at >= ${startIso}::timestamptz AND created_at <= ${endIso}::timestamptz
        GROUP BY DATE(created_at)
      `,
      sql`
        SELECT TO_CHAR(DATE(created_at), 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
        FROM code_analyses
        WHERE user_id = ${userId} AND created_at >= ${startIso}::timestamptz AND created_at <= ${endIso}::timestamptz
        GROUP BY DATE(created_at)
      `.catch(() => []),
      sql`
        SELECT TO_CHAR(DATE(created_at), 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
        FROM career_predictions
        WHERE user_id = ${userId} AND created_at >= ${startIso}::timestamptz AND created_at <= ${endIso}::timestamptz
        GROUP BY DATE(created_at)
      `.catch(() => []),
      sql`
        SELECT TO_CHAR(DATE(m.created_at), 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
        FROM doc_messages m
        INNER JOIN doc_conversations c ON c.id = m.conversation_id
        WHERE c.user_id = ${userId} AND m.role = 'assistant'
          AND m.created_at >= ${startIso}::timestamptz AND m.created_at <= ${endIso}::timestamptz
        GROUP BY DATE(m.created_at)
      `.catch(() => []),
      sql`
        SELECT
          TO_CHAR(DATE(created_at), 'YYYY-MM-DD') AS day,
          COUNT(*)::int AS event_count,
          COALESCE(SUM(CASE WHEN (metadata->>'creditsUsed') ~ '^[0-9]+$' THEN (metadata->>'creditsUsed')::int ELSE 0 END), 0)::int AS credits_logged
        FROM usage_events
        WHERE user_id = ${userId} AND created_at >= ${startIso}::timestamptz AND created_at <= ${endIso}::timestamptz
        GROUP BY DATE(created_at)
      `.catch(() => []),
      sql`
        SELECT
          TO_CHAR(DATE(created_at), 'YYYY-MM-DD') AS day,
          COUNT(*)::int AS eval_count,
          ROUND(AVG(overall_score), 1)::float AS avg_quality_score
        FROM ai_evaluations
        WHERE user_id = ${userId} AND created_at >= ${startIso}::timestamptz AND created_at <= ${endIso}::timestamptz
        GROUP BY DATE(created_at)
        ORDER BY DATE(created_at) ASC
      `.catch(() => []),
      sql`SELECT * FROM user_credits WHERE user_id = ${userId};`,
      sql`
        SELECT
          COALESCE(SUM(CASE WHEN (metadata->>'creditsUsed') ~ '^[0-9]+$' THEN (metadata->>'creditsUsed')::int ELSE 0 END), 0)::int AS logged_credits_used
        FROM usage_events
        WHERE user_id = ${userId}
      `.catch(() => [{ logged_credits_used: 0 }]),
    ]);

    const totalCreations = creationsCount?.count || 0;
    const totalWorkflows = workflowSummary?.total || 0;
    const totalFiles = filesCount?.count || 0;
    const totalResumeAnalyses = resumeCount?.count || 0;
    const totalCareerPredictions = careerPredCount?.count || 0;
    const totalCodeAnalyses = codeAnalysisCount?.count || 0;
    const totalRagChats = ragChatCount?.count || 0;

    const totalAiOperations =
      totalCreations + totalWorkflows + totalCodeAnalyses + totalCareerPredictions + totalRagChats;

    const credits = creditRow
      ? creditRow.credits_balance
      : plan === 'premium'
      ? 500
      : Math.max(0, 10 - free_usage);

    // Build daily merged series across all user activity within window
    const dayMap = new Map();
    const ensureDay = (d) => {
      if (!dayMap.has(d)) {
        dayMap.set(d, {
          day: d,
          operations: 0,
          creations: 0,
          workflows: 0,
          codeAnalyses: 0,
          careerPredictions: 0,
          ragChats: 0,
          creditsLogged: 0,
        });
      }
      return dayMap.get(d);
    };

    for (const r of periodCreations) {
      const e = ensureDay(r.day);
      e.creations += r.count;
      e.operations += r.count;
    }
    for (const r of periodWorkflows) {
      const e = ensureDay(r.day);
      e.workflows += r.total;
      e.operations += r.total;
    }
    for (const r of periodCode) {
      const e = ensureDay(r.day);
      e.codeAnalyses += r.count;
      e.operations += r.count;
    }
    for (const r of periodCareer) {
      const e = ensureDay(r.day);
      e.careerPredictions += r.count;
      e.operations += r.count;
    }
    for (const r of periodRag) {
      const e = ensureDay(r.day);
      e.ragChats += r.count;
      e.operations += r.count;
    }
    for (const r of periodUsageEvents) {
      const e = ensureDay(r.day);
      e.creditsLogged += r.credits_logged;
    }

    const usageOverTime = Array.from(dayMap.values()).sort((a, b) => a.day.localeCompare(b.day));

    // Recent 7-day array compatible with legacy consumers
    const recentActivity = periodCreations.map((r) => ({ day: r.day, count: r.count }));

    const writingCount = typeBreakdown
      .filter((t) => t.type === 'article' || t.type === 'summary')
      .reduce((acc, t) => acc + t.count, 0);
    const creativeCount = typeBreakdown
      .filter((t) => t.type === 'image')
      .reduce((acc, t) => acc + t.count, 0);
    const legacyQuickCodeCount = typeBreakdown
      .filter((t) => t.type === 'quick-code')
      .reduce((acc, t) => acc + t.count, 0);

    const moduleUsageComparison = [
      { module: 'writing', label: 'Writing & Summaries', count: writingCount },
      { module: 'rag_docs', label: 'Document Intelligence (RAG)', count: totalRagChats },
      { module: 'dev_assistant', label: 'Developer Assistant', count: legacyQuickCodeCount + totalCodeAnalyses },
      { module: 'career_ml', label: 'ML Career Predictor', count: totalCareerPredictions },
      { module: 'resume_analyzer', label: 'Resume Analyzer', count: totalResumeAnalyses },
      { module: 'workflows', label: 'Workflow Automation', count: totalWorkflows },
      { module: 'creative_studio', label: 'Creative Studio', count: creativeCount },
    ].map((m) => ({
      ...m,
      sharePct: totalAiOperations > 0 ? Math.round((m.count / Math.max(1, totalAiOperations)) * 100) : 0,
    }));

    const wfCompleted = workflowSummary?.completed || 0;
    const wfFailed = workflowSummary?.failed || 0;
    const wfDecided = wfCompleted + wfFailed;

    return res.json({
      success: true,
      stats: {
        totalAiOperations,
        totalCreations,
        totalProjects: projectsCount?.count || 0,
        totalFiles,
        totalDocumentsProcessed: totalFiles,
        totalRagChats,
        totalResumeAnalyses,
        totalCareerPredictions,
        totalCodeAnalyses,
        totalWorkflows,
        workflowStats: {
          total: totalWorkflows,
          completed: wfCompleted,
          failed: wfFailed,
          cancelled: workflowSummary?.cancelled || 0,
          successRatePct: wfDecided > 0 ? Math.round((wfCompleted / wfDecided) * 100) : null,
          avgDurationMs: workflowSummary?.avg_duration_ms ?? null,
        },
        plan,
        freeUsage: free_usage,
        maxFreeLimit: 10,
        creditsBalance: credits,
        remainingCredits: credits,
        totalCreditsPurchased: creditRow?.total_purchased || 0,
        creditsUsed: creditUsageTotals?.logged_credits_used || 0,
        typeBreakdown,
        recentActivity,
        windowDays,
        usageOverTime,
        moduleUsageComparison,
        feedbackQualityTrends: periodEvalTrends,
      },
    });
  } catch (error) {
    console.error("getUsageStats error:", sanitizeErrorText(error));
    return res.status(500).json({ success: false, message: "Failed to load usage statistics." });
  }
};
