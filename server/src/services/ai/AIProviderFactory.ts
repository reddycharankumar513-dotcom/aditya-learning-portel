import { AIProvider } from './AIProvider.js';
import { AnthropicProvider } from './AnthropicProvider.js';
import { ClaudeProvider } from './ClaudeProvider.js';
import { OpenAIProvider } from './OpenAIProvider.js';
import { GroqProvider } from './GroqProvider.js';
import { GeminiProvider } from './GeminiProvider.js';
import { RuleEngineProvider } from './RuleEngineProvider.js';

export class AIProviderFactory {
  private static providers: Map<string, AIProvider> = new Map<string, AIProvider>([
    ['groq', new GroqProvider()],
    ['openai', new OpenAIProvider()],
    ['anthropic', new AnthropicProvider()],
    ['claude', new ClaudeProvider()],
    ['gemini', new GeminiProvider()],
    ['rule-engine', new RuleEngineProvider()],
  ]);

  /**
   * Get provider by exact name
   */
  static getProvider(name: string): AIProvider | undefined {
    return this.providers.get(name.toLowerCase());
  }

  /**
   * Get all registered providers
   */
  static getAllProviders(): Map<string, AIProvider> {
    return this.providers;
  }

  /**
   * Get the primary configured AI provider
   */
  static getPrimaryProvider(): AIProvider {
    const forced = (process.env.AI_PROVIDER || '').toLowerCase();
    if (forced && this.providers.has(forced)) {
      const p = this.providers.get(forced)!;
      if (p.isConfigured()) return p;
    }

    // Auto-discovery order: Groq -> OpenAI -> Anthropic -> Gemini -> RuleEngine
    const groq = this.providers.get('groq')!;
    if (groq.isConfigured()) return groq;

    const openai = this.providers.get('openai')!;
    if (openai.isConfigured()) return openai;

    const anthropic = this.providers.get('anthropic')!;
    if (anthropic.isConfigured()) return anthropic;

    const gemini = this.providers.get('gemini')!;
    if (gemini.isConfigured()) return gemini;

    return this.providers.get('rule-engine')!;
  }

  /**
   * Get all fallback providers in order of preference
   */
  static getFallbackProviders(excludeName: string): AIProvider[] {
    const list: AIProvider[] = [];
    const order = ['groq', 'openai', 'anthropic', 'gemini', 'rule-engine'];

    for (const name of order) {
      if (name === excludeName) continue;
      const p = this.providers.get(name);
      if (p && p.isConfigured()) {
        list.push(p);
      }
    }

    // Ensure rule-engine is always present at the tail
    if (!list.some((p) => p.name === 'rule-engine')) {
      list.push(this.providers.get('rule-engine')!);
    }

    return list;
  }
}
