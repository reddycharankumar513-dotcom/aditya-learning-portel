import { Request } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';

/**
 * Extracts the canonical user ID from either Mongoose documents, Firestore records, or legacy JWT payloads.
 */
export const getAuthUserId = (req: Request): string | undefined => {
  const user = (req as any).user;
  if (!user) return undefined;
  if (user._id) return user._id.toString();
  if (user.id) return String(user.id);
  if (user.userId) return String(user.userId);
  return undefined;
};

/**
 * Signs a standardized JWT session token for web and mobile clients.
 */
export const signUserToken = (user: {
  _id?: any;
  id?: any;
  role?: string;
  email?: string;
}): string => {
  const id = user._id ? user._id.toString() : String(user.id);
  return jwt.sign(
    { id, role: user.role, email: user.email },
    ENV.JWT_SECRET,
    { expiresIn: (ENV.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'] }
  );
};

/**
 * Escapes special RegExp metacharacters to prevent ReDoS attacks on search inputs.
 */
export const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/**
 * Parses and clamps page/limit pagination query parameters safely.
 */
export const parsePagination = (
  query: Record<string, any>,
  defaults: { limit?: number; maxLimit?: number } = {}
): { page: number; limit: number; skip: number } => {
  const defaultLimit = defaults.limit ?? 20;
  const maxLimit = defaults.maxLimit ?? 100;

  const rawPage = Number.parseInt(String(query.page ?? '1'), 10);
  const rawLimit = Number.parseInt(String(query.limit ?? String(defaultLimit)), 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(maxLimit, rawLimit) : defaultLimit;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

/**
 * Strips sensitive credential fields from serialized user objects before returning to clients.
 */
export const sanitizeUser = <T extends Record<string, any>>(user: T): Record<string, any> => {
  const plain = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete plain.password;
  delete plain.resetPasswordToken;
  delete plain.resetPasswordExpire;
  return plain;
};
