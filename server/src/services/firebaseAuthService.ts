import type { UserRecord } from 'firebase-admin/auth';
import { getFirebaseAuth } from '../config/firebase.js';

export interface DecodedFirebaseUser {
  uid: string;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  role?: 'student' | 'employer' | 'admin' | 'staff';
  adminRole?: 'super_admin' | 'finance_admin' | 'content_admin' | 'support_admin';
  permissions?: string[];
}

export class FirebaseAuthService {
  /**
   * Verifies a Firebase ID token passed from frontend or mobile client
   */
  static async verifyIdToken(idToken: string): Promise<DecodedFirebaseUser | null> {
    const auth = getFirebaseAuth();
    if (!auth) {
      return null;
    }

    try {
      const decoded = await auth.verifyIdToken(idToken);
      return {
        uid: decoded.uid,
        email: decoded.email,
        email_verified: decoded.email_verified,
        name: decoded.name,
        picture: decoded.picture,
        role: decoded.role || 'student',
        adminRole: decoded.adminRole,
        permissions: decoded.permissions || [],
      };
    } catch (err: any) {
      // Not a valid Firebase ID token
      return null;
    }
  }

  /**
   * Sets custom claims on a Firebase user (e.g. role, adminRole, permissions)
   * Prevents client-side role spoofing by enforcing server-only assignment
   */
  static async setCustomUserClaims(
    uid: string,
    claims: {
      role: 'student' | 'employer' | 'admin' | 'staff';
      adminRole?: 'super_admin' | 'finance_admin' | 'content_admin' | 'support_admin';
      permissions?: string[];
    }
  ): Promise<boolean> {
    const auth = getFirebaseAuth();
    if (!auth) return false;

    try {
      // Validate permissions boundary: non-admins cannot possess adminRole
      if (claims.role !== 'admin' && claims.adminRole) {
        delete claims.adminRole;
      }

      await auth.setCustomUserClaims(uid, claims);
      return true;
    } catch (err: any) {
      console.error(`[FirebaseAuthService] Error setting custom claims for ${uid}:`, err.message);
      return false;
    }
  }

  /**
   * Retrieves user record by UID from Firebase Auth
   */
  static async getUser(uid: string): Promise<UserRecord | null> {
    const auth = getFirebaseAuth();
    if (!auth) return null;
    try {
      return await auth.getUser(uid);
    } catch {
      return null;
    }
  }

  /**
   * Retrieves user record by Email from Firebase Auth
   */
  static async getUserByEmail(email: string): Promise<UserRecord | null> {
    const auth = getFirebaseAuth();
    if (!auth) return null;
    try {
      return await auth.getUserByEmail(email);
    } catch {
      return null;
    }
  }

  /**
   * Creates a user in Firebase Authentication
   */
  static async createUser(userData: {
    email: string;
    password?: string;
    displayName?: string;
    phoneNumber?: string;
    role?: 'student' | 'employer' | 'admin' | 'staff';
    adminRole?: 'super_admin' | 'finance_admin' | 'content_admin' | 'support_admin';
  }): Promise<UserRecord | null> {
    const auth = getFirebaseAuth();
    if (!auth) return null;

    try {
      const user = await auth.createUser({
        email: userData.email,
        password: userData.password,
        displayName: userData.displayName,
        phoneNumber: userData.phoneNumber,
        emailVerified: false,
      });

      if (userData.role) {
        await this.setCustomUserClaims(user.uid, {
          role: userData.role,
          adminRole: userData.adminRole,
        });
      }

      return user;
    } catch (err: any) {
      console.error(`[FirebaseAuthService] Error creating user:`, err.message);
      return null;
    }
  }

  /**
   * Deletes a user from Firebase Authentication
   */
  static async deleteUser(uid: string): Promise<boolean> {
    const auth = getFirebaseAuth();
    if (!auth) return false;

    try {
      await auth.deleteUser(uid);
      return true;
    } catch (err: any) {
      console.error(`[FirebaseAuthService] Error deleting user ${uid}:`, err.message);
      return false;
    }
  }
}
