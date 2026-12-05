import { NextResponse } from 'next/server';
import type { ReferenceVideoBlueprint } from '@growthside/core';
import { getStore, requireAdmin, safeRoute } from '@/lib/auth';

const MAX_BYTES = 14 * 1024 * 1024; // 14 MB local safe cap (Vercel Hobby caps at ~4.5 MB)
const ALLOWED_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

async function handlePost(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  if (!apiKey) {
    return NextResponse.json({ error: 'GEMINI_API_KEY tanımlı değil.' }, { status: 503 });
  }

  const form = await request.formData();
  const file = form.get('video');
  const note = String(form.get('instruction') || '').trim();
  const allowFreeformMeme = String(form.get('allowFreeformMeme') || 'false') === 'true';

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Bir video dosyası seçmelisin (.mp4 / .webm / .mov).' }, { status: 400 });
  }

  const mimeType = file.type || 'video/mp4';
  if (!ALLOWED_MIME.has(mimeType)) {
    return NextResponse.json(
      { error: `Desteklenmeyen dosya türü: ${mimeType}. MP4, WebM veya MOV yükle.` },
      { status: 400 },
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: 'Video çok büyük (maks 14 MB; canlı Vercel ortamında 4 MB altı önerilir).' },
      { status: 413 },
    );
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const base64 = bytes.toString('base64');
  const store = getStore();
  const startedAt = Date.now();

  const systemPrompt = `Sen YKSide (YKS hazırlık Chrome eklentisi + /odak ortak çalışma odaları) için referans videoları analiz eden yaratıcı yönetmensin.

Görevin:
1. Yüklenen videoyu saniye saniye izle (görsel, metin, ritim, mizah/duygu).
2. Videoyu ASLA birebir kopyalama — sadece TUTAN KANCAYI, RİTMİ ve ŞAKA/ANLATIM MEKANİĞİNİ çıkar.
3. Kullanıcının notuna göre bu mekaniğin YKSide'a özgün, doğal, yapaylıktan uzak uyarlamasını yaz.

Sadece geçerli JSON döndür:
{
  "hookMechanic": "İlk 2 saniyede izleyiciyi ne yakalıyor (1 cümle)",
  "pacingSummary": "Sahne geçiş ritmi ve süresi (1 cümle)",
  "punchlineTwist": "Şaka/dönüş anı nasıl kuruluyor (1 cümle)",
  "yksideAdaptation": "Bunun YKSide için özgün uyarlama planı (2-3 net cümle)"
}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [
          {
            role: 'user',
            parts: [
              { inlineData: { mimeType, data: base64 } },
              {
                text: note
                  ? `Kullanıcı talimatı: ${note}${allowFreeformMeme ? ' (Serbest meme modu: marka tasarımına bağlı kalma)' : ''}`
                  : 'Bu videonun kanca ve mizah mekaniğini analiz edip YKSide için özgün bir uyarlama çıkar.',
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.5,
          responseMimeType: 'application/json',
        },
      }),
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    await store.logApiTelemetry({
      id: `tel-${Date.now()}-remix`,
      service: 'gemini',
      operation: 'reference_video_remix',
      model,
      latencyMs: Date.now() - startedAt,
      ok: false,
      errorMessage: `HTTP ${res.status}`,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json(
      { error: `Video analiz hatası: ${errText.slice(0, 220)}` },
      { status: 502 },
    );
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';

  await store.logApiTelemetry({
    id: `tel-${Date.now()}-remix`,
    service: 'gemini',
    operation: 'reference_video_remix',
    model,
    promptTokens: data.usageMetadata?.promptTokenCount,
    outputTokens: data.usageMetadata?.candidatesTokenCount,
    latencyMs: Date.now() - startedAt,
    ok: true,
    createdAt: new Date().toISOString(),
  });

  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  const parsed = JSON.parse(cleaned) as Omit<ReferenceVideoBlueprint, 'fileName' | 'analyzedAt'>;

  const blueprint: ReferenceVideoBlueprint = {
    fileName: file.name,
    hookMechanic: parsed.hookMechanic || '',
    pacingSummary: parsed.pacingSummary || '',
    punchlineTwist: parsed.punchlineTwist || '',
    yksideAdaptation: parsed.yksideAdaptation || '',
    analyzedAt: new Date().toISOString(),
  };

  const readyPrompt = [
    note || `Referans video uyarlaması (${file.name})`,
    allowFreeformMeme ? '[SERBEST MEME MODU: Marka şablonuna bağlı kalma, freeform_meme kullan]' : '',
    `Kanca: ${blueprint.hookMechanic}`,
    `Ritim: ${blueprint.pacingSummary}`,
    `YKSide Uyarlaması: ${blueprint.yksideAdaptation}`,
  ]
    .filter(Boolean)
    .join(' | ');

  return NextResponse.json({ blueprint, readyPrompt, allowFreeformMeme });
}

export const POST = safeRoute(handlePost);
