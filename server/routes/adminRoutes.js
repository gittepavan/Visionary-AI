import express from "express";
import { adminAuth } from "../middlewares/auth.js";
import {
    getAdminOverview,
    getAdminUsers,
    getAdminAuditLogs,
    getAdminStatus,
    claimAdminRole,
    updateUserPlanByAdmin,
    deleteAdminUser,
    getAdminFeedbackAnalytics
} from "../controllers/adminController.js";

const adminRouter = express.Router();

adminRouter.get('/status', getAdminStatus);
adminRouter.get('/overview', adminAuth, getAdminOverview);
adminRouter.get('/users', adminAuth, getAdminUsers);
adminRouter.put('/users/:id/plan', adminAuth, updateUserPlanByAdmin);
adminRouter.delete('/users/:id', adminAuth, deleteAdminUser);
adminRouter.get('/audit-logs', adminAuth, getAdminAuditLogs);
adminRouter.get('/feedback-analytics', adminAuth, getAdminFeedbackAnalytics);
adminRouter.post('/claim-role', claimAdminRole);

export default adminRouter;
