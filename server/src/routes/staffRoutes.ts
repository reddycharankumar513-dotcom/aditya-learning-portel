import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import { requireRole } from '../middleware/roleMiddleware.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import {
  staffLogin,
  getStaffProfile,
  getStaffCollections,
} from '../controllers/staffController.js';

const router = Router();

// Public staff login (rate-limited against brute-force attacks)
router.post('/login', authLimiter, staffLogin);

// Protected staff routes (restricted strictly to staff and administrators)
router.use(requireAuth, requireRole('staff', 'admin'));
router.get('/profile', getStaffProfile);
router.get('/payments', getStaffCollections);

export default router;
