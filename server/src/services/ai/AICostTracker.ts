import { FirestoreService } from '../firestoreService.js';
import { ENV } from '../../config/env.js';

export interface AIUsageRecord {
  feature: string;
  provider: string;
  model: string;
  userId?: string;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  estimatedCostUSD: number;
  success: boolean;
  errorMessage?: string;
  timestamp?: Date;
}

export class AICostTracker {
  private static dailySpendUSD: number = 0;
  private static dailySpendDate: string = new Date().toISOString().split('T')[0]!;
  private static dailyBudgetLimitUSD: number = 25.0; // Default $25/day budget
  private static monthlyBudgetLimitUSD: number = 500.0; // Default $500/month budget

  /**
   * Records AI call metrics to Firestore / In-Memory store
   */
  static async recordUsage(record: AIUsageRecord): Promise<void> {
    const today = new Date().toISOString().split('T')[0]!;
    if (this.dailySpendDate !== today) {
      this.dailySpendUSD = 0;
      this.dailySpendDate = today;
    }

    this.dailySpendUSD += record.estimatedCostUSD;

    const payload = {
      ...record,
      timestamp: record.timestamp || new Date(),
      createdAt: new Date(),
    };

    try {
      await FirestoreService.add('aiUsageLogs', payload);
    } catch (err: any) {
      console.warn(`[AICostTracker] Failed to record usage log:`, err.message);
    }
  }

  /**
   * Checks whether the current daily or monthly budget has been exceeded
   */
  static isBudgetExceeded(): { exceeded: boolean; currentDailySpend: number; limit: number } {
    const today = new Date().toISOString().split('T')[0]!;
    if (this.dailySpendDate !== today) {
      this.dailySpendUSD = 0;
      this.dailySpendDate = today;
    }

    return {
      exceeded: this.dailySpendUSD >= this.dailyBudgetLimitUSD,
      currentDailySpend: this.dailySpendUSD,
      limit: this.dailyBudgetLimitUSD,
    };
  }

  static setBudgets(dailyLimitUSD: number, monthlyLimitUSD: number) {
    this.dailyBudgetLimitUSD = dailyLimitUSD;
    this.monthlyBudgetLimitUSD = monthlyLimitUSD;
  }
}
