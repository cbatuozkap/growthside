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

/** Models tried in order when the primary model is overloaded (503) or rate limited (429). */
const DEFAULT_FALLBACK_MODELS = ['gemini-2.5-flash-lite', 'gemini-2.0-flash'];

export class GeminiProvider implements LLMProvider {
  name = 'gemini';
  private apiKey: string;
  private model: string;
  private store?: StateStore;
  private fallbackModels: string[];

  constructor(
    apiKey: string,
    model = 'gemini-2.5-flash',
    store?: StateStore,
    fallbackModels: string[] = DEFAULT_FALLBACK_MODELS,
  ) {
    this.apiKey = apiKey;
    this.model = model;
    this.store = store;
    this.fallbackModels = fallbackModels.filter((m) => m !== model);
  }

  async generate(options: LLMGenerateOptions): Promise<string> {
    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: options.systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: options.userPrompt }] }],
      generationConfig: {
        temperature: options.temperature ?? 0.7,
        ...(options.jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    };

    // Primary model gets patient retries (evening peak load makes 503 common),
    // then each fallback model gets a couple of tries. A run only fails if ALL of them fail.
    const plan: Array<{ model: string; attempts: number }> = [
      { model: this.model, attempts: 5 },
      ...this.fallbackModels.map((m) => ({ model: m, attempts: 2 })),
    ];
    const errors: string[] = [];

    for (const { model, attempts } of plan) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.apiKey}`;
      for (let attempt = 1; attempt <= attempts; attempt++) {
        const startedAt = Date.now();
        try {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });

          if (!res.ok) {
            const errText = await res.text();
            await this.store?.logApiTelemetry({
              id: `tel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              service: 'gemini',
              operation: options.operation,
              model,
              latencyMs: Date.now() - startedAt,
              ok: false,
              errorMessage: `HTTP ${res.status}: ${errText.slice(0, 200)}`,
              createdAt: new Date().toISOString(),
            });
            errors.push(`${model} HTTP ${res.status}: ${errText.slice(0, 120)}`);
            // 404 = model unavailable for this key: skip straight to next model
            if (res.status === 404 || res.status === 400 || res.status === 403) break;
            await sleep(Math.min(4000 * 2 ** (attempt - 1), 30000));
            continue;
          }

          const data = (await res.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
          };
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!text) {
            errors.push(`${model}: empty response`);
            await sleep(2000);
            continue;
          }
          if (options.jsonMode) {
            // Broken / truncated JSON is a retryable failure, not a run-killer.
            try {
              JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
            } catch {
              errors.push(`${model}: invalid JSON`);
              continue;
            }
          }

          await this.store?.logApiTelemetry({
            id: `tel-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            service: 'gemini',
            operation: options.operation,
            model,
            promptTokens: data.usageMetadata?.promptTokenCount,
            outputTokens: data.usageMetadata?.candidatesTokenCount,
            latencyMs: Date.now() - startedAt,
            ok: true,
            createdAt: new Date().toISOString(),
          });

          return text;
        } catch (err) {
          errors.push(`${model}: ${err instanceof Error ? err.message : String(err)}`);
          await sleep(Math.min(4000 * 2 ** (attempt - 1), 30000));
        }
      }
    }

    throw new Error(`Gemini tüm modellerde başarısız: ${errors.slice(-4).join(' | ')}`);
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
