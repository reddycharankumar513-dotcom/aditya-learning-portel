import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from './authMiddleware.js';

/**
 * Middleware factory enforcing that the authenticated user possesses one of the allowed roles.
 */
export const requireRole = (...allowedRoles: Array<'student' | 'admin' | 'instructor' | 'employer' | 'staff'>) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }

    const userRole = req.user.role;
    const isStaffAdminOverride = allowedRoles.includes('staff') && Boolean(req.user.adminRole);

    if (!allowedRoles.includes(userRole) && !isStaffAdminOverride) {
      res.status(403).json({
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }

    next();
  };
};

export const requireAdmin = requireRole('admin');
