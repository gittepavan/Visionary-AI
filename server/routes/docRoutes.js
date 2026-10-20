import express from "express";
import { auth } from "../middlewares/auth.js";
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

docRouter.post('/chat', auth, chatWithDocument);
docRouter.get('/conversations/:fileId', auth, getDocumentConversation);
docRouter.delete('/conversations/:fileId', auth, clearDocumentConversation);
docRouter.post('/summarize', auth, summarizeDocument);
docRouter.post('/compare', auth, compareDocuments);
docRouter.post('/extract-insights', auth, extractInsights);
docRouter.post('/load-sample', auth, loadSampleDocument);

export default docRouter;

