import express from "express";
import { auth, requireFeatureAccess } from "../middlewares/auth.js";
import { uploadLimiter } from "../middlewares/rateLimit.js";
import {
  generateArticle,
  generateImage,
  enhancePrompt,
  removeImageBackground,
  summarizeText,
  removeImageObject,
  resumeReview,
  generateQuickCode
} from "../controllers/aiController.js";
import { getResumeAnalyses } from "../controllers/careerController.js";
import {
  analyzeDeveloperCode,
  getCodeAnalysisHistory,
  deleteCodeAnalysis,
} from "../controllers/devAssistantController.js";
import { uploadImage, uploadResume } from "../configs/multer.js";

const aiRouter = express.Router();

aiRouter.post('/generate-article', auth, requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 }), generateArticle);
aiRouter.post('/summarize-article', auth, requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 }), summarizeText);
aiRouter.post('/generate-quick-code', auth, requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 }), generateQuickCode);
aiRouter.post('/code-analyze', auth, requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 }), analyzeDeveloperCode);
aiRouter.get('/code-analyses', auth, getCodeAnalysisHistory);
aiRouter.delete('/code-analyses/:id', auth, deleteCodeAnalysis);

aiRouter.post('/generate-image', auth, requireFeatureAccess({ requiredPlan: 'free', creditCost: 2 }), generateImage);
aiRouter.post('/enhance-prompt', auth, requireFeatureAccess({ requiredPlan: 'free', creditCost: 1 }), enhancePrompt);

aiRouter.post(
  '/remove-image-background',
  auth,
  requireFeatureAccess({ requiredPlan: 'free', creditCost: 2 }),
  uploadLimiter,
  uploadImage.single('image'),
  removeImageBackground
);

aiRouter.post(
  '/remove-image-object',
  auth,
  requireFeatureAccess({ requiredPlan: 'free', creditCost: 2 }),
  uploadLimiter,
  uploadImage.single('image'),
  removeImageObject
);

aiRouter.post(
  '/resume-review',
  auth,
  requireFeatureAccess({ requiredPlan: 'free', creditCost: 2 }),
  uploadLimiter,
  uploadResume.single('resume'),
  resumeReview
);

aiRouter.get('/resume-reviews', auth, getResumeAnalyses);

export default aiRouter;