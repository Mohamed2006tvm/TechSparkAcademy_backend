const env = require('./config/env');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const hpp = require('hpp');
const passport = require('./config/passport');
const prisma = require('./lib/prisma');
const logger = require('./config/logger');
const { errorConverter, errorHandler } = require('./middleware/errorMiddleware');
const ApiError = require('./middleware/ApiError');
const { ensureDefaultAdmin } = require('./lib/init');

const authRoutes = require('./routes/auth');
const resumeRoutes = require('./routes/resume');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = env.PORT;

// Behind Render / reverse proxies
app.set('trust proxy', 1);

// Local Vite Origins
const LOCAL_DEV_ORIGINS = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173'
];

function buildAllowedOrigins() {
    const fromEnv = (env.ALLOWED_ORIGINS || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    
    // Always include local dev origins
    return [...new Set([...LOCAL_DEV_ORIGINS, ...fromEnv])];
}

const allowedOrigins = buildAllowedOrigins();

const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl)
        if (!origin) return callback(null, true);

        if (allowedOrigins.indexOf(origin) !== -1 || (env.NODE_ENV === 'development' && !origin)) {
            callback(null, true);
        } else {
            logger.warn(`🚫 CORS blocked for origin: ${origin}`);
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    optionsSuccessStatus: 200,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
};

// Middleware
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());

if (env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
} else {
    app.use(morgan('combined', { stream: { write: (message) => logger.info(message.trim()) } }));
}

app.use(cors(corsOptions));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());
app.use(hpp()); // Prevent HTTP Parameter Pollution

app.use(passport.initialize());

const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many requests from this IP, please try again after 15 minutes'
});
app.use('/api/', limiter);

// Stricter rate limit for auth routes
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: 'Too many login attempts, please try again after 15 minutes'
});
app.use('/api/auth', authLimiter);

app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/resume', resumeRoutes);
app.use('/api/admin', adminRoutes);

app.get('/', (req, res) => {
    res.send('TechSpark Backend API is running...');
});

app.get('/api/health', async (req, res) => {
    try {
        await prisma.$queryRaw`SELECT 1`;
        res.status(200).json({ ok: true, database: 'connected' });
    } catch (err) {
        logger.error('Health check failed:', err);
        res.status(503).json({ ok: false, database: 'disconnected', error: err.message });
    }
});

// 404 handler
app.use((req, res, next) => {
    next(new ApiError(404, 'Not found'));
});

// Centralized Error Handling
app.use(errorConverter);
app.use(errorHandler);

async function start() {
    try {
        await prisma.$connect();
        logger.info('✅ Connected to PostgreSQL via Prisma');

        await ensureDefaultAdmin();

        // In Serverless environments like Vercel, we don't call app.listen()
        // The platform handles the invocation. We only listen in development.
        if (env.NODE_ENV === 'development') {
            app.listen(PORT, () => {
                logger.info(`🚀 Local development server running on port ${PORT}`);
            });
        }
    } catch (err) {
        logger.error('❌ Database connection failed:', err);
        // Don't exit the process in serverless mode as it might break the function cleanup
        if (env.NODE_ENV === 'development') process.exit(1);
    }
}

start();

module.exports = app;

