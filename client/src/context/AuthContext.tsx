import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { authService } from '../services/authService';
import {
  auth,
  googleProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  isFirebaseConfigured,
} from '../config/firebase';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  register: (data: {
    name: string;
    email: string;
    password: string;
    country?: string;
    educationStatus?: string;
    learningInterests: string[];
  }) => Promise<void>;
  logout: () => void;
  resetPassword: (email: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('aditya_auth_token');
      if (token) {
        try {
          const res = await authService.getMe();
          setUser(res.user);
        } catch (err) {
          console.warn('Failed to verify existing session token:', err);
          localStorage.removeItem('aditya_auth_token');
          setUser(null);
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    // If Firebase is configured, try Firebase Auth first
    if (isFirebaseConfigured()) {
      try {
        const userCred = await signInWithEmailAndPassword(auth, email, password);
        const idToken = await userCred.user.getIdToken();
        const res = await authService.firebaseSync(idToken);
        localStorage.setItem('aditya_auth_token', res.token || idToken);
        setUser(res.user);
        return;
      } catch (fbErr: any) {
        console.warn('Firebase login failed or falling back to API:', fbErr.message);
      }
    }

    // Standard backend login fallback
    const res = await authService.login({ email, password });
    localStorage.setItem('aditya_auth_token', res.token);
    setUser(res.user);
  };

  const loginWithGoogle = async () => {
    try {
      const userCred = await signInWithPopup(auth, googleProvider);
      const idToken = await userCred.user.getIdToken();
      const res = await authService.firebaseSync(idToken);
      localStorage.setItem('aditya_auth_token', res.token || idToken);
      setUser(res.user);
    } catch (err: any) {
      console.error('Google Sign-In Error:', err.message);
      throw err;
    }
  };

  const register = async (data: {
    name: string;
    email: string;
    password: string;
    country?: string;
    educationStatus?: string;
    learningInterests: string[];
  }) => {
    // If Firebase configured, create user in Firebase Auth
    if (isFirebaseConfigured()) {
      try {
        const userCred = await createUserWithEmailAndPassword(auth, data.email, data.password);
        const idToken = await userCred.user.getIdToken();
        const res = await authService.firebaseSync(idToken);
        localStorage.setItem('aditya_auth_token', res.token || idToken);
        setUser(res.user);
        return;
      } catch (fbErr: any) {
        console.warn('Firebase register fallback to API:', fbErr.message);
      }
    }

    const res = await authService.register(data);
    localStorage.setItem('aditya_auth_token', res.token);
    setUser(res.user);
  };

  const logout = () => {
    try {
      signOut(auth);
    } catch {}
    authService.logout();
    setUser(null);
  };

  const resetPassword = async (email: string) => {
    if (isFirebaseConfigured()) {
      try {
        await sendPasswordResetEmail(auth, email);
        return;
      } catch (fbErr: any) {
        console.warn('Firebase reset password fallback:', fbErr.message);
      }
    }
    await authService.forgotPassword(email);
  };

  const deleteAccount = async () => {
    try {
      if (auth.currentUser) {
        await auth.currentUser.delete();
      }
    } catch {}
    await authService.deleteAccount();
    logout();
  };

  const updateUser = (updatedUser: User) => {
    setUser(updatedUser);
  };

  const value: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'admin',
    loading,
    login,
    loginWithGoogle,
    register,
    logout,
    resetPassword,
    deleteAccount,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
