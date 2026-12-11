import express from "express";
import { auth, requireFeatureAccess } from "../middlewares/auth.js";
import { uploadLimiter } from "../middlewares/rateLimit.js";
import { uploadResume } from "../configs/multer.js";
import {
    predictCareerRole,
    getCareerPredictions,
    getCareerModelMetricsEndpoint,
    analyzeResumeDetailed,
    getResumeAnalyses,
    matchJobDescription,
    generateLearningRoadmap,
    generateInterviewQuestions,
    evaluateInterviewAnswer,
    getIdealAnswer,
    getApplications,
    createApplication,
    updateApplication,
    deleteApplication
} from "../controllers/careerController.js";

const careerRouter = express.Router();

careerRouter.post('/predict-role', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 2 }), uploadLimiter, uploadResume.single('resume'), predictCareerRole);
careerRouter.get('/predictions', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 0 }), getCareerPredictions);
careerRouter.get('/model-metrics', auth, getCareerModelMetricsEndpoint);
careerRouter.post('/analyze-resume', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 2 }), uploadLimiter, uploadResume.single('resume'), analyzeResumeDetailed);
careerRouter.get('/reviews', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 0 }), getResumeAnalyses);
careerRouter.post('/match-job', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 2 }), uploadLimiter, uploadResume.single('resume'), matchJobDescription);
careerRouter.post('/roadmap', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 2 }), generateLearningRoadmap);
careerRouter.post('/interview-questions', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 2 }), generateInterviewQuestions);
careerRouter.post('/evaluate-answer', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 2 }), evaluateInterviewAnswer);
careerRouter.post('/model-answer', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 1 }), getIdealAnswer);

// Job applications tracker (Pro tier)
careerRouter.get('/applications', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 0 }), getApplications);
careerRouter.post('/applications', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 0 }), createApplication);
careerRouter.put('/applications/:id', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 0 }), updateApplication);
careerRouter.delete('/applications/:id', auth, requireFeatureAccess({ requiredPlan: 'premium', creditCost: 0 }), deleteApplication);

export default careerRouter;
