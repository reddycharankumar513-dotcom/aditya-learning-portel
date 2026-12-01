import { AIProvider, AICompletionOptions, AICompletionResult } from './AIProvider.js';
import { AIModelRegistry } from './AIModelRegistry.js';
import { ENV } from '../../config/env.js';

export class GroqProvider implements AIProvider {
  readonly name = 'groq';
  readonly defaultModel = 'llama-3.3-70b-versatile';

  isConfigured(): boolean {
    const key = ENV.GROQ_API_KEY || process.env.GROQ_API_KEY;
    return !!key && key.trim().length > 10 && !key.includes('your_groq_api_key');
  }

  async generateStructuredCompletion<T>(
    prompt: string,
    systemPrompt: string,
    options?: AICompletionOptions
  ): Promise<AICompletionResult<T>> {
    const key = (ENV.GROQ_API_KEY || process.env.GROQ_API_KEY || '').trim();
    if (!this.isConfigured() || !key) {
      throw new Error('Groq API key is not configured');
    }

    const model = options?.model || this.defaultModel;
    const maxTokens = options?.maxTokens || 4096;
    const temperature = options?.temperature ?? 0.2;
    const timeoutMs = options?.timeoutMs || 30000;

    const startTime = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          temperature,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content: systemPrompt + '\n\nIMPORTANT: Return a valid JSON object matching requested schema only.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Groq API error (${response.status}): ${errText}`);
      }

      const data: any = await response.json();
      const latencyMs = Date.now() - startTime;
      const rawText = data.choices?.[0]?.message?.content || '{}';

      let parsedData: T;
      try {
        parsedData = JSON.parse(rawText) as T;
      } catch (parseErr) {
        // Simple JSON extractor if text contained markdown fences
        const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || [null, rawText];
        parsedData = JSON.parse(jsonMatch[1] || '{}') as T;
      }

      const promptTokens = data.usage?.prompt_tokens || Math.round(prompt.length / 4);
      const completionTokens = data.usage?.completion_tokens || Math.round(rawText.length / 4);
      const totalTokens = promptTokens + completionTokens;

      const modelMeta = AIModelRegistry.getModel(model);
      const inCost = (modelMeta?.inputCostPerMillionUSD || 0.59) / 1000000;
      const outCost = (modelMeta?.outputCostPerMillionUSD || 0.79) / 1000000;
      const estimatedCostUSD = promptTokens * inCost + completionTokens * outCost;

      return {
        success: true,
        data: parsedData,
        rawText,
        provider: this.name,
        model,
        promptTokens,
        completionTokens,
        totalTokens,
        latencyMs,
        estimatedCostUSD,
      };
    } catch (err: any) {
      clearTimeout(timeoutId);
      if (err.name === 'AbortError') {
        throw new Error(`Groq API request timed out after ${timeoutMs}ms`);
      }
      throw err;
    }
  }
}
