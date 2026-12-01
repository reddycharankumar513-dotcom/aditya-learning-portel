import type { WhereFilterOp, Query, QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { getFirestoreDb } from '../config/firebase.js';

export interface PaginationOptions {
  limit?: number;
  startAfterDocId?: string;
  orderByField?: string;
  orderDirection?: 'asc' | 'desc';
}

export class FirestoreService {
  // In-memory collection fallback for local offline testing when Cloud credentials are not configured
  private static memoryStore: Map<string, Map<string, any>> = new Map();

  private static getMemoryCollection(collectionName: string): Map<string, any> {
    if (!this.memoryStore.has(collectionName)) {
      this.memoryStore.set(collectionName, new Map());
    }
    return this.memoryStore.get(collectionName)!;
  }

  /**
   * Generic get by ID
   */
  static async getById<T = any>(collection: string, id: string): Promise<T | null> {
    const db = getFirestoreDb();
    if (db) {
      try {
        const doc = await db.collection(collection).doc(id).get();
        if (!doc.exists) return null;
        return { id: doc.id, _id: doc.id, ...doc.data() } as T;
      } catch (err: any) {
        console.warn(`[FirestoreService] getById error on "${collection}/${id}":`, err.message);
      }
    }

    const memCol = this.getMemoryCollection(collection);
    return memCol.get(id) || null;
  }

  /**
   * Generic create / set document
   */
  static async set<T extends Record<string, any>>(collection: string, id: string, data: T): Promise<T> {
    const record = {
      ...data,
      id,
      _id: id,
      updatedAt: new Date(),
      createdAt: data.createdAt || new Date(),
    };

    const db = getFirestoreDb();
    if (db) {
      try {
        await db.collection(collection).doc(id).set(record, { merge: true });
        return record;
      } catch (err: any) {
        console.warn(`[FirestoreService] set error on "${collection}/${id}":`, err.message);
      }
    }

    const memCol = this.getMemoryCollection(collection);
    memCol.set(id, record);
    return record;
  }

  /**
   * Generic add document (generates auto-id)
   */
  static async add<T extends Record<string, any>>(collection: string, data: T): Promise<T> {
    const db = getFirestoreDb();
    if (db) {
      try {
        const ref = db.collection(collection).doc();
        const record = {
          ...data,
          id: ref.id,
          _id: ref.id,
          createdAt: data.createdAt || new Date(),
          updatedAt: new Date(),
        };
        await ref.set(record);
        return record;
      } catch (err: any) {
        console.warn(`[FirestoreService] add error on "${collection}":`, err.message);
      }
    }

    const id = `doc_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const record = {
      ...data,
      id,
      _id: id,
      createdAt: data.createdAt || new Date(),
      updatedAt: new Date(),
    };
    const memCol = this.getMemoryCollection(collection);
    memCol.set(id, record);
    return record;
  }

  /**
   * Generic query with filter, ordering, and pagination
   */
  static async query<T = any>(
    collection: string,
    filters: Array<{ field: string; operator: WhereFilterOp; value: any }> = [],
    pagination?: PaginationOptions
  ): Promise<{ data: T[]; lastDocId?: string; hasMore: boolean }> {
    const db = getFirestoreDb();
    const limit = pagination?.limit || 50;

    if (db) {
      try {
        let q: Query = db.collection(collection);

        for (const f of filters) {
          if (f.value !== undefined) {
            q = q.where(f.field, f.operator, f.value);
          }
        }

        const orderByField = pagination?.orderByField || 'createdAt';
        const orderDirection = pagination?.orderDirection || 'desc';
        q = q.orderBy(orderByField, orderDirection);

        if (pagination?.startAfterDocId) {
          const startDoc = await db.collection(collection).doc(pagination.startAfterDocId).get();
          if (startDoc.exists) {
            q = q.startAfter(startDoc);
          }
        }

        q = q.limit(limit + 1);
        const snapshot = await q.get();

        const docs = snapshot.docs;
        const hasMore = docs.length > limit;
        const resultDocs = hasMore ? docs.slice(0, limit) : docs;
        const lastDocId = resultDocs.length > 0 ? resultDocs[resultDocs.length - 1]!.id : undefined;

        const data = resultDocs.map((doc: QueryDocumentSnapshot) => ({ id: doc.id, _id: doc.id, ...doc.data() })) as T[];
        return { data, lastDocId, hasMore };
      } catch (err: any) {
        console.warn(`[FirestoreService] query error on "${collection}":`, err.message);
      }
    }

    // Fallback memory collection query
    const memCol = this.getMemoryCollection(collection);
    let items = Array.from(memCol.values());

    for (const f of filters) {
      items = items.filter((item) => {
        const val = item[f.field];
        if (f.operator === '==') return val === f.value;
        if (f.operator === '!=') return val !== f.value;
        if (f.operator === 'in') return Array.isArray(f.value) && f.value.includes(val);
        if (f.operator === 'array-contains') return Array.isArray(val) && val.includes(f.value);
        if (f.operator === '>') return val > f.value;
        if (f.operator === '>=') return val >= f.value;
        if (f.operator === '<') return val < f.value;
        if (f.operator === '<=') return val <= f.value;
        return true;
      });
    }

    const hasMore = items.length > limit;
    const paged = items.slice(0, limit) as T[];
    const lastDocId = paged.length > 0 ? (paged[paged.length - 1] as any).id : undefined;

    return { data: paged, lastDocId, hasMore };
  }

  /**
   * User helpers
   */
  static async getUserById(userId: string): Promise<any | null> {
    return this.getById('users', userId);
  }

  static async getUserByEmail(email: string): Promise<any | null> {
    const { data } = await this.query('users', [{ field: 'email', operator: '==', value: email.toLowerCase() }], { limit: 1 });
    return data[0] || null;
  }

  static async getUserByFirebaseUid(uid: string): Promise<any | null> {
    const { data } = await this.query('users', [{ field: 'firebaseUid', operator: '==', value: uid }], { limit: 1 });
    return data[0] || null;
  }

  static async createUser(userData: any): Promise<any> {
    const id = userData._id ? userData._id.toString() : (userData.id || `user_${Date.now()}`);
    return this.set('users', id, userData);
  }

  static async updateUser(userId: string, updates: any): Promise<any> {
    const existing = await this.getUserById(userId);
    if (!existing) return null;
    const merged = { ...existing, ...updates, updatedAt: new Date() };
    return this.set('users', userId, merged);
  }

  /**
   * Atomic credit deduction with transaction
   */
  static async deductCredits(userId: string, amount: number, reason: string): Promise<{ success: boolean; remainingCredits: number; message?: string }> {
    const db = getFirestoreDb();
    if (db) {
      try {
        const userRef = db.collection('users').doc(userId);
        return await db.runTransaction(async (transaction) => {
          const userDoc = await transaction.get(userRef);
          if (!userDoc.exists) {
            throw new Error('User not found');
          }

          const currentCredits = (userDoc.data()?.credits as number) || 0;
          if (currentCredits < amount) {
            return {
              success: false,
              remainingCredits: currentCredits,
              message: `Insufficient credits. Required: ${amount}, Available: ${currentCredits}`,
            };
          }

          const newCredits = currentCredits - amount;
          transaction.update(userRef, { credits: newCredits, updatedAt: new Date() });

          const logRef = db.collection('creditTransactions').doc();
          transaction.set(logRef, {
            userId,
            amount: -amount,
            reason,
            balanceAfter: newCredits,
            createdAt: new Date(),
          });

          return { success: true, remainingCredits: newCredits };
        });
      } catch (err: any) {
        console.warn(`[FirestoreService] deductCredits transaction error:`, err.message);
      }
    }

    // Memory fallback
    const user = await this.getUserById(userId);
    if (!user) return { success: false, remainingCredits: 0, message: 'User not found' };
    const currentCredits = user.credits || 0;
    if (currentCredits < amount) {
      return { success: false, remainingCredits: currentCredits, message: `Insufficient credits.` };
    }
    const newCredits = currentCredits - amount;
    await this.updateUser(userId, { credits: newCredits });
    return { success: true, remainingCredits: newCredits };
  }

  /**
   * Atomic entitlement grant
   */
  static async grantEntitlement(userId: string, planName: 'FREE' | 'STARTER' | 'PRO' | 'PREMIUM', creditsBonus: number = 0): Promise<boolean> {
    const db = getFirestoreDb();
    if (db) {
      try {
        const userRef = db.collection('users').doc(userId);
        await db.runTransaction(async (transaction) => {
          const userDoc = await transaction.get(userRef);
          if (!userDoc.exists) return;
          const currentCredits = (userDoc.data()?.credits as number) || 0;
          transaction.update(userRef, {
            plan: planName,
            credits: currentCredits + creditsBonus,
            updatedAt: new Date(),
          });
        });
        return true;
      } catch (err: any) {
        console.warn(`[FirestoreService] grantEntitlement transaction error:`, err.message);
      }
    }

    const user = await this.getUserById(userId);
    if (user) {
      await this.updateUser(userId, {
        plan: planName,
        credits: (user.credits || 0) + creditsBonus,
      });
      return true;
    }
    return false;
  }
}
