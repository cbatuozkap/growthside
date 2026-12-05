import {
  type StateStore,
  formatExportMarkdown,
} from '@growthside/core';
import { type LLMProvider, parseJsonSafe } from './llm';

const MIN_MATURE_VIDEOS = 5;
const MIN_HOURS_MATURE = 48;
const MIN_VIEWS_MATURE = 30;
const MAX_LEARNED_NOTES = 8;

export interface ReflectionResult {
  ran: boolean;
  reason: string;
  matureVideoCount: number;
  notesCount: number;
}

/**
 * Calm, weekly consolidated learning loop (anti-"salaklaşma" design):
 * 1) Only triggers when >= 5 mature videos (>=48h old, >=30 views) exist (unless forced).
 * 2) Consolidates into at most 8 sharp, non-contradictory living lessons (prunes old/weak ones).
 * 3) Proposes single-variable improvements for winners AND fresh-angle retries for underperformers.
 */
export async function runWeeklyReflection(
  store: StateStore,
  llm: LLMProvider,
  options: { force?: boolean; windowDays?: number } = {},
): Promise<ReflectionResult> {
  const windowDays = options.windowDays ?? 30;
  const bundle = await store.buildExportBundle(windowDays);

  // Pick latest snapshot per video to check maturity
  const latestByVideo = new Map<string, (typeof bundle.metrics)[number]>();
  for (const m of bundle.metrics) {
    if (!latestByVideo.has(m.videoId)) {
      latestByVideo.set(m.videoId, m);
    }
  }

  const matureVideos = bundle.videos.filter((v) => {
    const m = latestByVideo.get(v.id);
    return (
      v.status === 'published' &&
      m !== undefined &&
      m.hoursSincePublish >= MIN_HOURS_MATURE &&
      m.views >= MIN_VIEWS_MATURE
    );
  });

  if (!options.force && matureVideos.length < MIN_MATURE_VIDEOS) {
    return {
      ran: false,
      reason: `Yeterli olgun video yok (${matureVideos.length}/${MIN_MATURE_VIDEOS}). Gürültüye aşırı tepki vermemek için atlandı.`,
      matureVideoCount: matureVideos.length,
      notesCount: bundle.playbook.learnedNotes.length,
    };
  }

  const contextMd = formatExportMarkdown(bundle);

  const systemPrompt = `Sen GrowthSide'ın haftalık bilimsel performans analistisin.
Görevin: Son ${windowDays} günün gerçek verilerine (DNA, izlenme yüzdesi %, beğeni, abone, öğrenci yorumları, site dönüşümleri) bakarak Playbook'taki "Öğrenilen Dersler" defterini KONSOLİDE ETMEK.

KATI KURALLAR (Salaklaşmayı ve çelişkiyi önlemek için):
1. En fazla ${MAX_LEARNED_NOTES} adet net, çelişkisiz, somut ders döndür.
2. Tek bir videonun şanssızlığıyla hiçbir formatı tamamen yasaklama; tutmayan için "farklı kanca/açıyla tekrar test et" öner.
3. Tutan formatlar için tek değişkenli iyileştirme öner (ör. kanca süresini kısalt, açılış cümlesini değiştir).
4. Mevcut derslerden veriyle çelişenleri veya gereksiz tekrarları SİL veya BİRLEŞTİR.
5. Her ders için 0.2 ile 0.95 arası gerçekçi bir güven puanı (confidence) ver.

Sadece geçerli JSON döndür:
{
  "learnedNotes": [
    {
      "note": "1-2 cümlelik somut, aksiyon alınabilir ders",
      "confidence": 0.65
    }
  ],
  "weeklySummary": "Kurucuya 2-3 cümlelik net haftalık özet"
}`;

  const raw = await llm.generate({
    operation: 'weekly_reflection',
    systemPrompt,
    userPrompt: contextMd,
    temperature: 0.3,
    jsonMode: true,
  });

  const parsed = parseJsonSafe<{
    learnedNotes?: Array<{ note: string; confidence: number }>;
    weeklySummary?: string;
  }>(raw);

  const now = new Date().toISOString();
  const consolidated = (parsed.learnedNotes || [])
    .filter((n) => n && typeof n.note === 'string' && n.note.trim().length > 8)
    .slice(0, MAX_LEARNED_NOTES)
    .map((n, idx) => ({
      id: `note-${Date.now()}-${idx}`,
      note: n.note.trim(),
      confidence: Number(Math.max(0.2, Math.min(0.95, Number(n.confidence) || 0.5)).toFixed(2)),
      createdAt: now,
    }));

  const playbook = await store.getPlaybook();
  playbook.learnedNotes = consolidated;
  await store.savePlaybook(playbook);

  return {
    ran: true,
    reason: parsed.weeklySummary || `${consolidated.length} konsolide ders güncellendi.`,
    matureVideoCount: matureVideos.length,
    notesCount: consolidated.length,
  };
}
