import path from 'path';
import fs from 'fs';
import { getFirebaseStorage } from '../config/firebase.js';
import { ENV } from '../config/env.js';

export interface UploadOptions {
  folder: 'resumes' | 'profiles' | 'certificates' | 'courses' | 'recordings' | 'assessments' | 'admin';
  filename: string;
  buffer: Buffer;
  contentType: string;
  userId?: string;
  maxSizeBytes?: number;
}

export interface UploadResult {
  url: string;
  storagePath: string;
  bucket: string;
  contentType: string;
  sizeBytes: number;
}

const ALLOWED_MIME_TYPES = {
  resumes: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/msword'],
  profiles: ['image/jpeg', 'image/png', 'image/webp'],
  certificates: ['application/pdf', 'image/png', 'image/jpeg'],
  courses: ['application/pdf', 'video/mp4', 'image/jpeg', 'image/png'],
  recordings: ['video/mp4', 'video/webm', 'audio/webm', 'audio/mp4', 'audio/mpeg'],
  assessments: ['application/pdf', 'application/json', 'text/plain'],
  admin: ['application/pdf', 'text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
};

const DEFAULT_MAX_SIZES: Record<string, number> = {
  resumes: 10 * 1024 * 1024, // 10MB
  profiles: 5 * 1024 * 1024, // 5MB
  certificates: 10 * 1024 * 1024,
  courses: 50 * 1024 * 1024,
  recordings: 100 * 1024 * 1024, // 100MB
  assessments: 10 * 1024 * 1024,
  admin: 25 * 1024 * 1024,
};

export class FirebaseStorageService {
  /**
   * Uploads a file securely to Firebase Cloud Storage (private bucket by default)
   */
  static async uploadFile(options: UploadOptions): Promise<UploadResult> {
    const { folder, filename, buffer, contentType, userId, maxSizeBytes } = options;

    // 1. Validate MIME type
    const allowed = ALLOWED_MIME_TYPES[folder];
    if (allowed && !allowed.includes(contentType)) {
      throw new Error(`Unsupported file type "${contentType}" for ${folder}. Allowed: ${allowed.join(', ')}`);
    }

    // 2. Validate Size Limit
    const limit = maxSizeBytes || DEFAULT_MAX_SIZES[folder] || 10 * 1024 * 1024;
    if (buffer.length > limit) {
      throw new Error(`File size ${(buffer.length / (1024 * 1024)).toFixed(2)}MB exceeds limit of ${(limit / (1024 * 1024)).toFixed(2)}MB.`);
    }

    // 3. Assemble clean storage destination
    const sanitizedFilename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = userId
      ? `users/${userId}/${folder}/${Date.now()}_${sanitizedFilename}`
      : `${folder}/${Date.now()}_${sanitizedFilename}`;

    const storage = getFirebaseStorage();
    if (storage) {
      try {
        const bucket = storage.bucket(ENV.FIREBASE_STORAGE_BUCKET);
        const file = bucket.file(storagePath);

        await file.save(buffer, {
          metadata: {
            contentType,
            metadata: {
              uploadedAt: new Date().toISOString(),
              userId: userId || 'anonymous',
              folder,
            },
          },
          resumable: false,
        });

        // Generate signed URL for initial access
        const [signedUrl] = await file.getSignedUrl({
          action: 'read',
          expires: Date.now() + 60 * 60 * 1000, // 1 hour initial URL
        });

        return {
          url: signedUrl,
          storagePath,
          bucket: ENV.FIREBASE_STORAGE_BUCKET,
          contentType,
          sizeBytes: buffer.length,
        };
      } catch (err: any) {
        console.warn(`[FirebaseStorage] Cloud upload warning: ${err.message}. Falling back to resilient local store.`);
      }
    }

    // Resilient local storage fallback for dev/test
    const localDir = path.resolve(process.cwd(), 'uploads', folder);
    if (!fs.existsSync(localDir)) {
      fs.mkdirSync(localDir, { recursive: true });
    }
    const localFilePath = path.join(localDir, `${Date.now()}_${sanitizedFilename}`);
    fs.writeFileSync(localFilePath, buffer);

    return {
      url: `/uploads/${folder}/${path.basename(localFilePath)}`,
      storagePath: `local://${localFilePath}`,
      bucket: 'local-storage',
      contentType,
      sizeBytes: buffer.length,
    };
  }

  /**
   * Generates a short-lived authorized download URL (e.g. 15 minutes) for a private document
   */
  static async getSecureDownloadUrl(storagePath: string, expiresInMinutes: number = 15): Promise<string> {
    if (storagePath.startsWith('local://') || storagePath.startsWith('/uploads/')) {
      return storagePath.replace('local://', '/');
    }

    const storage = getFirebaseStorage();
    if (!storage) {
      return storagePath;
    }

    try {
      const bucket = storage.bucket(ENV.FIREBASE_STORAGE_BUCKET);
      const file = bucket.file(storagePath);
      const [url] = await file.getSignedUrl({
        action: 'read',
        expires: Date.now() + expiresInMinutes * 60 * 1000,
      });
      return url;
    } catch (err: any) {
      console.warn(`[FirebaseStorage] getSignedUrl error:`, err.message);
      return storagePath;
    }
  }

  /**
   * Deletes a file from Firebase Cloud Storage
   */
  static async deleteFile(storagePath: string): Promise<boolean> {
    if (storagePath.startsWith('local://')) {
      const p = storagePath.replace('local://', '');
      if (fs.existsSync(p)) fs.unlinkSync(p);
      return true;
    }

    const storage = getFirebaseStorage();
    if (!storage) return false;

    try {
      const bucket = storage.bucket(ENV.FIREBASE_STORAGE_BUCKET);
      await bucket.file(storagePath).delete();
      return true;
    } catch (err: any) {
      console.warn(`[FirebaseStorage] deleteFile error:`, err.message);
      return false;
    }
  }
}
