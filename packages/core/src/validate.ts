import type { DynamicSlide, DynamicVideoPlan } from './types';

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
  'freeform_meme',
  'closing',
]);

export function validateDynamicPlan(input: unknown): ValidationResult {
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

  if (!Array.isArray(plan.slides) || plan.slides.length < 2) {
    errors.push('slides must be an array with at least 2 slides.');
  } else {
    let totalSec = 0;
    plan.slides.forEach((slide: DynamicSlide, idx: number) => {
      if (!slide || !VALID_SLIDE_KINDS.has(slide.kind)) {
        errors.push(`slides[${idx}] has invalid kind.`);
        return;
      }
      if (typeof slide.durationSec !== 'number' || slide.durationSec < 1 || slide.durationSec > 20) {
        errors.push(`slides[${idx}].durationSec must be between 1 and 20.`);
      } else {
        totalSec += slide.durationSec;
      }
      if (slide.theme !== 'day' && slide.theme !== 'night') {
        errors.push(`slides[${idx}].theme must be "day" or "night".`);
      }
      if (slide.kind === 'statement' && (!slide.headline || slide.headline.length > 140)) {
        errors.push(`slides[${idx}] statement headline missing or too long.`);
      }
      if (slide.kind === 'browser_journey' && (!Array.isArray(slide.tabs) || slide.tabs.length < 2)) {
        errors.push(`slides[${idx}] browser_journey requires at least 2 tabs.`);
      }
    });

    if (totalSec < 5 || totalSec > 58) {
      errors.push(`Total video duration (${totalSec.toFixed(1)}s) must be between 5s and 58s.`);
    }
  }

  return { valid: errors.length === 0, errors };
}
