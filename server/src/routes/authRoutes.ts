import { Router } from 'express';
import { 
  register, login, getMe, updateProfile, 
  forgotPassword, resetPassword,
  firebaseSync, deleteAccount
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { authLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/firebase-sync', authLimiter, firebaseSync);
router.get('/me', requireAuth, getMe);
router.patch('/profile', requireAuth, updateProfile);
router.delete('/account', requireAuth, deleteAccount);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', authLimiter, resetPassword);

export default router;
