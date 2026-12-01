import { Request, Response } from 'express';
import crypto from 'crypto';
import { User, IUser } from '../models/User.js';
import { ENV } from '../config/env.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { signUserToken, sanitizeUser } from '../utils/requestHelpers.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

const signToken = (user: IUser): string => signUserToken(user);

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password, country, educationStatus, learningInterests } = req.body;
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.toLowerCase().trim() : '';

    if (!cleanName || !cleanEmail || typeof password !== 'string') {
      res.status(400).json({ message: 'Name, email, and password are required fields.' });
      return;
    }

    if (!EMAIL_REGEX.test(cleanEmail)) {
      res.status(400).json({ message: 'Please provide a valid email address.' });
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.` });
      return;
    }

    const existingUser = await User.findOne({ email: cleanEmail });
    if (existingUser) {
      res.status(409).json({ message: 'An account with this email address already exists.' });
      return;
    }

    const newUser = await User.create({
      name: cleanName,
      email: cleanEmail,
      password,
      country: country || 'India',
      educationStatus: educationStatus || 'College Student',
      learningInterests: Array.isArray(learningInterests) && learningInterests.length > 0
        ? learningInterests
        : ['Artificial Intelligence & ML'],
      role: 'student', // Never allow self-assignment of admin role
    });

    const token = signToken(newUser);

    res.status(201).json({
      message: 'Account created successfully.',
      token,
      user: sanitizeUser(newUser),
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Server error during registration.' });
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    const cleanEmail = typeof email === 'string' ? email.toLowerCase().trim() : '';

    if (!cleanEmail || typeof password !== 'string' || !password) {
      res.status(400).json({ message: 'Please provide both email and password.' });
      return;
    }

    const user = await User.findOne({ email: cleanEmail }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      res.status(401).json({ message: 'Invalid email or password.' });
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

    user.lastLoginAt = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user);

    res.json({
      message: 'Logged in successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Server error during login.' });
  }
};

export const getMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ message: 'Not authenticated.' });
    return;
  }
  res.json({ user: sanitizeUser(req.user) });
};

export const updateProfile = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ message: 'Not authenticated.' });
    return;
  }

  try {
    const { name, country, educationStatus, learningInterests, goals } = req.body;

    if (name) req.user.name = name;
    if (country) req.user.country = country;
    if (educationStatus) req.user.educationStatus = educationStatus;
    if (goals !== undefined) req.user.goals = goals;
    if (Array.isArray(learningInterests)) req.user.learningInterests = learningInterests;

    await req.user.save();

    res.json({
      message: 'Profile updated successfully.',
      user: req.user,
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Failed to update profile.' });
  }
};

export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email } = req.body;
    if (!email) {
      res.status(400).json({ message: 'Please provide your email address.' });
      return;
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      // Return generic message for security to avoid account enumeration
      res.json({
        message: 'If an account exists with this email, reset instructions and token have been issued.',
      });
      return;
    }

    // Generate secure random reset token
    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpire = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await user.save({ validateBeforeSave: false });

    const isNonProd = ENV.NODE_ENV === 'development' || ENV.NODE_ENV === 'test';
    res.json({
      message: 'If an account exists with this email, password reset instructions have been issued.',
      ...(isNonProd ? { resetToken } : {}),
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Error processing reset request.' });
  }
};

export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { token, newPassword } = req.body;

    if (!token || typeof newPassword !== 'string' || !newPassword) {
      res.status(400).json({ message: 'Reset token and new password are required.' });
      return;
    }

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.` });
      return;
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: new Date() },
    });

    if (!user) {
      res.status(400).json({ message: 'Invalid or expired password reset token.' });
      return;
    }

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.json({ message: 'Password reset successful. You may now log in with your new credentials.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Error resetting password.' });
  }
};

export const firebaseSync = async (req: Request, res: Response): Promise<void> => {
  try {
    const { idToken } = req.body;
    if (!idToken) {
      res.status(400).json({ message: 'Firebase ID token is required.' });
      return;
    }

    const { FirebaseAuthService } = await import('../services/firebaseAuthService.js');
    const { FirestoreService } = await import('../services/firestoreService.js');
    const decoded = await FirebaseAuthService.verifyIdToken(idToken);

    if (!decoded || !decoded.uid) {
      res.status(401).json({ message: 'Invalid or expired Firebase ID token.' });
      return;
    }

    let user: any = null;
    if (ENV.USE_FIRESTORE) {
      user = await FirestoreService.getUserByFirebaseUid(decoded.uid);
      if (!user && decoded.email) {
        user = await FirestoreService.getUserByEmail(decoded.email);
      }
    }

    if (!user) {
      user = await User.findOne({
        $or: [
          { firebaseUid: decoded.uid },
          ...(decoded.email ? [{ email: decoded.email.toLowerCase() }] : []),
        ],
      });
    }

    if (!user) {
      const newUserPayload = {
        name: decoded.name || (decoded.email ? decoded.email.split('@')[0] : 'Learnova User'),
        email: decoded.email?.toLowerCase() || `${decoded.uid}@firebase.user`,
        firebaseUid: decoded.uid,
        role: decoded.role || 'student',
        adminRole: decoded.adminRole,
        country: 'India',
        educationStatus: 'College Student',
        learningInterests: ['Artificial Intelligence & ML'],
        skills: [],
        preferredRoles: [],
        careerInterests: [],
        credits: 100,
        plan: 'FREE',
        careerReadinessScore: 0,
      };

      if (ENV.USE_FIRESTORE) {
        user = await FirestoreService.createUser(newUserPayload);
      } else {
        user = await User.create({
          ...newUserPayload,
          password: 'firebase_oauth_random_' + crypto.randomBytes(16).toString('hex'),
        });
      }
    } else if (!user.firebaseUid) {
      user.firebaseUid = decoded.uid;
      if (user.save) await user.save();
      else if (ENV.USE_FIRESTORE) await FirestoreService.updateUser(user.id || user._id, { firebaseUid: decoded.uid });
    }

    if (user.isSuspended) {
      res.status(403).json({
        message: user.suspensionReason
          ? `Account suspended: ${user.suspensionReason}`
          : 'Your account has been suspended. Please contact support.',
      });
      return;
    }

    const token = signToken(user);
    res.json({
      message: 'Firebase session synchronized successfully.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Error syncing Firebase session.' });
  }
};

export const deleteAccount = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  if (!req.user) {
    res.status(401).json({ message: 'Not authenticated.' });
    return;
  }

  try {
    const { FirebaseAuthService } = await import('../services/firebaseAuthService.js');
    const { FirestoreService } = await import('../services/firestoreService.js');

    if (req.user.firebaseUid) {
      await FirebaseAuthService.deleteUser(req.user.firebaseUid);
    }

    if (ENV.USE_FIRESTORE) {
      await FirestoreService.set('users', req.user.id || req.user._id, { isDeleted: true, deletedAt: new Date() });
    }

    if (req.user.deleteOne) {
      await req.user.deleteOne();
    }

    res.json({ message: 'Account deleted successfully.' });
  } catch (err: any) {
    res.status(500).json({ message: err.message || 'Error deleting account.' });
  }
};
