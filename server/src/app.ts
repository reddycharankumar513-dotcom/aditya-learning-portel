import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ENV } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';
import { getDbStatus } from './config/db.js';

// Route Handlers
import authRoutes from './routes/authRoutes.js';
import courseRoutes from './routes/courseRoutes.js';
import enrollmentRoutes from './routes/enrollmentRoutes.js';
import learningRoutes from './routes/learningRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import internshipRoutes from './routes/internshipRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

// LEARNOVA Career Intelligence Routers
import studentRoutes from './routes/studentRoutes.js';
import assessmentRoutes from './routes/assessmentRoutes.js';
import interviewRoutes from './routes/interviewRoutes.js';
import resumeRoutes from './routes/resumeRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import learningPlusRoutes from './routes/learningPlusRoutes.js';
import careerHubRoutes from './routes/careerHubRoutes.js';
import employerRoutes from './routes/employerRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import staffRoutes from './routes/staffRoutes.js';
import { handleWebhook } from './controllers/paymentController.js';

export const createApp = (): Express => {
  const app = express();

  // Trust reverse proxy headers (Cloud Run / load balancers) for accurate rate-limiting IPs
  app.set('trust proxy', 1);

  // Security Headers
  app.use(helmet());

  // CORS Configuration
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
        if (!origin) return callback(null, true);
        const allowed = Array.from(new Set([...ENV.ALLOWED_ORIGINS, ENV.CLIENT_URL]));
        const isFreeDomain = 
          origin.endsWith('.vercel.app') ||
          origin.endsWith('.web.app') ||
          origin.endsWith('.firebaseapp.com') ||
          origin.endsWith('.onrender.com') ||
          origin.endsWith('.duckdns.org') ||
          origin.endsWith('.up.railway.app') ||
          origin.endsWith('.pages.dev') ||
          origin.endsWith('.github.io') ||
          origin.endsWith('.learnova.in');

        if (allowed.includes(origin) || isFreeDomain) {
          return callback(null, true);
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Body Parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Global Rate Limiter
  app.use('/api', apiLimiter);

  // Health Check Endpoints (Supports both root /health for Cloud Run and /api/health)
  const healthHandler = (req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      platform: 'LEARNOVA',
      tagline: 'Learn. Build. Prove. Get Hired.',
      timestamp: new Date().toISOString(),
      database: getDbStatus(),
      cloudProviders: {
        database: 'Firebase Cloud Firestore & MongoDB Dual Adapter',
        storage: 'Firebase Cloud Storage',
        auth: 'Firebase Authentication & JWT',
        hosting: 'Google Cloud Run',
      },
      aiEngine: {
        configured: true,
        providers: ['Groq Cloud', 'OpenAI', 'Anthropic Claude', 'Learnova Rule Engine'],
        primary: 'Groq & Claude Multi-Provider AIRouter',
      },
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/health', healthHandler);

  // REST API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/courses', courseRoutes);
  app.use('/api/enrollments', enrollmentRoutes);
  app.use('/api/learning', learningRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/internships', internshipRoutes);
  app.use('/api/contact', contactRoutes);
  app.use('/api/admin', adminRoutes);

  // LEARNOVA Career Intelligence Endpoints
  app.use('/api/student', studentRoutes);
  app.use('/api/assessments', assessmentRoutes);
  app.use('/api/ai/interviews', interviewRoutes);
  app.use('/api/ai/resumes', resumeRoutes);
  app.use('/api/resumes', resumeRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/staff', staffRoutes);
  app.post('/api/webhooks/razorpay', handleWebhook);
  app.use('/api/learning-plus', learningPlusRoutes);
  app.use('/api/career-hub', careerHubRoutes);
  app.use('/api/employers', employerRoutes);
  app.use('/api/upload', uploadRoutes);

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
};
