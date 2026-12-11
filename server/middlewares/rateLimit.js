const buckets = new Map();

// Periodically purge expired rate-limit entries to prevent unbounded memory growth
const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
        if (entry.resetAt <= now) {
            buckets.delete(key);
        }
    }
}, 60 * 1000);

if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
}

const resolveClientKey = (req, keyPrefix) => {
    let userId = null;
    try {
        if (typeof req.auth === "function") {
            userId = req.auth()?.userId || null;
        }
    } catch (_) {
        userId = null;
    }

    const ip =
        req.headers["x-forwarded-for"]?.toString().split(",")[0].trim() ||
        req.ip ||
        req.socket?.remoteAddress ||
        "unknown";

    return `${keyPrefix}:${userId || ip}`;
};

export const createRateLimiter = ({
    windowMs = 60 * 1000,
    max = 60,
    keyPrefix = "api",
    message = "Too many requests. Please slow down and try again shortly."
} = {}) => {
    return (req, res, next) => {
        const now = Date.now();
        const key = resolveClientKey(req, keyPrefix);
        let entry = buckets.get(key);

        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
            buckets.set(key, entry);
        }

        entry.count += 1;
        const remaining = Math.max(0, max - entry.count);
        const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

        res.setHeader("X-RateLimit-Limit", String(max));
        res.setHeader("X-RateLimit-Remaining", String(remaining));
        res.setHeader("X-RateLimit-Reset", String(Math.ceil(entry.resetAt / 1000)));

        if (entry.count > max) {
            res.setHeader("Retry-After", String(retryAfter));
            return res.status(429).json({
                success: false,
                rateLimited: true,
                retryAfter,
                message: `${message} (Retry in ${retryAfter}s)`
            });
        }

        next();
    };
};

export const apiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 120,
    keyPrefix: "api",
    message: "API rate limit exceeded."
});

export const aiLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    keyPrefix: "ai",
    message: "AI request rate limit exceeded."
});

export const uploadLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 20,
    keyPrefix: "upload",
    message: "File upload rate limit exceeded."
});
