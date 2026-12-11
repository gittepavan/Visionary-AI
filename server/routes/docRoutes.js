import express from "express";
import { auth, requireFeatureAccess } from "../middlewares/auth.js";
import {
    chatWithDocument,
    getDocumentConversation,
    clearDocumentConversation,
    summarizeDocument,
    compareDocuments,
    extractInsights,
    loadSampleDocument
} from "../controllers/docController.js";

const docRouter = express.Router();

docRouter.post('/chat', auth, requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 }), chatWithDocument);
docRouter.get('/conversations/:fileId', auth, getDocumentConversation);
docRouter.delete('/conversations/:fileId', auth, clearDocumentConversation);
docRouter.post('/summarize', auth, requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 }), summarizeDocument);
docRouter.post('/compare', auth, requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 }), compareDocuments);
docRouter.post('/extract-insights', auth, requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 }), extractInsights);
docRouter.post('/load-sample', auth, loadSampleDocument);

export default docRouter;

