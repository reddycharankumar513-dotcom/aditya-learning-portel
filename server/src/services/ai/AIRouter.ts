import { AIProvider, AICompletionOptions, AICompletionResult } from './AIProvider.js';
import { AIProviderFactory } from './AIProviderFactory.js';
import { AICostTracker } from './AICostTracker.js';
import { FirestoreService } from '../firestoreService.js';
import { AIConfig } from '../../models/AIConfig.js';
import { ENV } from '../../config/env.js';

export type FeatureType =
  | 'skill_assessment'
  | 'resume_analysis'
  | 'mock_interview'
  | 'job_verification'
  | 'job_suitability'
  | 'learning_path'
  | 'coding_sandbox'
  | 'general';

export class AIRouter {
  /**
   * Intelligently selects provider chain for a given feature
   */
  static async getProviderChainForFeature(feature: FeatureType): Promise<{ primary: AIProvider; fallbacks: AIProvider[] }> {
    // 1. Check if Admin Config has an explicit provider override for this feature
    try {
      let config: any = null;
      if (ENV.USE_FIRESTORE) {
        config = await FirestoreService.getById('aiConfig', 'default');
      }
      if (!config) {
        config = await AIConfig.findOne().lean();
      }

      if (config && config.primaryProvider) {
        const configuredProvider = AIProviderFactory.getProvider(config.primaryProvider);
        if (configuredProvider && configuredProvider.isConfigured()) {
          const fallbacks = AIProviderFactory.getFallbackProviders(configuredProvider.name);
          return { primary: configuredProvider, fallbacks };
        }
      }
    } catch {}

    // 2. Intelligent Routing Matrix
    let primaryName = 'groq';

    switch (feature) {
      case 'mock_interview':
      case 'skill_assessment':
      case 'learning_path':
        // Groq delivers sub-second latency for live interactions and rapid generation
        primaryName = 'groq';
        break;

      case 'resume_analysis':
      case 'coding_sandbox':
        // Claude offers superior long-form reasoning, document synthesis, and code review
        primaryName = 'anthropic';
        break;

      case 'job_verification':
      case 'job_suitability':
      case 'general':
      default:
        // OpenAI handles multimodal and general scoring
        primaryName = 'openai';
        break;
    }

    let primary = AIProviderFactory.getProvider(primaryName);
    if (!primary || !primary.isConfigured()) {
      primary = AIProviderFactory.getPrimaryProvider();
    }

    const fallbacks = AIProviderFactory.getFallbackProviders(primary.name);
    return { primary, fallbacks };
  }

  /**
   * Executes AI completion with intelligent routing, automatic fallback, and usage tracking
   */
  static async execute<T>(
    feature: FeatureType,
    prompt: string,
    systemPrompt: string,
    options?: AICompletionOptions & { userId?: string }
  ): Promise<AICompletionResult<T>> {
    const { primary, fallbacks } = await this.getProviderChainForFeature(feature);
    const chain = [primary, ...fallbacks];

    let lastError: any = null;

    for (const provider of chain) {
      if (!provider.isConfigured() && provider.name !== 'rule-engine') {
        continue;
      }

      try {
        console.log(`[AIRouter] Routing "${feature}" to provider "${provider.name}" (model: ${options?.model || provider.defaultModel})`);
        const result = await provider.generateStructuredCompletion<T>(prompt, systemPrompt, options);

        // Record successful usage and cost
        await AICostTracker.recordUsage({
          feature,
          provider: provider.name,
          model: result.model,
          userId: options?.userId,
          promptTokens: result.promptTokens,
          completionTokens: result.completionTokens,
          totalTokens: result.totalTokens,
          latencyMs: result.latencyMs,
          estimatedCostUSD: result.estimatedCostUSD,
          success: true,
        });

        return result;
      } catch (err: any) {
        lastError = err;
        console.warn(`[AIRouter Warning] Provider "${provider.name}" failed for "${feature}": ${err.message}. Attempting next in fallback chain...`);

        // Record failed attempt
        await AICostTracker.recordUsage({
          feature,
          provider: provider.name,
          model: options?.model || provider.defaultModel,
          userId: options?.userId,
          promptTokens: 0,
          completionTokens: 0,
          totalTokens: 0,
          latencyMs: 0,
          estimatedCostUSD: 0,
          success: false,
          errorMessage: err.message,
        });
      }
    }

    throw new Error(`All AI providers failed for feature "${feature}". Last error: ${lastError?.message || 'Unknown'}`);
  }
}
