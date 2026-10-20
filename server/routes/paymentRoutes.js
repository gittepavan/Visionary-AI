import express from "express";
import { auth } from "../middlewares/auth.js";
import {
  getPlans,
  getUserBalance,
  createOrder,
  verifyPayment,
  getPaymentHistory,
  getInvoice
} from "../controllers/paymentController.js";

const paymentRouter = express.Router();

paymentRouter.get("/plans", getPlans);
paymentRouter.get("/balance", auth, getUserBalance);
paymentRouter.post("/create-order", auth, createOrder);
paymentRouter.post("/verify-payment", auth, verifyPayment);
paymentRouter.get("/history", auth, getPaymentHistory);
paymentRouter.get("/invoice/:orderId", auth, getInvoice);

export default paymentRouter;
