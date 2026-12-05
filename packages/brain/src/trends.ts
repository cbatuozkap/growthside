import { type BrandConfig, type StateStore, type TrendIdea } from '@growthside/core';
import { type LLMProvider, parseJsonSafe } from './llm';

export async function fetchTurkeyGoogleTrends(store?: StateStore): Promise<string[]> {
  const startedAt = Date.now();
  const url = 'https://trends.google.com/trending/rss?geo=TR';
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'GrowthSide/0.3 (+https://ykside.com.tr)' },
    });
    if (!res.ok) throw new Error(`Google Trends RSS failed (${res.status})`);
    const xml = await res.text();
    const titles: string[] = [];
    const regex = /<item>[\s\S]*?<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/gi;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(xml)) !== null) {
      const title = match[1].trim();
      if (title && !titles.includes(title)) titles.push(title);
    }
    await store?.logApiTelemetry({
      id: `tel-${Date.now()}-tr`,
      service: 'google_trends',
      operation: 'fetch_tr_rss',
      latencyMs: Date.now() - startedAt,
      ok: true,
      createdAt: new Date().toISOString(),
    });
    return titles.slice(0, 20);
  } catch (err) {
    await store?.logApiTelemetry({
      id: `tel-${Date.now()}-tr`,
      service: 'google_trends',
      operation: 'fetch_tr_rss',
      latencyMs: Date.now() - startedAt,
      ok: false,
      errorMessage: err instanceof Error ? err.message : String(err),
      createdAt: new Date().toISOString(),
    });
    throw err;
  }
}

export async function scanTrendsAndPropose(
  brand: BrandConfig,
  store: StateStore,
  llm: LLMProvider,
  extraManualTrends: string[] = [],
): Promise<TrendIdea[]> {
  let rawTrends: string[] = [];
  try {
    rawTrends = await fetchTurkeyGoogleTrends(store);
  } catch (err) {
    console.warn('Google Trends RSS erişilemedi:', err);
  }

  const combined = [...extraManualTrends, ...rawTrends].slice(0, 22);
  if (combined.length === 0) return [];

  const systemPrompt = `Sen YKSide (YKS hazırlık Chrome eklentisi + /odak ortak çalışma odaları) için Türkiye gündemini tarayan zeki bir içerik stratejistisin.
1. Siyaset, felaket, ölüm, trajedi, kaza, şiddet veya hassas konuları KESİNLİKLE ele.
2. Hafif, eğlenceli, kültürel, dizi/film, spor, teknoloji veya öğrenci gündemlerinden YKSide'a ZEKİCE ve ZORLAMA OLMADAN bağlanabilecek en fazla 3 tanesini seç.
3. Doğal bağlanan yoksa boş liste dön.

Sadece geçerli JSON döndür:
{
  "ideas": [
    {
      "rawTrend": "başlık",
      "category": "turkey_general" | "yks_student",
      "bridgeAngle": "YKSide bağlantısı (1-2 cümle)",
      "sampleHook": "İlk 2 saniye kancası",
      "suggestedFormat": "trend_bridge" | "text_motion" | "sharp_contrast" | "odak_story",
      "criticApproved": boolean,
      "criticNote": "1 kısa cümle"
    }
  ]
}`;

  const raw = await llm.generate({
    operation: 'scan_trends',
    systemPrompt,
    userPrompt: `Bugünün Türkiye gündem başlıkları:\n${combined.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\nReferans dil: ${brand.voice.referenceLines.join(' | ')}`,
    temperature: 0.55,
    jsonMode: true,
  });

  const parsed = parseJsonSafe<{
    ideas: Array<Omit<TrendIdea, 'id' | 'status' | 'discoveredAt'>>;
  }>(raw);

  const now = new Date().toISOString();
  const ideas: TrendIdea[] = (parsed.ideas || [])
    .filter((i) => i.criticApproved)
    .map((idea, idx) => ({
      ...idea,
      id: `trend-${Date.now()}-${idx}`,
      status: 'pending',
      discoveredAt: now,
    }));

  await store.saveTrends(ideas);
  return ideas;
}
