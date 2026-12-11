import express from "express";
import { auth } from "../middlewares/auth.js";
import {
  deleteMyFeedback,
  evaluateResponseEndpoint,
  getMyEvaluations,
  getMyFeedback,
  submitAiFeedback,
} from "../controllers/feedbackController.js";

const feedbackRouter = express.Router();

feedbackRouter.post("/", auth, submitAiFeedback);
feedbackRouter.get("/my", auth, getMyFeedback);
feedbackRouter.delete("/:id", auth, deleteMyFeedback);

feedbackRouter.post("/evaluate", auth, evaluateResponseEndpoint);
feedbackRouter.get("/evaluations/my", auth, getMyEvaluations);

export default feedbackRouter;
