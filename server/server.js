import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { clerkMiddleware, requireAuth } from '@clerk/express'
import aiRouter from './routes/aiRoutes.js';
import connectCloudinary from './configs/cloudinary.js';
import userRouter from './routes/userRoutes.js';
import workspaceRouter from './routes/workspaceRoutes.js';
import docRouter from './routes/docRoutes.js';
import careerRouter from './routes/careerRoutes.js';
import workflowRouter from './routes/workflowRoutes.js';
import historyRouter from './routes/historyRoutes.js';
import adminRouter from './routes/adminRoutes.js';
import paymentRouter from './routes/paymentRoutes.js';
import { getPlans } from './controllers/paymentController.js';

const app = express()

await connectCloudinary()

app.use(cors())
app.use(express.json())
app.use(clerkMiddleware())

app.get('/', (req, res)=>res.send('Server is Live!'))
app.get('/api/payment/plans', getPlans)

app.use(requireAuth())

app.use('/api/ai', aiRouter)
app.use('/api/user', userRouter)
app.use('/api/workspace', workspaceRouter)
app.use('/api/documents', docRouter)
app.use('/api/career', careerRouter)
app.use('/api/workflows', workflowRouter)
app.use('/api/history', historyRouter)
app.use('/api/admin', adminRouter)
app.use('/api/payment', paymentRouter)

const PORT = process.env.PORT || 3000;

app.listen(PORT, ()=>{
    console.log('Server is running on port', PORT);
})