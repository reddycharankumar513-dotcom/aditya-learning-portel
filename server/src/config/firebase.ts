import { initializeApp, getApps, cert, applicationDefault, App } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';
import { getAuth, Auth } from 'firebase-admin/auth';
import { getStorage, Storage } from 'firebase-admin/storage';
import { getMessaging, Messaging } from 'firebase-admin/messaging';
import { ENV } from './env.js';
import fs from 'fs';

let firebaseApp: App | null = null;
let firestoreDb: Firestore | null = null;
let firebaseAuth: Auth | null = null;
let firebaseStorage: Storage | null = null;
let firebaseMessaging: Messaging | null = null;

let isInitialized = false;

export const initializeFirebase = (): {
  app: App | null;
  db: Firestore | null;
  auth: Auth | null;
  storage: Storage | null;
  messaging: Messaging | null;
  isInitialized: boolean;
} => {
  if (isInitialized && firebaseApp) {
    return {
      app: firebaseApp,
      db: firestoreDb,
      auth: firebaseAuth,
      storage: firebaseStorage,
      messaging: firebaseMessaging,
      isInitialized: true,
    };
  }

  try {
    const existingApps = getApps();
    if (existingApps.length > 0) {
      firebaseApp = existingApps[0]!;
    } else {
      const candidatePaths = [
        process.env.FIREBASE_SERVICE_ACCOUNT_PATH,
        process.env.GOOGLE_APPLICATION_CREDENTIALS,
        './serviceAccountKey.json',
        '../serviceAccountKey.json',
        '../../serviceAccountKey.json',
      ].filter(Boolean) as string[];

      const serviceAccountPath = candidatePaths.find((p) => fs.existsSync(p));
      const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

      let credential: any = undefined;

      if (serviceAccountKey) {
        try {
          const parsed = JSON.parse(serviceAccountKey);
          credential = cert(parsed);
        } catch {
          console.warn('[Firebase] Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY JSON string.');
        }
      } else if (serviceAccountPath) {
        try {
          const fileContent = fs.readFileSync(serviceAccountPath, 'utf8');
          const parsed = JSON.parse(fileContent);
          credential = cert(parsed);
          console.log(`[Firebase] Loaded service account credentials from "${serviceAccountPath}".`);
        } catch (err: any) {
          console.warn(`[Firebase] Failed to read service account from ${serviceAccountPath}:`, err.message);
        }
      }

      if (!credential) {
        try {
          credential = applicationDefault();
        } catch {
          credential = undefined;
        }
      }

      const hasCloudCredentials = Boolean(
        process.env.K_SERVICE ||
        process.env.GAE_SERVICE ||
        process.env.GOOGLE_APPLICATION_CREDENTIALS ||
        process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
        process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
        serviceAccountPath
      );

      const options: any = {
        projectId: ENV.FIREBASE_PROJECT_ID,
        storageBucket: ENV.FIREBASE_STORAGE_BUCKET,
      };

      if (credential) {
        options.credential = credential;
      }

      firebaseApp = initializeApp(options);

      if (hasCloudCredentials) {
        try {
          firestoreDb = getFirestore(firebaseApp);
          firestoreDb.settings({ ignoreUndefinedProperties: true });
        } catch (dbErr: any) {
          console.warn('[Firebase] Firestore init note:', dbErr.message);
        }

        try {
          firebaseAuth = getAuth(firebaseApp);
        } catch {}

        try {
          firebaseStorage = getStorage(firebaseApp);
        } catch {}

        try {
          firebaseMessaging = getMessaging(firebaseApp);
        } catch {}

        console.log(`[Firebase Admin] Cloud SDK initialized for project "${ENV.FIREBASE_PROJECT_ID}".`);
      } else {
        console.log(`[Firebase Admin] Modular SDK initialized in local mode (Resilient memory store active for project "${ENV.FIREBASE_PROJECT_ID}").`);
      }
    }

    isInitialized = true;
  } catch (err: any) {
    console.warn(`[Firebase Admin Warning] Initialization deferred or in fallback mode: ${err.message}`);
    isInitialized = false;
  }

  return {
    app: firebaseApp,
    db: firestoreDb,
    auth: firebaseAuth,
    storage: firebaseStorage,
    messaging: firebaseMessaging,
    isInitialized,
  };
};

export const firebaseServices = initializeFirebase();
export const getFirestoreDb = () => firebaseServices.db || (isInitialized ? firestoreDb : initializeFirebase().db);
export const getFirebaseAuth = () => firebaseServices.auth || (isInitialized ? firebaseAuth : initializeFirebase().auth);
export const getFirebaseStorage = () => firebaseServices.storage || (isInitialized ? firebaseStorage : initializeFirebase().storage);
export const getFirebaseMessaging = () => firebaseServices.messaging || (isInitialized ? firebaseMessaging : initializeFirebase().messaging);
export const isFirebaseReady = () => isInitialized;
