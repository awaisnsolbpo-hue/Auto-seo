// Load environment variables FIRST before any other imports
import dotenv from 'dotenv';
import path from 'path';

// Try to load .env from multiple possible locations
// dotenv.config() loads from current working directory by default
dotenv.config();
// Also try backend/.env explicitly
if (typeof __dirname !== 'undefined') {
  dotenv.config({ path: path.join(__dirname, '../.env') });
  dotenv.config({ path: path.join(__dirname, '../../.env') });
}

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { errorMiddleware } from './middleware/error.middleware';
import { loggerMiddleware } from './middleware/logger.middleware';
import { rateLimitMiddleware } from './middleware/rate-limit.middleware';
import authRoutes from './routes/auth.routes';
import websiteRoutes from './routes/website.routes';
import seoRoutes from './routes/seo.routes';
import keywordRoutes from './routes/keyword.routes';
import automationRoutes from './routes/automation.routes';
import analyticsRoutes from './routes/analytics.routes';
import userRoutes from './routes/user.routes';
import reportsRoutes from './routes/reports.routes';
import socialRoutes from './routes/social.routes';
import contentRoutes from './routes/content.routes';
import huggingFaceRoutes from './routes/huggingface.routes';
import cmsRoutes from './routes/cms.routes';
import adminRoutes from './routes/admin.routes';
import { automationScheduler } from './services/automation-scheduler.service';
import logger from './utils/logger';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    credentials: true,
  },
});

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(loggerMiddleware);
app.use(rateLimitMiddleware);

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/websites', websiteRoutes);
app.use('/api/seo', seoRoutes);
app.use('/api/keywords', keywordRoutes);
app.use('/api/automation', automationRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/ai', huggingFaceRoutes);
app.use('/api/cms', cmsRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// WebSocket setup
io.on('connection', (socket) => {
  logger.info('Client connected via WebSocket');
  
  socket.on('disconnect', () => {
    logger.info('Client disconnected from WebSocket');
  });
});

// Error handling
app.use(errorMiddleware);

const PORT = process.env.PORT || 4000;

httpServer.listen(PORT, async () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV}`);
  
  // Initialize automation scheduler
  try {
    await automationScheduler.initialize();
    logger.info('Automation scheduler initialized');
  } catch (error) {
    logger.error('Failed to initialize automation scheduler:', error);
  }
});

export { io };
