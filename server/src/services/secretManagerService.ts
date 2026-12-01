import { ENV } from '../config/env.js';

export class SecretManagerService {
  private static cache: Map<string, { value: string; fetchedAt: number }> = new Map();
  private static CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

  /**
   * Accesses a secret from Secret Manager or environment variables
   */
  static async getSecret(secretName: string): Promise<string> {
    // 1. Check local cache
    const cached = this.cache.get(secretName);
    if (cached && Date.now() - cached.fetchedAt < this.CACHE_TTL_MS) {
      return cached.value;
    }

    // 2. Check process.env first (for local dev and environment-injected secrets)
    const envVal = process.env[secretName] || (ENV as any)[secretName];
    if (envVal) {
      this.cache.set(secretName, { value: envVal, fetchedAt: Date.now() });
      return envVal;
    }

    // 3. Attempt Google Cloud Secret Manager fetch if running in GCP
    try {
      // Lazy load to prevent dependency failure in non-GCP environments
      const secretManagerPkg = '@google-cloud/secret-manager';
      const { SecretManagerServiceClient } = await import(secretManagerPkg);
      const client = new SecretManagerServiceClient();
      const name = `projects/${ENV.GOOGLE_CLOUD_PROJECT}/secrets/${secretName}/versions/latest`;
      const [version] = await client.accessSecretVersion({ name });
      const payload = version.payload?.data?.toString();
      if (payload) {
        this.cache.set(secretName, { value: payload, fetchedAt: Date.now() });
        return payload;
      }
    } catch (err: any) {
      // Fallback if not configured in Secret Manager
    }

    return '';
  }
}
