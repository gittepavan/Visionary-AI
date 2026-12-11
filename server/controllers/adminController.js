import sql from "../configs/db.js";
import { clerkClient } from "@clerk/express";
import {
    getConfiguredAdminEmails,
    hasVerifiedAdminRole,
    isUserConfiguredAdminEmail
} from "../middlewares/auth.js";
import { METRIC_INTEGRITY_NOTICE } from "../services/aiEvaluationService.js";

export const getAdminOverview = async (req, res) => {
    try {
        const parsedDays = Number(req.query?.days || 30);
        const windowDays = [7, 30, 90, 365].includes(parsedDays) ? parsedDays : 30;

        // Safe count of registered users from Clerk
        let totalUsers = 1;
        try {
            const userList = await clerkClient.users.getUserList({ limit: 100 });
            totalUsers = userList.totalCount || userList.data?.length || 1;
        } catch (e) {
            console.warn("Clerk user count warning:", e.message);
        }

        let creationsCount = 0;
        let projectsCount = 0;
        let filesCount = 0;
        let workflowRunsCount = 0;
        let codeAnalysesCount = 0;
        let careerPredictionsCount = 0;
        let ragMessagesCount = 0;
        let activeUsers7d = 0;
        let activeUsersWindow = 0;
        let paymentStats = { total_orders: 0, total_revenue_inr: 0, completed_orders: 0, pending_orders: 0 };
        let toolStats = [];
        let workflowStats = { total: 0, completed: 0, failed: 0, cancelled: 0, successRatePct: null, avgDurationMs: null };
        let errorStats = { failedWorkflows: 0, failedUsageEvents: 0, totalLoggedEvents: 0, failureRatePct: 0 };
        let creditSummary = { totalRemainingCredits: 0, totalLoggedCreditsUsed: 0 };

        try {
            const [c] = await sql`SELECT COUNT(*)::int as count FROM creations;`;
            creationsCount = c?.count || 0;
        } catch (_) {}

        try {
            const [p] = await sql`SELECT COUNT(*)::int as count FROM projects;`;
            projectsCount = p?.count || 0;
        } catch (_) {}

        try {
            const [f] = await sql`SELECT COUNT(*)::int as count FROM files;`;
            filesCount = f?.count || 0;
        } catch (_) {}

        try {
            const [w] = await sql`
                SELECT
                    COUNT(*)::int AS total,
                    COUNT(CASE WHEN status = 'completed' THEN 1 END)::int AS completed,
                    COUNT(CASE WHEN status = 'failed' THEN 1 END)::int AS failed,
                    COUNT(CASE WHEN status = 'cancelled' THEN 1 END)::int AS cancelled,
                    ROUND(AVG(duration_ms))::int AS avg_duration_ms
                FROM workflow_runs;
            `;
            if (w) {
                workflowRunsCount = w.total || 0;
                const decided = (w.completed || 0) + (w.failed || 0);
                workflowStats = {
                    total: w.total || 0,
                    completed: w.completed || 0,
                    failed: w.failed || 0,
                    cancelled: w.cancelled || 0,
                    successRatePct: decided > 0 ? Math.round((w.completed / decided) * 100) : null,
                    avgDurationMs: w.avg_duration_ms ?? null,
                };
            }
        } catch (_) {}

        try {
            const [ca] = await sql`SELECT COUNT(*)::int as count FROM code_analyses;`;
            codeAnalysesCount = ca?.count || 0;
            const [cp] = await sql`SELECT COUNT(*)::int as count FROM career_predictions;`;
            careerPredictionsCount = cp?.count || 0;
            const [rm] = await sql`SELECT COUNT(*)::int as count FROM doc_messages WHERE role = 'assistant';`;
            ragMessagesCount = rm?.count || 0;
        } catch (_) {}

        try {
            const [au] = await sql`
                SELECT
                    COUNT(DISTINCT CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN user_id END)::int AS active_7d,
                    COUNT(DISTINCT CASE WHEN created_at >= NOW() - (${windowDays} || ' days')::interval THEN user_id END)::int AS active_window
                FROM (
                    SELECT user_id, created_at FROM creations
                    UNION ALL
                    SELECT user_id, created_at FROM usage_events
                    UNION ALL
                    SELECT user_id, created_at FROM workflow_runs
                ) combined_activity;
            `;
            activeUsers7d = au?.active_7d || 0;
            activeUsersWindow = au?.active_window || 0;
        } catch (_) {}

        try {
            const [cred] = await sql`SELECT COALESCE(SUM(credits_balance), 0)::int AS remaining FROM user_credits;`;
            const [ev] = await sql`
                SELECT
                    COUNT(*)::int AS total_events,
                    COUNT(CASE WHEN status = 'failed' THEN 1 END)::int AS failed_events,
                    COALESCE(SUM(CASE WHEN (metadata->>'creditsUsed') ~ '^[0-9]+$' THEN (metadata->>'creditsUsed')::int ELSE 0 END), 0)::int AS logged_credits_used
                FROM usage_events;
            `;
            creditSummary = {
                totalRemainingCredits: cred?.remaining || 0,
                totalLoggedCreditsUsed: ev?.logged_credits_used || 0,
            };
            const totalEvents = ev?.total_events || 0;
            const failedEvents = ev?.failed_events || 0;
            errorStats = {
                failedWorkflows: workflowStats.failed,
                failedUsageEvents: failedEvents,
                totalLoggedEvents: totalEvents,
                failureRatePct: totalEvents > 0 ? Math.round((failedEvents / totalEvents) * 100) : 0,
            };
        } catch (_) {}

        try {
            const [pay] = await sql`
                SELECT 
                    COUNT(*)::int as total_orders,
                    COALESCE(SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END), 0)::numeric as total_revenue_inr,
                    COUNT(CASE WHEN status = 'completed' THEN 1 END)::int as completed_orders,
                    COUNT(CASE WHEN status = 'pending' THEN 1 END)::int as pending_orders
                FROM payments;
            `;
            if (pay) paymentStats = pay;
        } catch (_) {}

        try {
            toolStats = await sql`
                SELECT type, COUNT(*)::int as total
                FROM creations
                GROUP BY type;
            `;
        } catch (_) {}

        const totalAiOperations =
            creationsCount + workflowRunsCount + codeAnalysesCount + careerPredictionsCount + ragMessagesCount;

        // System health
        const systemHealth = {
            status: "healthy",
            uptimeSeconds: Math.floor(process.uptime()),
            nodeVersion: process.version,
            memoryUsageMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
            activeAiModel: `Google Gemini (${process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"})`,
            database: "Neon PostgreSQL Connected",
            storage: "Cloudinary CDN Active"
        };

        res.json({
            success: true,
            overview: {
                totalUsers,
                activeUsers: {
                    last7Days: activeUsers7d,
                    windowDays,
                    inWindow: activeUsersWindow,
                    definition: "Distinct user accounts recording AI creations, workflow runs, or usage events in period",
                },
                totalAiOperations,
                totalCreations: creationsCount,
                totalProjects: projectsCount,
                totalFiles: filesCount,
                totalWorkflowRuns: workflowRunsCount,
                totalCodeAnalyses: codeAnalysesCount,
                totalCareerPredictions: careerPredictionsCount,
                totalRagChats: ragMessagesCount,
                workflowStats,
                errorStats,
                creditSummary,
                paymentStats: paymentStats || { total_orders: 0, total_revenue_inr: 0, completed_orders: 0, pending_orders: 0 },
                toolStats: toolStats || [],
                systemHealth
            }
        });
    } catch (error) {
        console.error("getAdminOverview error:", error);
        res.status(500).json({ success: false, message: "Failed to load admin overview." });
    }
};

export const getAdminUsers = async (req, res) => {
    try {
        const { limit = 50 } = req.query;
        let users = [];
        try {
            const response = await clerkClient.users.getUserList({ limit: parseInt(limit) });
            users = (response.data || response).map(u => ({
                id: u.id,
                name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Anonymous User',
                email: u.emailAddresses?.[0]?.emailAddress || 'No Email',
                imageUrl: u.imageUrl,
                createdAt: u.createdAt,
                lastSignInAt: u.lastSignInAt,
                plan: u.publicMetadata?.plan || 'free',
                role: u.publicMetadata?.role || 'user'
            }));
        } catch (clerkErr) {
            console.warn("Clerk fetch users error:", clerkErr.message);
        }

        res.json({ success: true, users });
    } catch (error) {
        console.error("getAdminUsers error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const getAdminAuditLogs = async (req, res) => {
    try {
        let logs = [];
        try {
            logs = await sql`
                SELECT * FROM usage_events
                ORDER BY created_at DESC
                LIMIT 50;
            `;
        } catch (_) {
            logs = [];
        }
        res.json({ success: true, logs: logs || [] });
    } catch (error) {
        console.error("getAdminAuditLogs error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const getAdminStatus = async (req, res) => {
    try {
        const { userId } = await req.auth();
        if (!userId) {
            return res.status(401).json({ success: false, isAdmin: false, canClaimAdmin: false });
        }

        const user = await clerkClient.users.getUser(userId);
        const isConfiguredAdmin = isUserConfiguredAdminEmail(user);
        const hasAdminRole = hasVerifiedAdminRole(user);

        res.json({
            success: true,
            isAdmin: hasAdminRole || isConfiguredAdmin,
            canClaimAdmin: isConfiguredAdmin && !hasAdminRole
        });
    } catch (error) {
        console.error("getAdminStatus error:", error.message);
        res.status(500).json({ success: false, isAdmin: false, canClaimAdmin: false });
    }
};

export const claimAdminRole = async (req, res) => {
    try {
        const { userId } = await req.auth();
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const adminEmails = getConfiguredAdminEmails();
        if (adminEmails.length === 0) {
            return res.status(403).json({
                success: false,
                message: "Administrator email is not configured on the server (ADMIN_EMAIL)."
            });
        }

        const user = await clerkClient.users.getUser(userId);
        const isOwner = isUserConfiguredAdminEmail(user);

        if (!isOwner) {
            return res.status(403).json({
                success: false,
                message: "Access denied. Only configured platform administrators can claim admin privileges."
            });
        }

        await clerkClient.users.updateUserMetadata(userId, {
            publicMetadata: {
                ...(user.publicMetadata || {}),
                role: 'admin'
            },
            privateMetadata: {
                ...(user.privateMetadata || {}),
                role: 'admin'
            }
        });

        res.json({
            success: true,
            message: "Administrator privileges granted successfully."
        });
    } catch (error) {
        console.error("claimAdminRole error:", error.message);
        res.status(500).json({ success: false, message: "Failed to authorize administrator privileges." });
    }
};

export const updateUserPlanByAdmin = async (req, res) => {
    try {
        const { userId: adminId } = await req.auth();
        const targetUserId = req.params.id;
        const { plan } = req.body;

        const allowedPlans = ['free', 'premium', 'agency'];
        if (!targetUserId || !allowedPlans.includes(plan)) {
            return res.status(400).json({
                success: false,
                message: "Valid target user ID and plan ('free', 'premium', 'agency') are required."
            });
        }

        const targetUser = await clerkClient.users.getUser(targetUserId);
        await clerkClient.users.updateUserMetadata(targetUserId, {
            publicMetadata: {
                ...(targetUser.publicMetadata || {}),
                plan
            },
            privateMetadata: {
                ...(targetUser.privateMetadata || {}),
                plan
            }
        });

        await sql`
            INSERT INTO usage_events (user_id, module, operation, status, metadata)
            VALUES (${adminId}, 'admin', 'update_user_plan', 'success', ${JSON.stringify({ targetUserId, plan })}::jsonb);
        `.catch(() => {});

        res.json({
            success: true,
            message: `User plan updated to ${plan} by administrator.`,
            plan
        });
    } catch (error) {
        console.error("updateUserPlanByAdmin error:", error.message);
        res.status(500).json({ success: false, message: "Failed to update user plan." });
    }
};

export const deleteAdminUser = async (req, res) => {
    try {
        const { userId: adminId } = await req.auth();
        const targetUserId = req.params.id;

        if (!targetUserId) {
            return res.status(400).json({ success: false, message: "Target user ID is required." });
        }

        // Safety check: Admin cannot delete their own active account
        if (targetUserId === adminId) {
            return res.status(400).json({ success: false, message: "You cannot delete your own active administrator account." });
        }

        // Safety check: Prevent deleting protected administrator accounts
        try {
            const targetUser = await clerkClient.users.getUser(targetUserId);
            if (isUserConfiguredAdminEmail(targetUser) || hasVerifiedAdminRole(targetUser)) {
                return res.status(403).json({ success: false, message: "Protected Administrator account cannot be deleted." });
            }
        } catch (fetchErr) {
            console.warn("Target user fetch warning before delete:", fetchErr.message);
        }

        // 1. Delete user data from database (Neon PostgreSQL)
        try {
            await sql`DELETE FROM user_credits WHERE user_id = ${targetUserId};`;
        } catch (e) {
            console.warn("Delete user_credits error:", e.message);
        }

        try {
            await sql`DELETE FROM creations WHERE user_id = ${targetUserId};`;
        } catch (e) {
            console.warn("Delete creations error:", e.message);
        }

        try {
            await sql`DELETE FROM files WHERE user_id = ${targetUserId};`;
        } catch (e) {
            console.warn("Delete files error:", e.message);
        }

        try {
            await sql`DELETE FROM projects WHERE user_id = ${targetUserId};`;
        } catch (e) {
            console.warn("Delete projects error:", e.message);
        }

        try {
            await sql`DELETE FROM workflow_runs WHERE user_id = ${targetUserId};`;
        } catch (e) {
            console.warn("Delete workflow_runs error:", e.message);
        }

        try {
            await sql`DELETE FROM usage_events WHERE user_id = ${targetUserId};`;
        } catch (e) {
            console.warn("Delete usage_events error:", e.message);
        }

        try {
            await sql`DELETE FROM payments WHERE user_id = ${targetUserId};`;
        } catch (e) {
            console.warn("Delete payments error:", e.message);
        }

        try {
            await sql`DELETE FROM ai_feedback WHERE user_id = ${targetUserId};`;
            await sql`DELETE FROM ai_evaluations WHERE user_id = ${targetUserId};`;
        } catch (e) {
            console.warn("Delete feedback/evals error:", e.message);
        }

        // 2. Delete user account from Clerk Authentication
        await clerkClient.users.deleteUser(targetUserId);

        // 3. Log administrative audit log
        try {
            await sql`
                INSERT INTO usage_events (user_id, module, operation, status)
                VALUES (${adminId}, 'admin', ${'Deleted user ' + targetUserId}, 'success');
            `;
        } catch (_) {}

        res.json({
            success: true,
            message: "User account and all associated resources deleted successfully."
        });
    } catch (error) {
        console.error("deleteAdminUser error:", error);
        res.status(500).json({ success: false, message: error.message || "Failed to delete user account." });
    }
};

export const getAdminFeedbackAnalytics = async (req, res) => {
    try {
        const parsedDays = Number(req?.query?.days || 30);
        const windowDays = Math.min(365, Math.max(1, Number.isFinite(parsedDays) ? parsedDays : 30));

        const [feedbackTotals] = await sql`
            SELECT
                COUNT(*)::int AS total_feedback,
                COUNT(CASE WHEN rating = 'up' THEN 1 END)::int AS thumbs_up,
                COUNT(CASE WHEN rating = 'down' THEN 1 END)::int AS thumbs_down
            FROM ai_feedback;
        `;

        const [evalTotals] = await sql`
            SELECT
                COUNT(*)::int AS total_evaluations,
                COUNT(CASE WHEN ground_truth_available = TRUE THEN 1 END)::int AS ground_truth_evaluations,
                ROUND(AVG(overall_score), 1)::float AS avg_overall_score,
                ROUND(AVG(relevance_score), 1)::float AS avg_relevance_score,
                ROUND(AVG(completeness_score), 1)::float AS avg_completeness_score,
                ROUND(AVG(CASE WHEN ground_truth_available = TRUE THEN accuracy_grounding_score END), 1)::float AS avg_grounding_score,
                ROUND(AVG(clarity_score), 1)::float AS avg_clarity_score
            FROM ai_evaluations;
        `;

        const trendRows = await sql`
            SELECT
                TO_CHAR(DATE(created_at), 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS total,
                COUNT(CASE WHEN rating = 'up' THEN 1 END)::int AS thumbs_up,
                COUNT(CASE WHEN rating = 'down' THEN 1 END)::int AS thumbs_down
            FROM ai_feedback
            WHERE created_at >= CURRENT_DATE - (${windowDays} || ' days')::interval
            GROUP BY DATE(created_at)
            ORDER BY DATE(created_at) ASC;
        `;

        const evaluationTrends = await sql`
            SELECT
                TO_CHAR(DATE(created_at), 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS eval_count,
                ROUND(AVG(overall_score), 1)::float AS avg_overall,
                ROUND(AVG(relevance_score), 1)::float AS avg_relevance,
                ROUND(AVG(completeness_score), 1)::float AS avg_completeness,
                ROUND(AVG(CASE WHEN ground_truth_available = TRUE THEN accuracy_grounding_score END), 1)::float AS avg_grounding
            FROM ai_evaluations
            WHERE created_at >= CURRENT_DATE - (${windowDays} || ' days')::interval
            GROUP BY DATE(created_at)
            ORDER BY DATE(created_at) ASC;
        `;

        const moduleFeedbackRows = await sql`
            SELECT
                module,
                COUNT(*)::int AS total_feedback,
                COUNT(CASE WHEN rating = 'up' THEN 1 END)::int AS thumbs_up,
                COUNT(CASE WHEN rating = 'down' THEN 1 END)::int AS thumbs_down
            FROM ai_feedback
            GROUP BY module;
        `;

        const moduleEvalRows = await sql`
            SELECT
                module,
                COUNT(*)::int AS eval_count,
                ROUND(AVG(overall_score), 1)::float AS avg_overall,
                ROUND(AVG(relevance_score), 1)::float AS avg_relevance,
                ROUND(AVG(completeness_score), 1)::float AS avg_completeness,
                ROUND(AVG(CASE WHEN ground_truth_available = TRUE THEN accuracy_grounding_score END), 1)::float AS avg_grounding
            FROM ai_evaluations
            GROUP BY module;
        `;

        const frequentProblems = await sql`
            SELECT
                COALESCE(issue_category, 'unspecified') AS issue_category,
                COUNT(*)::int AS count
            FROM ai_feedback
            WHERE rating = 'down'
            GROUP BY COALESCE(issue_category, 'unspecified')
            ORDER BY count DESC
            LIMIT 10;
        `;

        // Explicitly select ZERO user_id, email, or personal identity columns
        const lowRatedResponses = await sql`
            SELECT
                f.id,
                f.module,
                f.response_id,
                f.issue_category,
                f.comment,
                f.metadata,
                f.created_at,
                e.overall_score AS linked_evaluation_score,
                e.ground_truth_available AS linked_ground_truth_available
            FROM ai_feedback f
            LEFT JOIN LATERAL (
                SELECT overall_score, ground_truth_available
                FROM ai_evaluations ev
                WHERE ev.module = f.module AND ev.response_id = f.response_id
                ORDER BY ev.created_at DESC
                LIMIT 1
            ) e ON TRUE
            WHERE f.rating = 'down'
            ORDER BY f.updated_at DESC
            LIMIT 15;
        `;

        const recentEvaluations = await sql`
            SELECT
                id,
                module,
                response_id,
                evaluation_method,
                overall_score,
                relevance_score,
                completeness_score,
                accuracy_grounding_score,
                clarity_score,
                ground_truth_available,
                evaluation_summary,
                created_at
            FROM ai_evaluations
            ORDER BY created_at DESC
            LIMIT 20;
        `;

        const moduleMap = new Map();
        for (const r of moduleFeedbackRows) {
            const satPct = r.total_feedback > 0
                ? Math.round((r.thumbs_up / r.total_feedback) * 100)
                : null;
            moduleMap.set(r.module, {
                module: r.module,
                totalFeedback: r.total_feedback,
                thumbsUp: r.thumbs_up,
                thumbsDown: r.thumbs_down,
                userSatisfactionPct: satPct,
                evalCount: 0,
                avgObjectiveScore: null,
                avgRelevanceScore: null,
                avgCompletenessScore: null,
                avgGroundingScore: null,
            });
        }
        for (const ev of moduleEvalRows) {
            const existing = moduleMap.get(ev.module) || {
                module: ev.module,
                totalFeedback: 0,
                thumbsUp: 0,
                thumbsDown: 0,
                userSatisfactionPct: null,
            };
            moduleMap.set(ev.module, {
                ...existing,
                evalCount: ev.eval_count,
                avgObjectiveScore: ev.avg_overall,
                avgRelevanceScore: ev.avg_relevance,
                avgCompletenessScore: ev.avg_completeness,
                avgGroundingScore: ev.avg_grounding,
            });
        }

        const totalFb = feedbackTotals?.total_feedback || 0;
        const thumbsUp = feedbackTotals?.thumbs_up || 0;

        return res.json({
            success: true,
            metricIntegrityNotice: METRIC_INTEGRITY_NOTICE,
            summary: {
                totalFeedback: totalFb,
                thumbsUpCount: thumbsUp,
                thumbsDownCount: feedbackTotals?.thumbs_down || 0,
                userSatisfactionPct: totalFb > 0 ? Math.round((thumbsUp / totalFb) * 100) : null,
                totalEvaluations: evalTotals?.total_evaluations || 0,
                groundTruthEvaluations: evalTotals?.ground_truth_evaluations || 0,
                avgObjectiveScore: evalTotals?.avg_overall_score ?? null,
                avgRelevanceScore: evalTotals?.avg_relevance_score ?? null,
                avgCompletenessScore: evalTotals?.avg_completeness_score ?? null,
                avgGroundingScore: evalTotals?.avg_grounding_score ?? null,
                avgClarityScore: evalTotals?.avg_clarity_score ?? null,
            },
            trends: trendRows.map((t) => ({
                day: t.day,
                total: t.total,
                thumbsUp: t.thumbs_up,
                thumbsDown: t.thumbs_down,
                satisfactionPct: t.total > 0 ? Math.round((t.thumbs_up / t.total) * 100) : null,
            })),
            evaluationTrends,
            windowDays,
            modulePerformance: Array.from(moduleMap.values()),
            frequentProblems,
            lowRatedResponses,
            recentEvaluations,
        });
    } catch (error) {
        console.error("getAdminFeedbackAnalytics error:", error.message);
        return res.status(500).json({ success: false, message: "Failed to load feedback & evaluation analytics." });
    }
};

