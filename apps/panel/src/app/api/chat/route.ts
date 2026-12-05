import { NextResponse } from 'next/server';
import { formatExportMarkdown } from '@growthside/core';
import { getStore, requireAdmin, safeRoute } from '@/lib/auth';

export type ProposedAction =
  | { kind: 'set_paused'; label: string; paused: boolean }
  | { kind: 'set_daily_target'; label: string; dailyPostTarget: number }
  | {
      kind: 'set_autonomy_mode';
      label: string;
      autonomyMode: 'approval_required' | 'hybrid' | 'full_auto';
    }
  | { kind: 'add_directive'; label: string; instruction: string }
  | { kind: 'add_critic_rule'; label: string; ruleLabel: string; rule: string }
  | { kind: 'trigger_video'; label: string; prompt: string }
  | { kind: 'trigger_trends'; label: string };

async function handlePost(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { message, windowDays } = (await request.json()) as {
    message?: string;
    windowDays?: number;
  };
  if (!message || !message.trim()) {
    return NextResponse.json({ error: 'Mesaj boş olamaz.' }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  if (!apiKey) {
    return NextResponse.json({ error: 'GEMINI_API_KEY tanımlı değil.' }, { status: 503 });
  }

  const days = typeof windowDays === 'number' ? windowDays : 14;
  const store = getStore();
  const bundle = await store.buildExportBundle(days);
  const contextMd = formatExportMarkdown(bundle);
  const startedAt = Date.now();

  const systemPrompt = `Sen YKSide'ın büyüme ve tanıtım ortağısın (GrowthSide).
Kurucusuyla Türkçe, kısa, net, yapaylıktan uzak ve somut veriye dayalı konuş.

Sistem Özeti (${days <= 0 ? 'Tüm Arşiv' : `Son ${days} Gün`}):
${contextMd}

Eğer kullanıcı sadece soru soruyorsa "proposedActions" alanını boş liste [] dön.
Eğer kullanıcı somut bir işlem istiyorsa (ör. video üret, direktif ekle, Editör kuralı ekle, günlük video sayısını değiştir, sistemi duraklat/başlat, gündem tara), bunu güvenli tek-tık onay kartı olarak "proposedActions" içine ekle.

Sadece geçerli JSON döndür:
{
  "reply": "Doğal, kısa Türkçe yanıtın",
  "proposedActions": [
    // Desteklenen aksiyon tipleri:
    // { "kind": "trigger_video", "label": "Video Üret: ...", "prompt": "..." }
    // { "kind": "add_directive", "label": "Direktif Ekle: ...", "instruction": "..." }
    // { "kind": "add_critic_rule", "label": "Editör Kuralı Ekle: ...", "ruleLabel": "...", "rule": "..." }
    // { "kind": "set_daily_target", "label": "Günlük Hedefi X Yap", "dailyPostTarget": 1 }
    // { "kind": "set_paused", "label": "Sistemi Duraklat / Başlat", "paused": true }
    // { "kind": "set_autonomy_mode", "label": "Otonomi Modu: ...", "autonomyMode": "hybrid" }
    // { "kind": "trigger_trends", "label": "Gündemi Şimdi Tara" }
  ]
}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: message.trim() }] }],
        generationConfig: {
          temperature: 0.55,
          responseMimeType: 'application/json',
        },
      }),
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    await store.logApiTelemetry({
      id: `tel-${Date.now()}-chat`,
      service: 'gemini',
      operation: 'panel_chat',
      model,
      latencyMs: Date.now() - startedAt,
      ok: false,
      errorMessage: `HTTP ${res.status}`,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ error: `Gemini hatası: ${errText.slice(0, 200)}` }, { status: 502 });
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

  await store.logApiTelemetry({
    id: `tel-${Date.now()}-chat`,
    service: 'gemini',
    operation: 'panel_chat',
    model,
    promptTokens: data.usageMetadata?.promptTokenCount,
    outputTokens: data.usageMetadata?.candidatesTokenCount,
    latencyMs: Date.now() - startedAt,
    ok: true,
    createdAt: new Date().toISOString(),
  });

  try {
    const cleaned = raw
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
    const parsed = JSON.parse(cleaned) as {
      reply?: string;
      proposedActions?: ProposedAction[];
    };
    return NextResponse.json({
      reply: parsed.reply || 'Yanıt alınamadı.',
      proposedActions: Array.isArray(parsed.proposedActions) ? parsed.proposedActions : [],
    });
  } catch {
    return NextResponse.json({ reply: raw || 'Yanıt alınamadı.', proposedActions: [] });
  }
}

export const POST = safeRoute(handlePost);
