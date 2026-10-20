import express from "express";
import { auth, requireFeatureAccess } from "../middlewares/auth.js";
import {
    getWorkflowRuns,
    runWorkflow,
    cancelWorkflowRun
} from "../controllers/workflowController.js";

const workflowRouter = express.Router();

workflowRouter.get('/runs', auth, getWorkflowRuns);
workflowRouter.post('/run', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 3 }), runWorkflow);
workflowRouter.post('/cancel/:id', auth, cancelWorkflowRun);

export default workflowRouter;
