import { AVAILABLE_PRODUCT_ASSETS, getFeatureById, titleSimilarity } from './features';
import type { DynamicSlide, DynamicVideoPlan, VideoRecord } from './types';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

const VALID_SLIDE_KINDS = new Set([
  'statement',
  'quiz',
  'steps',
  'browser_journey',
  'odak_room',
  'whiteboard_sync',
  'chat_hook',
  'split_contrast',
  'capsule_swipe',
  'product_spotlight',
  'side_panel_demo',
  'feature_card',
  'freeform_meme',
  'closing',
]);

const VALID_FEATURE_CARD_VARIANTS = new Set([
  'mantar_pano',
  'deneme_arsivi',
  'zincir',
  'progress_map',
]);

export function validateDynamicPlan(
  input: unknown,
  options: { recentVideos?: VideoRecord[]; targetFeatureId?: string } = {},
): ValidationResult {
  const errors: string[] = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Plan must be a non-null JSON object.'] };
  }

  const plan = input as Partial<DynamicVideoPlan>;
  if (!plan.dna || typeof plan.dna !== 'object') {
    errors.push('Missing dna object.');
  } else {
    if (!plan.dna.id || typeof plan.dna.id !== 'string') errors.push('Missing dna.id.');
    if (!plan.dna.topic || typeof plan.dna.topic !== 'string') errors.push('Missing dna.topic.');
    if (!plan.dna.hypothesis || typeof plan.dna.hypothesis !== 'string') {
      errors.push('Missing dna.hypothesis.');
    }
  }

  if (!plan.youtubeTitle || typeof plan.youtubeTitle !== 'string') {
    errors.push('Missing youtubeTitle.');
  }

  const isSingleRawVideo =
    Array.isArray(plan.slides) &&
    plan.slides.length === 1 &&
    plan.slides[0]?.kind === 'freeform_meme' &&
    Boolean(plan.slides[0]?.rawFullScreen) &&
    Boolean(plan.slides[0]?.backgroundClip);

  if (!Array.isArray(plan.slides) || (!isSingleRawVideo && plan.slides.length < 2)) {
    errors.push('slides must be an array with at least 2 slides (or 1 raw full-screen video slide).');
  } else {
    let totalSec = 0;
    plan.slides.forEach((slide: DynamicSlide, idx: number) => {
      if (!slide || !VALID_SLIDE_KINDS.has(slide.kind)) {
        errors.push(`slides[${idx}] has invalid kind.`);
        return;
      }
      const maxSlideDur = slide.kind === 'freeform_meme' && slide.rawFullScreen ? 58 : 20;
      if (typeof slide.durationSec !== 'number' || slide.durationSec < 1 || slide.durationSec > maxSlideDur) {
        errors.push(`slides[${idx}].durationSec must be between 1 and ${maxSlideDur}.`);
      } else {
        totalSec += slide.durationSec;
      }
      if (slide.theme !== 'day' && slide.theme !== 'night') {
        errors.push(`slides[${idx}].theme must be "day" or "night".`);
      }
      if (slide.kind === 'statement') {
        if (!slide.headline || slide.headline.length > 120) {
          errors.push(`slides[${idx}] statement headline missing or too long.`);
        } else if (slide.accentWord && !slide.headline.includes(slide.accentWord)) {
          errors.push(
            `slides[${idx}] accentWord "${slide.accentWord}" does not appear verbatim in headline "${slide.headline}".`,
          );
        }
      }
      if (slide.kind === 'browser_journey' && (!Array.isArray(slide.tabs) || slide.tabs.length < 2)) {
        errors.push(`slides[${idx}] browser_journey requires at least 2 tabs.`);
      }
      if (slide.kind === 'freeform_meme' && !slide.backgroundClip) {
        errors.push(
          `slides[${idx}] freeform_meme requires a real backgroundClip video (never render placeholder text boxes).`,
        );
      }
      if (slide.kind === 'product_spotlight') {
        if (!slide.assetFile || !AVAILABLE_PRODUCT_ASSETS.has(slide.assetFile)) {
          errors.push(
            `slides[${idx}] product_spotlight.assetFile "${slide.assetFile}" is not a valid captured product image.`,
          );
        }
        if (!slide.headline || slide.headline.length > 90) {
          errors.push(`slides[${idx}] product_spotlight headline missing or too long.`);
        }
      }
      if (slide.kind === 'side_panel_demo') {
        if (!slide.question || !slide.optionA || !slide.optionB) {
          errors.push(`slides[${idx}] side_panel_demo requires question, optionA, optionB.`);
        }
      }
      if (slide.kind === 'feature_card') {
        if (!VALID_FEATURE_CARD_VARIANTS.has(slide.featureVariant)) {
          errors.push(`slides[${idx}] feature_card has invalid featureVariant "${slide.featureVariant}".`);
        }
        if (!Array.isArray(slide.items) || slide.items.length < 2) {
          errors.push(`slides[${idx}] feature_card requires at least 2 items.`);
        }
      }
    });

    if (totalSec < 4 || totalSec > 58) {
      errors.push(`Total video duration (${totalSec.toFixed(1)}s) must be between 4s and 58s.`);
    }

    // HARD CODE GATE: Feature-to-Slide Coherence (never promise Yan Panel and show Odak Odası!)
    if (!isSingleRawVideo && options.targetFeatureId) {
      const spec = getFeatureById(options.targetFeatureId);
      if (spec) {
        const usedKinds = new Set(plan.slides.map((s) => s.kind));
        const hasRequired = spec.requiredSlideKinds.some((k) => usedKinds.has(k));
        if (!hasRequired) {
          errors.push(
            `Hedef özellik "${spec.name}" için en az bir [${spec.requiredSlideKinds.join(' veya ')}] sahnesi zorunlu.`,
          );
        }
      }
    }

    // HARD CODE GATE: Anti-repetition against recent videos (slide sequence + title overlap)
    if (!isSingleRawVideo && options.recentVideos && options.recentVideos.length > 0) {
      const seq = plan.slides.map((s) => s.kind).join('>');
      const last3Seqs = options.recentVideos
        .slice(0, 3)
        .map((v) => v.plan.slides.map((s) => s.kind).join('>'));
      if (last3Seqs.includes(seq)) {
        errors.push(`Aynı sahne dizilimi (${seq}) son 3 videoda zaten kullanıldı; farklı akış kur.`);
      }

      if (plan.youtubeTitle) {
        for (const prev of options.recentVideos.slice(0, 12)) {
          const sim = titleSimilarity(plan.youtubeTitle, prev.plan.youtubeTitle);
          if (sim >= 0.48) {
            errors.push(
              `Başlık son videolardan birine fazla benziyor (${Math.round(sim * 100)}%): "${prev.plan.youtubeTitle}".`,
            );
            break;
          }
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
