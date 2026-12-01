import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import { User, IUser } from '../models/User.js';
import { FirebaseAuthService } from '../services/firebaseAuthService.js';
import { FirestoreService } from '../services/firestoreService.js';

export interface AuthenticatedRequest extends Request {
  user?: any;
  firebaseUser?: any;
}

export const requireAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'Authentication required. No authorization token provided.' });
    return;
  }

  const token = authHeader.split(' ')[1];

  // 1. First attempt Firebase ID token verification
  try {
    const firebaseDecoded = await FirebaseAuthService.verifyIdToken(token);
    if (firebaseDecoded && firebaseDecoded.uid) {
      req.firebaseUser = firebaseDecoded;

      // Find user in Firestore or Mongo
      let user: any = null;
      if (ENV.USE_FIRESTORE) {
        user = await FirestoreService.getUserByFirebaseUid(firebaseDecoded.uid);
        if (!user && firebaseDecoded.email) {
          user = await FirestoreService.getUserByEmail(firebaseDecoded.email);
        }
      }

      if (!user) {
        user = await User.findOne({
          $or: [
            { firebaseUid: firebaseDecoded.uid },
            ...(firebaseDecoded.email ? [{ email: firebaseDecoded.email.toLowerCase() }] : []),
          ],
        });
      }

      // If user does not exist in db, provision basic profile from Firebase record
      if (!user) {
        const newUserPayload = {
          name: firebaseDecoded.name || (firebaseDecoded.email ? firebaseDecoded.email.split('@')[0] : 'Learnova User'),
          email: firebaseDecoded.email?.toLowerCase() || `${firebaseDecoded.uid}@firebase.user`,
          firebaseUid: firebaseDecoded.uid,
          role: firebaseDecoded.role || 'student',
          adminRole: firebaseDecoded.adminRole,
          credits: 100,
          plan: 'FREE',
          careerReadinessScore: 0,
          learningInterests: [],
          skills: [],
          preferredRoles: [],
          careerInterests: [],
        };

        if (ENV.USE_FIRESTORE) {
          user = await FirestoreService.createUser(newUserPayload);
        } else {
          user = await User.create({
            ...newUserPayload,
            password: 'firebase_authenticated_user_no_direct_login',
          });
        }
      }

      if (user.isSuspended) {
        res.status(403).json({
          message: user.suspensionReason
            ? `Account suspended: ${user.suspensionReason}`
            : 'Your account has been suspended. Please contact support.',
        });
        return;
      }

      req.user = user;
      return next();
    }
  } catch (firebaseErr) {
    // If Firebase verification throws an error, continue to JWT fallback
  }

  // 2. Fallback to standard JWT verification
  try {
    const decoded: any = jwt.verify(token, ENV.JWT_SECRET);
    let user: any = null;

    if (ENV.USE_FIRESTORE) {
      user = await FirestoreService.getUserById(decoded.id);
    }
    if (!user) {
      user = await User.findById(decoded.id);
    }

    if (!user) {
      res.status(401).json({ message: 'User belonging to this token no longer exists.' });
      return;
    }

    if (user.isSuspended) {
      res.status(403).json({
        message: user.suspensionReason
          ? `Account suspended: ${user.suspensionReason}`
          : 'Your account has been suspended. Please contact support.',
      });
      return;
    }

    req.user = user;
    next();
  } catch (err: any) {
    res.status(401).json({ message: 'Invalid or expired session token. Please log in again.' });
    return;
  }
};

// Optional auth helper: attaches user if token is valid, but does not block if guest
export const optionalAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split(' ')[1];

  // Try Firebase first
  try {
    const firebaseDecoded = await FirebaseAuthService.verifyIdToken(token);
    if (firebaseDecoded?.uid) {
      req.firebaseUser = firebaseDecoded;
      let user: any = null;
      if (ENV.USE_FIRESTORE) {
        user = await FirestoreService.getUserByFirebaseUid(firebaseDecoded.uid);
      }
      if (!user) {
        user = await User.findOne({ firebaseUid: firebaseDecoded.uid });
      }
      if (user) {
        req.user = user;
        return next();
      }
    }
  } catch {}

  // Fallback to JWT
  try {
    const decoded: any = jwt.verify(token, ENV.JWT_SECRET);
    let user: any = null;
    if (ENV.USE_FIRESTORE) {
      user = await FirestoreService.getUserById(decoded.id);
    }
    if (!user) {
      user = await User.findById(decoded.id);
    }
    if (user) req.user = user;
  } catch {}

  next();
};
