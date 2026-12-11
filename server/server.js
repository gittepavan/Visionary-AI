import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import axios from 'axios';
import { clerkMiddleware } from '@clerk/express';
import sql from './configs/db.js';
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
import feedbackRouter from './routes/feedbackRoutes.js';
import { getPlans } from './controllers/paymentController.js';
import { apiLimiter, aiLimiter } from './middlewares/rateLimit.js';

const app = express();

await connectCloudinary();

// Security response headers
app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
});

// CORS allowlist configuration
const configuredOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

const devLocalOrigins = [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5173',
    'http://localhost:3000'
];

const allowedOrigins = new Set(
    process.env.NODE_ENV === 'production' && configuredOrigins.length > 0
        ? configuredOrigins
        : [...configuredOrigins, ...devLocalOrigins]
);

app.use(
    cors({
        origin: (origin, callback) => {
            // Allow non-browser / same-origin / server-to-server requests without Origin header
            if (!origin) return callback(null, true);
            if (allowedOrigins.has(origin)) return callback(null, true);
            const corsError = new Error(`Origin ${origin} is not allowed by CORS policy.`);
            corsError.statusCode = 403;
            return callback(corsError);
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization']
    })
);

// Request body size limits
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(clerkMiddleware());

// Public endpoints
app.get('/', (_req, res) => res.send('Server is Live!'));
app.get('/api/health', apiLimiter, async (_req, res) => {
    let dbHealthy = false;
    let mlStatus = 'unavailable';

    try {
        await sql`SELECT 1 AS ok`;
        dbHealthy = true;
    } catch {
        dbHealthy = false;
    }

    const mlBaseUrl = (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
    const isLocalMl = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(mlBaseUrl);
    try {
        const mlRes = await axios.get(`${mlBaseUrl}/health`, {
            timeout: 1500,
            ...(isLocalMl ? { proxy: false } : {}),
        });
        if (mlRes.status === 200 && ['ok', 'healthy'].includes(mlRes.data?.status)) {
            mlStatus = 'healthy';
        }
    } catch {
        mlStatus = 'unreachable';
    }

    const configReady = {
        databaseUrlConfigured: Boolean(process.env.DATABASE_URL),
        geminiApiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
        clerkConfigured: Boolean(process.env.CLERK_SECRET_KEY && process.env.CLERK_PUBLISHABLE_KEY),
        cloudinaryConfigured: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY),
        mlServiceUrlConfigured: Boolean(process.env.ML_SERVICE_URL || mlBaseUrl),
    };

    const status = dbHealthy ? 'ok' : 'degraded';
    return res.status(dbHealthy ? 200 : 503).json({
        success: dbHealthy,
        status,
        uptimeSeconds: Math.floor(process.uptime()),
        services: {
            database: dbHealthy ? 'connected' : 'error',
            mlService: mlStatus,
        },
        configuration: configReady,
        timestamp: new Date().toISOString(),
    });
});
app.get('/api/payment/plans', apiLimiter, getPlans);

// Authenticated API routes with rate limiting & JSON 401 guard
app.use('/api', apiLimiter);
app.use('/api', async (req, res, next) => {
    try {
        const authObj = typeof req.auth === 'function' ? await req.auth() : null;
        if (!authObj?.userId) {
            return res.status(401).json({ success: false, message: 'Authentication required' });
        }
        return next();
    } catch {
        return res.status(401).json({ success: false, message: 'Authentication required' });
    }
});

app.use('/api/ai', aiLimiter, aiRouter);
app.use('/api/user', userRouter);
app.use('/api/workspace', workspaceRouter);
app.use('/api/documents', aiLimiter, docRouter);
app.use('/api/career', aiLimiter, careerRouter);
app.use('/api/workflows', aiLimiter, workflowRouter);
app.use('/api/history', historyRouter);
app.use('/api/admin', adminRouter);
app.use('/api/payment', paymentRouter);
app.use('/api/feedback', feedbackRouter);

// Centralized error handler (Multer, JSON payload size/syntax, CORS, unexpected errors)
app.use((err, _req, res, _next) => {
    if (!err) return res.status(500).json({ success: false, message: 'Internal Server Error' });

    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
            success: false,
            message: 'Uploaded file exceeds the maximum allowed size limit.'
        });
    }

    if (err.code === 'INVALID_FILE_TYPE' || err.name === 'MulterError') {
        return res.status(400).json({
            success: false,
            message: err.message || 'Invalid file upload request.'
        });
    }

    if (err.type === 'entity.too.large') {
        return res.status(413).json({
            success: false,
            message: 'Request payload exceeds the 2MB limit.'
        });
    }

    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({
            success: false,
            message: 'Malformed JSON request payload.'
        });
    }

    const status = err.statusCode || err.status || 500;
    console.error('Server error:', err.message);
    return res.status(status).json({
        success: false,
        message: status < 500 ? err.message : 'An unexpected server error occurred.'
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log('Server is running on port', PORT);
});
