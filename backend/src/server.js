require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const logger = require('./utils/logger');

const authRoutes = require('./routes/auth');
const repoRoutes = require('./routes/repos');
const reviewRoutes = require('./routes/reviews');
const webhookRoutes = require('./routes/webhooks');

const app = express();
const PORT = process.env.PORT || 5000;
const isTest = process.env.NODE_ENV === 'test';

// Security middleware
app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Rate limiting
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' },
});

const reviewLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: { error: 'Review limit reached. Please wait before generating more reviews.' },
});

app.use(generalLimiter);

// Body parsing
app.use('/api/webhooks', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Logging
if (!isTest) {
  app.use(
    morgan('combined', {
      stream: { write: (message) => logger.http(message.trim()) },
      skip: (req) => req.url === '/health',
    })
  );
}

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/repos', repoRoutes);
app.use('/api/reviews', reviewLimiter, reviewRoutes);
app.use('/api/webhooks', webhookRoutes);

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV,
  });
});

app.get('/api', (req, res) => {
  res.json({
    name: 'AI Code Reviewer API',
    version: '1.0.0',
    endpoints: [
      'GET  /api/auth/github         - GitHub OAuth login',
      'GET  /api/auth/me             - Get current user',
      'GET  /api/repos               - List repositories',
      'GET  /api/repos/:o/:r/pulls   - List pull requests',
      'POST /api/reviews/:o/:r/pulls/:n/review    - Generate AI review',
      'POST /api/reviews/:o/:r/pulls/:n/summarize - Summarize PR',
      'POST /api/webhooks/github     - GitHub webhook',
    ],
  });
});

app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    logger.info(`AI Code Reviewer backend running on port ${PORT}`);
    logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
    logger.info(`Frontend URL: ${process.env.FRONTEND_URL || 'http://localhost:3000'}`);

    if (!process.env.ANTHROPIC_API_KEY) {
      logger.info('ANTHROPIC_API_KEY not set. Running in free local review mode.');
    }
    if (!process.env.GITHUB_CLIENT_ID) {
      logger.warn('GITHUB_CLIENT_ID not set. OAuth login will fail.');
    }
    if (!process.env.JWT_SECRET) {
      logger.warn('JWT_SECRET not set. Auth-protected routes will fail.');
    }
  });
}

module.exports = app;
