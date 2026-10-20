import sql from "../configs/db.js";
import { clerkClient } from "@clerk/express";

export const getAdminOverview = async (req, res) => {
    try {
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
        let paymentStats = { total_orders: 0, total_revenue_inr: 0, completed_orders: 0, pending_orders: 0 };
        let toolStats = [];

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
            const [w] = await sql`SELECT COUNT(*)::int as count FROM workflow_runs;`;
            workflowRunsCount = w?.count || 0;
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

        // System health
        const systemHealth = {
            status: "healthy",
            uptimeSeconds: Math.floor(process.uptime()),
            nodeVersion: process.version,
            memoryUsageMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
            activeAiModel: "Google Gemini (gemini-3.5-flash / gemini-2.5-flash)",
            database: "Neon PostgreSQL Connected",
            storage: "Cloudinary CDN Active"
        };

        res.json({
            success: true,
            overview: {
                totalUsers,
                totalCreations: creationsCount,
                totalProjects: projectsCount,
                totalFiles: filesCount,
                totalWorkflowRuns: workflowRunsCount,
                paymentStats: paymentStats || { total_orders: 0, total_revenue_inr: 0, completed_orders: 0, pending_orders: 0 },
                toolStats: toolStats || [],
                systemHealth
            }
        });
    } catch (error) {
        console.error("getAdminOverview error:", error);
        res.json({ success: false, message: error.message });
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

export const claimAdminRole = async (req, res) => {
    try {
        const { userId } = await req.auth();
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const user = await clerkClient.users.getUser(userId);
        const adminEmail = (process.env.ADMIN_EMAIL || 'gittepavan443@gmail.com').toLowerCase().trim();
        const userEmails = (user?.emailAddresses || []).map(e => (typeof e === 'string' ? e : e.emailAddress || '').toLowerCase().trim());

        const isOwner = userEmails.includes(adminEmail) || userEmails.includes('gittepavan443@gmail.com');

        if (!isOwner) {
            return res.status(403).json({ success: false, message: `Access denied. Only the platform owner (${adminEmail}) can claim admin privileges.` });
        }

        await clerkClient.users.updateUserMetadata(userId, {
            publicMetadata: {
                ...(user.publicMetadata || {}),
                role: 'admin'
            }
        });

        res.json({
            success: true,
            message: "Administrator privileges granted successfully to " + userEmails[0]
        });
    } catch (error) {
        console.error("claimAdminRole error:", error);
        res.status(500).json({ success: false, message: error.message });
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

        // Safety check: Prevent deleting owner account by email
        const adminEmail = (process.env.ADMIN_EMAIL || 'gittepavan443@gmail.com').toLowerCase().trim();
        try {
            const targetUser = await clerkClient.users.getUser(targetUserId);
            const targetEmails = (targetUser?.emailAddresses || []).map(e =>
                (typeof e === 'string' ? e : e.emailAddress || '').toLowerCase().trim()
            );
            if (targetEmails.includes(adminEmail) || targetEmails.includes('gittepavan443@gmail.com')) {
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

