import express from "express";
import { adminAuth } from "../middlewares/auth.js";
import {
    getAdminOverview,
    getAdminUsers,
    getAdminAuditLogs,
    claimAdminRole,
    deleteAdminUser
} from "../controllers/adminController.js";

const adminRouter = express.Router();

adminRouter.get('/overview', adminAuth, getAdminOverview);
adminRouter.get('/users', adminAuth, getAdminUsers);
adminRouter.delete('/users/:id', adminAuth, deleteAdminUser);
adminRouter.get('/audit-logs', adminAuth, getAdminAuditLogs);
adminRouter.post('/claim-role', claimAdminRole);

export default adminRouter;
