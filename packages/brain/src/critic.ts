import {
  type BrandConfig,
  type CriticReport,
  type CriticRule,
  type DynamicVideoPlan,
  validateDynamicPlan,
} from '@growthside/core';
import { type LLMProvider, parseJsonSafe } from './llm';

const EMOJI_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

export function runDeterministicChecks(plan: DynamicVideoPlan, brand: BrandConfig): string[] {
  const validation = validateDynamicPlan(plan);
  const violations = [...validation.errors];

  const allText = [
    plan.youtubeTitle,
    plan.youtubeDescription,
    ...plan.slides.map((s) => JSON.stringify(s)),
  ].join(' ');
  const lower = allText.toLocaleLowerCase('tr-TR');

  for (const banned of brand.voice.bannedPatterns) {
    if (lower.includes(banned.toLocaleLowerCase('tr-TR'))) {
      violations.push(`Yasaklı klişe kalıp tespit edildi: "${banned}"`);
    }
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
): Promise<CriticReport> {
  const ruleViolations = runDeterministicChecks(plan, brand);
  const activeRules = criticRules.filter((r) => r.enabled);

  const systemPrompt = `Sen 18 yaşında, günde 100 tane YouTube Shorts kaydıran, reklam ve yapay zeka kokusunu 1 saniyede alan ACIMASIZ bir YKS öğrencisi ve kreatif editörsün.

YKSide Dil Anayasası:
- İlkeler: ${brand.voice.principles.join(' | ')}
- Gerçek referans cümleler: ${brand.voice.referenceLines.join(' / ')}

Aktif Editör Kuralları (Kullanıcı panelden bu kuralları yönetir):
${activeRules.map((r) => `- [${r.severity.toUpperCase()}] ${r.label}: ${r.rule}`).join('\n')}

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
  const s = parsed.scores;
  const minScore = Math.min(s.naturalness, s.hookPower, s.clarity, s.brandFit);
  const approved =
    ruleViolations.length === 0 && !parsed.aiSlopDetected && minScore >= 7.5;

  return {
    ...parsed,
    ruleViolations,
    approved,
  };
}
