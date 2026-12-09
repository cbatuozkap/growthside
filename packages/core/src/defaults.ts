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
    autonomyMode: 'full_auto',
    dailyPostTarget: 2,
    maxDailyVideos: 4,
    exploreRatio: 0.3,
    schedule: {
      timezone: 'Europe/Istanbul',
      weekdaySlots: ['07:30', '20:30'],
      weekendSlots: ['11:00', '21:00'],
    },
    lastUsedAudioIds: [],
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
    feedbackHistory: [],
    pendingQuestions: [],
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

/**
 * Returns the UTC ISO timestamp corresponding to 00:00:00 today in Europe/Istanbul (UTC+3).
 */
export function getTurkeyDayStartUtcIso(now = new Date()): string {
  const TZ_OFFSET_MS = 3 * 3600_000;
  const trRef = new Date(now.getTime() + TZ_OFFSET_MS);
  const trMidnightUtcMs =
    Date.UTC(trRef.getUTCFullYear(), trRef.getUTCMonth(), trRef.getUTCDate(), 0, 0, 0, 0) -
    TZ_OFFSET_MS;
  return new Date(trMidnightUtcMs).toISOString();
}

/**
 * Computes the next upcoming weekday/weekend publish slot in Europe/Istanbul (UTC+3)
 * that is at least 15 minutes ahead of `now` and not already occupied by another scheduled video,
 * formatted as ISO-8601 UTC for YouTube `publishAt`.
 */
export function computeNextScheduledPublishAt(
  schedule: PlaybookState['schedule'],
  now = new Date(),
  alreadyScheduledIsos: string[] = [],
): string | null {
  const TZ_OFFSET_MS = 3 * 3600_000; // Europe/Istanbul is permanently UTC+3
  const minTargetUtcMs = now.getTime() + 15 * 60_000;
  const occupiedMs = alreadyScheduledIsos
    .map((iso) => Date.parse(iso))
    .filter((ms) => !Number.isNaN(ms));

  for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
    const trRef = new Date(now.getTime() + TZ_OFFSET_MS + dayOffset * 86400_000);
    const dayOfWeek = trRef.getUTCDay(); // 0=Sun, 6=Sat
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const rawSlots = isWeekend ? schedule.weekendSlots : schedule.weekdaySlots;
    const sortedSlots = [...rawSlots]
      .filter((s) => /^\d{2}:\d{2}$/.test(s))
      .sort();

    for (const slot of sortedSlots) {
      const [hh, mm] = slot.split(':').map(Number);
      const slotUtcMs =
        Date.UTC(
          trRef.getUTCFullYear(),
          trRef.getUTCMonth(),
          trRef.getUTCDate(),
          hh,
          mm,
          0,
          0,
        ) - TZ_OFFSET_MS;
      const isOccupied = occupiedMs.some((ms) => Math.abs(ms - slotUtcMs) < 10 * 60_000);
      if (slotUtcMs >= minTargetUtcMs && !isOccupied) {
        return new Date(slotUtcMs).toISOString();
      }
    }
  }
  return null;
}

/**
 * Picks an audio file that has NOT been used in the last `noRepeatWindow` videos.
 * Falls back to the least-recently-used file if the catalog is smaller than the window.
 */
export function pickNonRepeatingAudio(
  availableFiles: string[],
  lastUsedAudioIds: string[],
  noRepeatWindow = 15,
): { file: string; nextHistory: string[] } | null {
  if (availableFiles.length === 0) return null;
  const recent = new Set(lastUsedAudioIds.slice(0, noRepeatWindow));
  const fresh = availableFiles.filter((f) => !recent.has(f));

  let chosen: string;
  if (fresh.length > 0) {
    chosen = fresh[Math.floor(Math.random() * fresh.length)];
  } else {
    // Pick least recently used
    chosen = [...availableFiles].sort((a, b) => {
      const ia = lastUsedAudioIds.indexOf(a);
      const ib = lastUsedAudioIds.indexOf(b);
      return (ib === -1 ? 999 : ib) - (ia === -1 ? 999 : ia);
    })[0];
  }

  const nextHistory = [chosen, ...lastUsedAudioIds.filter((x) => x !== chosen)].slice(
    0,
    Math.max(noRepeatWindow, 20),
  );
  return { file: chosen, nextHistory };
}

/**
 * Selects a clean, human-readable official URL for a YouTube Short description
 * based on the video's format, scenes, and featureFocus (no ugly `?src=` tracking params).
 */
export function resolveVideoDescriptionLink(
  plan: Pick<import('./types').DynamicVideoPlan, 'dna' | 'slides'>,
  brand: Pick<import('./types').BrandConfig, 'domain' | 'links'>,
): string {
  const home = brand.links?.home || `https://www.${brand.domain}/`;
  const odak = brand.links?.odak || home;
  const extension = brand.links?.extension || home;

  const slideKinds = new Set(plan.slides.map((s) => s.kind));
  const textSignal = `${plan.dna.topic} ${plan.dna.featureFocus.join(' ')}`.toLocaleLowerCase('tr-TR');

  const hasOdakScene = slideKinds.has('odak_room') || slideKinds.has('whiteboard_sync');
  const hasExtensionScene =
    slideKinds.has('browser_journey') ||
    slideKinds.has('capsule_swipe') ||
    slideKinds.has('side_panel_demo') ||
    slideKinds.has('feature_card');
  const spotlightAsset = plan.slides.find((s) => s.kind === 'product_spotlight');
  const isOdakSpotlight =
    spotlightAsset?.kind === 'product_spotlight' && spotlightAsset.assetFile.includes('odak');
  const isExtSpotlight =
    spotlightAsset?.kind === 'product_spotlight' && !spotlightAsset.assetFile.includes('odak');

  const hasOdakText = /\b(odak|çalışma oda|calisma oda|whiteboard|beyaz tahta|ortak tahta|pomodoro|birlikte çalış|zen modu|40hz)\b/i.test(
    textSignal,
  );
  const hasExtensionText =
    /\b(chrome|eklenti|extension|yeni sekme|newtab|kapsül|kapsul|yan panel|side panel|tarayıcı|tarayici|mantar pano|deneme arşivi|zincir|ilerleme haritası)\b/i.test(
      textSignal,
    );

  // Mixed ecosystem showcase -> clean homepage
  if (plan.dna.format === 'ecosystem_showcase' || (hasOdakScene && hasExtensionScene)) {
    return home;
  }

  // Odak / Focus rooms focused video
  if (
    plan.dna.format === 'odak_story' ||
    ((hasOdakScene || isOdakSpotlight) && !hasExtensionScene && !isExtSpotlight)
  ) {
    return odak;
  }

  // Chrome Extension focused video
  if ((hasExtensionScene || isExtSpotlight) && !hasOdakScene && !isOdakSpotlight) {
    return extension;
  }

  // Fallback to featureFocus/topic keywords when using generic slides (statement/quiz/steps/contrast)
  if (hasOdakText && !hasExtensionText) {
    return odak;
  }
  if (hasExtensionText && !hasOdakText) {
    return extension;
  }

  return home;
}
