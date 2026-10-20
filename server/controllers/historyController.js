import sql from "../configs/db.js";
import { clerkClient } from "@clerk/express";

export const getUnifiedHistory = async (req, res) => {
    try {
        const { userId } = req.auth();
        const { module, status, limit = 50, search } = req.query;

        // Fetch creations
        let creationsQuery = sql`
            SELECT id, type as module, title, prompt, content, is_favorite, created_at, 'completed' as status
            FROM creations
            WHERE user_id = ${userId}
            ORDER BY created_at DESC
            LIMIT ${parseInt(limit)};
        `;

        const creations = await creationsQuery;

        // Fetch workflow runs
        const workflows = await sql`
            SELECT id, 'workflow' as module, title, template_id as prompt, 
                   COALESCE(error_message, 'Execution finished') as content, 
                   false as is_favorite, created_at, status
            FROM workflow_runs
            WHERE user_id = ${userId}
            ORDER BY created_at DESC
            LIMIT ${parseInt(limit)};
        `;

        // Fetch files
        const files = await sql`
            SELECT id, 'document' as module, name as title, file_type as prompt, file_url as content,
                   false as is_favorite, created_at, 'completed' as status
            FROM files
            WHERE user_id = ${userId}
            ORDER BY created_at DESC
            LIMIT ${parseInt(limit)};
        `;

        // Combine and sort
        let combined = [...creations, ...workflows, ...files];
        if (module && module !== 'all') {
            combined = combined.filter(item => item.module === module);
        }
        if (status && status !== 'all') {
            combined = combined.filter(item => item.status === status);
        }
        if (search && search.trim()) {
            const q = search.toLowerCase();
            combined = combined.filter(item => 
                (item.title && item.title.toLowerCase().includes(q)) ||
                (item.prompt && item.prompt.toLowerCase().includes(q))
            );
        }

        combined.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

        res.json({ success: true, history: combined.slice(0, parseInt(limit)) });
    } catch (error) {
        console.error("getUnifiedHistory error:", error);
        res.json({ success: false, message: error.message });
    }
};

export const getUsageStats = async (req, res) => {
    try {
        const { userId } = req.auth();
        const plan = req.plan || 'free';
        const free_usage = req.free_usage || 0;

        // Count totals
        const [creationsCount] = await sql`SELECT COUNT(*)::int as count FROM creations WHERE user_id = ${userId}`;
        const [projectsCount] = await sql`SELECT COUNT(*)::int as count FROM projects WHERE user_id = ${userId}`;
        const [filesCount] = await sql`SELECT COUNT(*)::int as count FROM files WHERE user_id = ${userId}`;
        const [workflowsCount] = await sql`SELECT COUNT(*)::int as count FROM workflow_runs WHERE user_id = ${userId}`;

        // Creations breakdown by type
        const typeBreakdown = await sql`
            SELECT type, COUNT(*)::int as count
            FROM creations
            WHERE user_id = ${userId}
            GROUP BY type;
        `;

        // Recent activity (last 7 days counts)
        const recentActivity = await sql`
            SELECT DATE_TRUNC('day', created_at) as day, COUNT(*)::int as count
            FROM creations
            WHERE user_id = ${userId} AND created_at >= NOW() - INTERVAL '7 days'
            GROUP BY day
            ORDER BY day ASC;
        `;

        // User credits from ledger
        const [creditRow] = await sql`
            SELECT * FROM user_credits WHERE user_id = ${userId};
        `;
        const credits = creditRow ? creditRow.credits_balance : (plan === 'premium' ? 500 : Math.max(0, 10 - free_usage));

        res.json({
            success: true,
            stats: {
                totalCreations: creationsCount?.count || 0,
                totalProjects: projectsCount?.count || 0,
                totalFiles: filesCount?.count || 0,
                totalWorkflows: workflowsCount?.count || 0,
                plan: plan,
                freeUsage: free_usage,
                maxFreeLimit: 10,
                creditsBalance: credits,
                remainingCredits: credits,
                typeBreakdown,
                recentActivity
            }
        });
    } catch (error) {
        console.error("getUsageStats error:", error);
        res.json({ success: false, message: error.message });
    }
};
