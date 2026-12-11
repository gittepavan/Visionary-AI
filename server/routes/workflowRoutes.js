import express from "express";
import { auth, requireFeatureAccess } from "../middlewares/auth.js";
import {
  getWorkflowRuns,
  getWorkflowRunById,
  runWorkflow,
  retryWorkflowRun,
  cancelWorkflowRun,
  deleteWorkflowRun,
} from "../controllers/workflowController.js";

const workflowRouter = express.Router();

workflowRouter.get('/runs', auth, getWorkflowRuns);
workflowRouter.get('/runs/:id', auth, getWorkflowRunById);
workflowRouter.post('/run', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 3 }), runWorkflow);
workflowRouter.post('/retry/:id', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 3 }), retryWorkflowRun);
workflowRouter.post('/cancel/:id', auth, cancelWorkflowRun);
workflowRouter.delete('/runs/:id', auth, deleteWorkflowRun);

export default workflowRouter;
