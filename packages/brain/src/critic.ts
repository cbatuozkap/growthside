import {
  type BrandConfig,
  type CriticReport,
  type CriticRule,
  type DynamicVideoPlan,
  type VideoRecord,
  validateDynamicPlan,
} from '@growthside/core';
import { type LLMProvider, parseJsonSafe } from './llm';

const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;
const OUTDATED_YEAR_REGEX = /#(yks|tayfa)202[456]\b/i;
const OVERUSED_CLICHES = ['gececi tayfa', 'gel odaya', 'açtım odayı', 'denetim net'];

export function runDeterministicChecks(plan: DynamicVideoPlan, brand: BrandConfig): string[] {
  const validation = validateDynamicPlan(plan);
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
    violations.push('Eski yıl etiketi (#yks2024/#yks2025/#tayfa2024 vb.) yasak. Güncel yıl YKS 2027 (#yks2027 veya #yks).');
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
): Promise<CriticReport> {
  const ruleViolations = runDeterministicChecks(plan, brand);
  const activeRules = criticRules.filter((r) => r.enabled);
  const recentSummary =
    recentVideos.length > 0
      ? recentVideos
          .slice(0, 12)
          .map((v) => `- "${v.plan.youtubeTitle}" (${v.plan.dna.topic} | sahneler: ${v.plan.slides.map((s) => s.kind).join('>')})`)
          .join('\n')
      : '(henüz önceki video yok)';

  const systemPrompt = `Sen 18 yaşında, günde 100 tane YouTube Shorts kaydıran, reklam, tekrar ve yapay zeka kokusunu 1 saniyede alan ACIMASIZ bir YKS öğrencisi ve kreatif editörsün.

YKSide Dil Anayasası:
- İlkeler: ${brand.voice.principles.join(' | ')}

Aktif Editör Kuralları:
${activeRules.map((r) => `- [${r.severity.toUpperCase()}] ${r.label}: ${r.rule}`).join('\n')}

SON 12 VİDEO (Bunların aynısını, benzer kancasını veya aynı sahne akışını TEKRAR EDİYORSA REDDET):
${recentSummary}

ACIMASIZ DENETİM KONTROLLERİ (Herhangi biri aksıyorsa aiSlopDetected=true veya düşük puan ver):
1. BAŞLIK ↔ SAHNE UYUMU: Başlıkta vaat edilen özellik/konu videonun sahnelerinde gerçekten var mı? (Ör. başlık yan panel deyip videoda sadece odak odası varsa REDDET.)
2. TÜRKÇE MANTIK & DOĞALLIK: "Denetim netleri", "gel odaya geçelim", bağlamsız yapıştırılmış sloganlar veya tuhaf çeviri Türkçe varsa REDDET.
3. TEKRAR KONTROLÜ: Son 12 videodaki başlık/kanca/diyalog/sahne akışını kopyalıyorsa REDDET.
4. GERÇEK İLGİ: 18 yaşında bir YKS öğrencisi ilk 2 saniyede "aa bu gerçekten bana oluyor / merak ettim" der mi, yoksa "yine aynı sıkıcı şablon" deyip kaydırır mı?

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
  "verdict": "1-2 cümlelik net karar"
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
    ruleViolations.length === 0 && !parsed.aiSlopDetected && minScore >= 7.5;

  return {
    ...parsed,
    ruleViolations,
    approved,
  };
}
