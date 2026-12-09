import {
  type BrandConfig,
  type CriticReport,
  type CriticRule,
  type DynamicVideoPlan,
  type UserVideoFeedback,
  type VideoRecord,
  validateDynamicPlan,
} from '@growthside/core';
import { type LLMProvider, parseJsonSafe } from './llm';

const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;
const OUTDATED_YEAR_REGEX = /#(yks|tayfa)202[456]\b/i;
const OVERUSED_CLICHES = [
  'gececi tayfa',
  'gel odaya',
  'açtım odayı',
  'denetim net',
  'yalnız çalışmak bitti',
  'boş sekme açmayı bırak',
];

export function runDeterministicChecks(
  plan: DynamicVideoPlan,
  brand: BrandConfig,
  options: { recentVideos?: VideoRecord[]; targetFeatureId?: string } = {},
): string[] {
  const validation = validateDynamicPlan(plan, options);
  const violations = [...validation.errors];

  const allText = [
    plan.youtubeTitle,
    plan.youtubeDescription,
    ...(plan.hashtags || []),
    ...plan.slides.map((s) => JSON.stringify(s)),
  ].join(' ');
  const lower = allText.toLocaleLowerCase('tr-TR');

  for (const banned of brand.voice.bannedPatterns) {
    if (lower.includes(banned.toLocaleLowerCase('tr-TR'))) {
      violations.push(`Yasaklı klişe kalıp tespit edildi: "${banned}"`);
    }
  }

  for (const cliche of OVERUSED_CLICHES) {
    if (lower.includes(cliche)) {
      violations.push(`Tekrarlanan / garip ifade tespit edildi: "${cliche}"`);
    }
  }

  if (OUTDATED_YEAR_REGEX.test(allText)) {
    violations.push(
      'Eski yıl etiketi (#yks2024/#yks2025/#tayfa2024 vb.) yasak. Güncel yıl YKS 2027 (#yks2027 veya #yks).',
    );
  }

  const emojis = allText.match(EMOJI_REGEX) || [];
  if (emojis.length > 2) {
    violations.push(`Gereksiz emoji kullanımı (${emojis.length} adet). En fazla 0-2 olmalı.`);
  }

  return violations;
}

export async function reviewWithRuthlessCritic(
  plan: DynamicVideoPlan,
  brand: BrandConfig,
  criticRules: CriticRule[],
  llm: LLMProvider,
  recentVideos: VideoRecord[] = [],
  userFeedback: UserVideoFeedback[] = [],
  targetFeatureId?: string,
): Promise<CriticReport> {
  const ruleViolations = runDeterministicChecks(plan, brand, {
    recentVideos,
    targetFeatureId,
  });

  // Fail fast in code BEFORE spending an LLM Critic call if hard code rules failed!
  if (ruleViolations.length > 0) {
    return {
      approved: false,
      aiSlopDetected: false,
      ruleViolations,
      scores: { naturalness: 5, hookPower: 5, clarity: 5, brandFit: 5 },
      issues: ruleViolations,
      concreteFixes: ruleViolations.map((v) => `Kural ihlalini gider: ${v}`),
      verdict: `Kod kalite kapısından geçemedi (${ruleViolations.length} ihlal).`,
    };
  }

  const activeRules = criticRules.filter((r) => r.enabled);
  const recentSummary =
    recentVideos.length > 0
      ? recentVideos
          .slice(0, 12)
          .map(
            (v) =>
              `- "${v.plan.youtubeTitle}" (${v.plan.dna.featureId || v.plan.dna.topic} | sahneler: ${v.plan.slides.map((s) => s.kind).join('>')})`,
          )
          .join('\n')
      : '(henüz önceki video yok)';

  const feedbackBlock =
    userFeedback.length > 0
      ? userFeedback
          .slice(0, 10)
          .map(
            (fb) =>
              `- [${fb.rating === 'good' ? 'KURUCU BEĞENDİ' : 'KURUCU REDDETTİ'}] "${fb.title}" → Sebep: ${fb.reasons.join(', ')}${fb.note ? ` (${fb.note})` : ''}`,
          )
          .join('\n')
      : '(henüz kurucu puanlaması yok)';

  const systemPrompt = `Sen onaylamak için değil, KUSUR BULUP REDDETMEK için orada olan acımasız bir kreatif direktörsün.
Sıradan veya ortalama bir plana ASLA 8-9 verme (ortalama=6, vasat=4, gerçekten özgün ve hatasız=8+).

YKSide Gerçek Marka Sesi (ykside.com.tr):
- Sakin, zeki, hafif ironik, öğrenciyle göz hizasında "sen" dili.
- Gerçek örnekler: "evet, biliyoruz." | "Video bi yana, YKSide bi yana." | "Yanlışın kaybolmaz." | "Denemelisin."

Aktif Editör Kuralları:
${activeRules.map((r) => `- [${r.severity.toUpperCase()}] ${r.label}: ${r.rule}`).join('\n')}

KURUCUNUN GERÇEK KALİTE GERİ BİLDİRİMLERİ (Bunu zevk pusulası olarak kullan!):
${feedbackBlock}

SON 12 VİDEO:
${recentSummary}

REDDETME KRİTERLERİ:
1. BAŞLIK ↔ SAHNE UYUMU: Başlıkta vaat edilen özellik/konu sahnelerde birebir gösterilmiyorsa REDDET.
2. TÜRKÇE DOĞALLIK & BİLGİ DOĞRULUĞU: Yapay çeviri Türkçesi, yanlış YKS/TDK bilgisi veya alakasız slogan varsa REDDET.
3. ŞABLON TEKRARI: Son 12 videonun benzeri veya sıradan bir anlatımsa REDDET.
4. ÜRÜN GERÇEKLİĞİ: İzleyen kişi 15 saniyede YKSide'ın gerçekte ne yaptığını somut görüyor mu? Görmüyorsa REDDET.

Sadece geçerli JSON döndür:
{
  "aiSlopDetected": boolean,
  "scores": {
    "naturalness": number (0-10),
    "hookPower": number (0-10),
    "clarity": number (0-10),
    "brandFit": number (0-10)
  },
  "issues": ["somut sorun 1"],
  "concreteFixes": ["hangi cümle/sahne nasıl düzeltilmeli"],
  "verdict": "1-2 cümlelik dürüst karar"
}`;

  const raw = await llm.generate({
    operation: 'critic_review',
    systemPrompt,
    userPrompt: `Denetlenecek video planı:\n${JSON.stringify(plan, null, 2)}`,
    temperature: 0.25,
    jsonMode: true,
  });

  const parsed = parseJsonSafe<Omit<CriticReport, 'approved' | 'ruleViolations'>>(raw);
  const s = parsed.scores ?? { naturalness: 0, hookPower: 0, clarity: 0, brandFit: 0 };
  const minScore = Math.min(
    Number(s.naturalness) || 0,
    Number(s.hookPower) || 0,
    Number(s.clarity) || 0,
    Number(s.brandFit) || 0,
  );
  parsed.scores = s;
  parsed.issues = parsed.issues ?? [];
  parsed.concreteFixes = parsed.concreteFixes ?? [];
  const approved =
    ruleViolations.length === 0 &&
    !parsed.aiSlopDetected &&
    minScore >= 7 &&
    (Number(s.naturalness) + Number(s.hookPower) + Number(s.clarity) + Number(s.brandFit)) / 4 >= 7.5;

  return {
    ...parsed,
    ruleViolations,
    approved,
  };
}
