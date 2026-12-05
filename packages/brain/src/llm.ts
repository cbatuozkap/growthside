import type { StateStore } from '@growthside/core';

export interface LLMGenerateOptions {
  operation: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  jsonMode?: boolean;
}

export interface LLMProvider {
  name: string;
  generate(options: LLMGenerateOptions): Promise<string>;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class GeminiProvider implements LLMProvider {
  name = 'gemini';
  private apiKey: string;
  private model: string;
  private store?: StateStore;

  constructor(apiKey: string, model = 'gemini-2.5-flash', store?: StateStore) {
    this.apiKey = apiKey;
    this.model = model;
    this.store = store;
  }

  async generate(options: LLMGenerateOptions): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: options.systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: options.userPrompt }] }],
      generationConfig: {
        temperature: options.temperature ?? 0.7,
        ...(options.jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    };

    const maxAttempts = 3;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const startedAt = Date.now();
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        if (!res.ok) {
          const errText = await res.text();
          const retryable = res.status === 429 || res.status >= 500;
          await this.store?.logApiTelemetry({
            id: `tel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            service: 'gemini',
            operation: options.operation,
            model: this.model,
            latencyMs: Date.now() - startedAt,
            ok: false,
            errorMessage: `HTTP ${res.status}: ${errText.slice(0, 200)}`,
            createdAt: new Date().toISOString(),
          });
          if (retryable && attempt < maxAttempts) {
            await sleep(1200 * 2 ** (attempt - 1));
            continue;
          }
          throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 300)}`);
        }

        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error('Gemini API returned empty text.');

        await this.store?.logApiTelemetry({
          id: `tel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          service: 'gemini',
          operation: options.operation,
          model: this.model,
          promptTokens: data.usageMetadata?.promptTokenCount,
          outputTokens: data.usageMetadata?.candidatesTokenCount,
          latencyMs: Date.now() - startedAt,
          ok: true,
          createdAt: new Date().toISOString(),
        });

        return text;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt < maxAttempts) {
          await sleep(1200 * 2 ** (attempt - 1));
          continue;
        }
      }
    }

    throw lastError ?? new Error('Gemini API failed after retries.');
  }
}

export function createLLMProvider(store?: StateStore): LLMProvider {
  const provider = (process.env.LLM_PROVIDER || 'gemini').toLowerCase();
  if (provider === 'gemini') {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error('GEMINI_API_KEY is missing. Set it in .env or GitHub Secrets.');
    }
    return new GeminiProvider(key, process.env.GEMINI_MODEL || 'gemini-2.5-flash', store);
  }
  throw new Error(`Unsupported LLM_PROVIDER: ${provider}`);
}

export function parseJsonSafe<T>(raw: string): T {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(cleaned) as T;
}
