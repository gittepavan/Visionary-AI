import express from "express";
import { auth } from "../middlewares/auth.js";
import { getUnifiedHistory, getUsageStats } from "../controllers/historyController.js";

const historyRouter = express.Router();

historyRouter.get('/events', auth, getUnifiedHistory);
historyRouter.get('/stats', auth, getUsageStats);

export default historyRouter;
