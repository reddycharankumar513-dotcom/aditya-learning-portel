export interface ModelCapability {
  id: string;
  provider: 'groq' | 'openai' | 'anthropic' | 'rule-engine';
  displayName: string;
  contextWindow: number;
  maxOutputTokens: number;
  supportsJson: boolean;
  supportsVision: boolean;
  supportsAudio: boolean;
  supportsStreaming: boolean;
  latencyTier: 'ultra-low' | 'low' | 'medium' | 'high';
  inputCostPerMillionUSD: number;
  outputCostPerMillionUSD: number;
  isDeprecated: boolean;
}

export class AIModelRegistry {
  private static models: Map<string, ModelCapability> = new Map([
    // Groq Ultra-Low Latency Models
    [
      'llama-3.3-70b-versatile',
      {
        id: 'llama-3.3-70b-versatile',
        provider: 'groq',
        displayName: 'Llama 3.3 70B Versatile (Groq)',
        contextWindow: 128000,
        maxOutputTokens: 8192,
        supportsJson: true,
        supportsVision: false,
        supportsAudio: false,
        supportsStreaming: true,
        latencyTier: 'ultra-low',
        inputCostPerMillionUSD: 0.59,
        outputCostPerMillionUSD: 0.79,
        isDeprecated: false,
      },
    ],
    [
      'llama-3.1-8b-instant',
      {
        id: 'llama-3.1-8b-instant',
        provider: 'groq',
        displayName: 'Llama 3.1 8B Instant (Groq)',
        contextWindow: 128000,
        maxOutputTokens: 8192,
        supportsJson: true,
        supportsVision: false,
        supportsAudio: false,
        supportsStreaming: true,
        latencyTier: 'ultra-low',
        inputCostPerMillionUSD: 0.05,
        outputCostPerMillionUSD: 0.08,
        isDeprecated: false,
      },
    ],
    [
      'mixtral-8x7b-32768',
      {
        id: 'mixtral-8x7b-32768',
        provider: 'groq',
        displayName: 'Mixtral 8x7B (Groq)',
        contextWindow: 32768,
        maxOutputTokens: 4096,
        supportsJson: true,
        supportsVision: false,
        supportsAudio: false,
        supportsStreaming: true,
        latencyTier: 'ultra-low',
        inputCostPerMillionUSD: 0.24,
        outputCostPerMillionUSD: 0.24,
        isDeprecated: false,
      },
    ],

    // OpenAI Models
    [
      'gpt-4o-mini',
      {
        id: 'gpt-4o-mini',
        provider: 'openai',
        displayName: 'GPT-4o Mini (OpenAI)',
        contextWindow: 128000,
        maxOutputTokens: 16384,
        supportsJson: true,
        supportsVision: true,
        supportsAudio: false,
        supportsStreaming: true,
        latencyTier: 'low',
        inputCostPerMillionUSD: 0.15,
        outputCostPerMillionUSD: 0.6,
        isDeprecated: false,
      },
    ],
    [
      'gpt-4o',
      {
        id: 'gpt-4o',
        provider: 'openai',
        displayName: 'GPT-4o Omnimodal (OpenAI)',
        contextWindow: 128000,
        maxOutputTokens: 16384,
        supportsJson: true,
        supportsVision: true,
        supportsAudio: true,
        supportsStreaming: true,
        latencyTier: 'medium',
        inputCostPerMillionUSD: 2.5,
        outputCostPerMillionUSD: 10.0,
        isDeprecated: false,
      },
    ],

    // Anthropic Claude Models
    [
      'claude-3-5-sonnet-20241022',
      {
        id: 'claude-3-5-sonnet-20241022',
        provider: 'anthropic',
        displayName: 'Claude 3.5 Sonnet (Anthropic)',
        contextWindow: 200000,
        maxOutputTokens: 8192,
        supportsJson: true,
        supportsVision: true,
        supportsAudio: false,
        supportsStreaming: true,
        latencyTier: 'medium',
        inputCostPerMillionUSD: 3.0,
        outputCostPerMillionUSD: 15.0,
        isDeprecated: false,
      },
    ],
    [
      'claude-3-5-haiku-20241022',
      {
        id: 'claude-3-5-haiku-20241022',
        provider: 'anthropic',
        displayName: 'Claude 3.5 Haiku (Anthropic)',
        contextWindow: 200000,
        maxOutputTokens: 8192,
        supportsJson: true,
        supportsVision: false,
        supportsAudio: false,
        supportsStreaming: true,
        latencyTier: 'low',
        inputCostPerMillionUSD: 0.8,
        outputCostPerMillionUSD: 4.0,
        isDeprecated: false,
      },
    ],

    // Offline Pedagogical Rule Engine
    [
      'pedagogical-rules-v2',
      {
        id: 'pedagogical-rules-v2',
        provider: 'rule-engine',
        displayName: 'Learnova Rule Engine (Deterministic)',
        contextWindow: 32000,
        maxOutputTokens: 4096,
        supportsJson: true,
        supportsVision: false,
        supportsAudio: false,
        supportsStreaming: false,
        latencyTier: 'ultra-low',
        inputCostPerMillionUSD: 0,
        outputCostPerMillionUSD: 0,
        isDeprecated: false,
      },
    ],
  ]);

  static getModel(modelId: string): ModelCapability | undefined {
    return this.models.get(modelId);
  }

  static getModelsByProvider(provider: string): ModelCapability[] {
    return Array.from(this.models.values()).filter((m) => m.provider === provider && !m.isDeprecated);
  }

  static getAllActiveModels(): ModelCapability[] {
    return Array.from(this.models.values()).filter((m) => !m.isDeprecated);
  }

  static getDefaultModelForProvider(provider: string): string {
    switch (provider) {
      case 'groq':
        return 'llama-3.3-70b-versatile';
      case 'openai':
        return 'gpt-4o-mini';
      case 'anthropic':
        return 'claude-3-5-haiku-20241022';
      default:
        return 'pedagogical-rules-v2';
    }
  }
}
