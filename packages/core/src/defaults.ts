import type {
  ClarityLevel,
  CriticRule,
  FormatFamily,
  PlaybookState,
  WeightedSignal,
} from './types';

function initSignal(): WeightedSignal {
  return {
    weight: 1.0,
    confidence: 0.1,
    samples: 0,
    lastUpdated: new Date().toISOString(),
  };
}

export const DEFAULT_CRITIC_RULES: CriticRule[] = [
  {
    id: 'no-ai-slop',
    label: 'Yapay Dil Yasak',
    rule: 'Ucuz motivasyon, sahte heyecan ("harika!", "kaçırma!", "devrim!"), yapay çeviri Türkçesi veya reklam kokusu varsa kesinlikle RED ver.',
    enabled: true,
    severity: 'hard',
  },
  {
    id: 'show-dont-tell',
    label: 'Anlatma, Göster (Az Yazı)',
    rule: 'Ekranda kimse uzun paragraf veya kuru 01/02/03 madde listesi okumaz. Sahne başına 3-7 kelimelik keskin başlıklar ve etkileşimli sahne aksiyonu (browser_journey, quiz gibi) tercih et.',
    enabled: true,
    severity: 'hard',
  },
  {
    id: 'zero-context-clarity',
    label: 'Sıfırdan Anlaşılırlık',
    rule: 'clarityLevel "zero_context" ise YKSide\'ı hayatında ilk kez gören biri günlük kullanımda ne olacağını 3 saniyede net anlamalı.',
    enabled: true,
    severity: 'hard',
  },
  {
    id: 'instant-hook',
    label: 'İlk 2 Saniye Kancası',
    rule: 'İlk sahnede logo/intro olmasın; doğrudan öğrenci derdine, merak uyandıran soruya veya zeki bir gündem/dizi göndermesine girsin.',
    enabled: true,
    severity: 'soft',
  },
];

export function createDefaultPlaybook(): PlaybookState {
  return {
    paused: false,
    autonomyMode: 'approval_required',
    dailyPostTarget: 2,
    maxDailyVideos: 4,
    exploreRatio: 0.3,
    formatWeights: {
      text_motion: initSignal(),
      mini_quiz: initSignal(),
      zero_context_walkthrough: initSignal(),
      odak_story: initSignal(),
      ecosystem_showcase: initSignal(),
      trend_bridge: initSignal(),
      sharp_contrast: initSignal(),
    },
    clarityWeights: {
      zero_context: initSignal(),
      showcase: initSignal(),
      viral_hook: initSignal(),
    },
    criticRules: DEFAULT_CRITIC_RULES,
    directives: [],
    scheduleOverrides: [],
    evergreenPool: [
      {
        id: 'ykside-genel-tanitim-v1',
        title: 'YKSide Genel Tanıtım — Chrome Eklentisi + /odak',
        format: 'ecosystem_showcase',
      },
    ],
    learnedNotes: [],
  };
}

export function updateCalmWeight(
  signal: WeightedSignal,
  performanceScore: number,
): WeightedSignal {
  const clampedScore = Math.max(0.4, Math.min(1.8, performanceScore));
  const learningRate = 0.12;
  const nextWeight = Number(
    Math.max(
      0.35,
      Math.min(1.85, signal.weight * (1 - learningRate) + clampedScore * learningRate),
    ).toFixed(3),
  );
  const nextSamples = signal.samples + 1;
  const nextConfidence = Number(
    Math.min(0.95, 1 - Math.exp(-nextSamples / 8)).toFixed(3),
  );

  return {
    weight: nextWeight,
    confidence: nextConfidence,
    samples: nextSamples,
    lastUpdated: new Date().toISOString(),
  };
}

export function pickWeighted<T extends string>(
  weights: Record<T, WeightedSignal>,
  exploreRatio = 0.3,
): T {
  const keys = Object.keys(weights) as T[];
  if (Math.random() < exploreRatio) {
    return keys[Math.floor(Math.random() * keys.length)];
  }
  const total = keys.reduce((acc, k) => acc + weights[k].weight, 0);
  let r = Math.random() * total;
  for (const k of keys) {
    r -= weights[k].weight;
    if (r <= 0) return k;
  }
  return keys[0];
}

export function getActiveDirectiveText(state: PlaybookState): string | null {
  const now = Date.now();
  const active = state.directives.filter(
    (d) => d.active && (!d.expiresAt || new Date(d.expiresAt).getTime() > now),
  );
  if (active.length === 0) return null;
  return active
    .map((d) => {
      const base = `- ${d.instruction}${d.allowFreeformMeme ? ' [SERBEST MEME MODU: Marka şablonuna bağlı kalma, freeform_meme kullanabilirsin]' : ''}`;
      if (!d.referenceBlueprint) return base;
      const bp = d.referenceBlueprint;
      return `${base}\n  Referans Video Analizi (${bp.fileName}): Kanca=${bp.hookMechanic} | Ritim=${bp.pacingSummary} | Şaka=${bp.punchlineTwist} | YKSide Uyarlaması=${bp.yksideAdaptation}`;
    })
    .join('\n');
}

export function getActiveScheduleOverride(state: PlaybookState) {
  const today = new Date().toISOString().slice(0, 10);
  return state.scheduleOverrides.find(
    (o) => o.active && today >= o.startDate && today <= o.endDate,
  );
}

export function pickNextFormatAndClarity(state: PlaybookState): {
  format: FormatFamily;
  clarityLevel: ClarityLevel;
} {
  return {
    format: pickWeighted(state.formatWeights, state.exploreRatio),
    clarityLevel: pickWeighted(state.clarityWeights, state.exploreRatio),
  };
}
