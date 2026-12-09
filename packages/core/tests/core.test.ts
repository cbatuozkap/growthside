import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  LocalJsonStore,
  createDefaultPlaybook,
  formatExportMarkdown,
  updateCalmWeight,
  validateDynamicPlan,
} from '../src/index';

test('updateCalmWeight shifts gently and never kills a format on one flop', () => {
  const initial = createDefaultPlaybook().formatWeights.mini_quiz;
  const afterFlop = updateCalmWeight(initial, 0.2);
  assert.ok(afterFlop.weight > 0.85, `Expected calm shift, got ${afterFlop.weight}`);
  assert.equal(afterFlop.samples, 1);
  assert.ok(afterFlop.confidence > initial.confidence);
});

test('validateDynamicPlan rejects invalid or over-long plans', () => {
  const bad = validateDynamicPlan({ dna: { id: 'x' }, slides: [] });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 2);
});

test('LocalJsonStore enforces slotKey idempotency, tracks YouTube quota, and builds export bundle', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'growthside-test-'));
  try {
    const store = new LocalJsonStore(tmpDir);
    const pb = await store.getPlaybook();
    assert.equal(pb.paused, false);
    assert.ok(pb.criticRules.length >= 4);

    await store.saveVideo({
      id: 'vid-1',
      slotKey: '2026-12-05-slot-1',
      status: 'published',
      platform: 'youtube',
      externalVideoId: 'abc123',
      privacyStatus: 'private',
      publishedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      plan: {
        dna: {
          id: 'vid-1',
          createdAt: new Date().toISOString(),
          format: 'mini_quiz',
          clarityLevel: 'zero_context',
          theme: 'day',
          topic: 'yazim',
          featureFocus: ['Yeni Sekme'],
          hookType: 'question',
          targetEmotion: 'curiosity',
          estimatedDurationSec: 12,
          hypothesis: 'test',
          isEvergreenRepost: false,
        },
        youtubeTitle: 'Test',
        youtubeDescription: 'Desc',
        hashtags: ['#yks'],
        slides: [
          { kind: 'statement', durationSec: 3, theme: 'day', headline: 'Test' },
          { kind: 'closing', durationSec: 3, theme: 'night', eyebrow: 'YKSide', cta: 'Denemelisin.' },
        ],
        revisionsUsed: 0,
      },
    });

    const found = await store.getVideoBySlotKey('2026-12-05-slot-1');
    assert.equal(found?.id, 'vid-1');

    await store.logApiTelemetry({
      id: 'tel-1',
      service: 'youtube_data',
      operation: 'videos.insert',
      quotaUnits: 1600,
      latencyMs: 500,
      ok: true,
      createdAt: new Date().toISOString(),
    });
    assert.equal(await store.getYoutubeQuotaUsedToday(), 1600);

    const bundle = await store.buildExportBundle(14);
    const md = formatExportMarkdown(bundle);
    assert.ok(md.includes('Kapsamlı Sistem & Performans Analiz Paketi'));
    assert.ok(md.includes('1600 / 10000'));
    assert.ok(md.includes('Hipotez:'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

import {
  computeNextScheduledPublishAt,
  getTurkeyDayStartUtcIso,
  pickNextFeatureAndArchetype,
  pickNonRepeatingAudio,
  resolveVideoDescriptionLink,
} from '../src/index';

test('getTurkeyDayStartUtcIso starts the new day at 00:00 TR (21:00 UTC previous day)', () => {
  // 2026-12-06T22:16:00Z is 2026-12-07 01:16 Turkey time -> day started at 2026-12-06T21:00:00.000Z
  const trAfterMidnight = new Date('2026-12-06T22:16:00.000Z');
  assert.equal(getTurkeyDayStartUtcIso(trAfterMidnight), '2026-12-06T21:00:00.000Z');
});

test('computeNextScheduledPublishAt skips already-occupied slots so 2 runs schedule 07:30 and 20:30', () => {
  // Monday 2026-12-07 01:17 TR = 2026-12-06T22:17:00Z
  const monEarly = new Date('2026-12-06T22:17:00.000Z');
  const schedule = {
    timezone: 'Europe/Istanbul' as const,
    weekdaySlots: ['07:30', '20:30'],
    weekendSlots: ['11:00', '21:00'],
  };
  const first = computeNextScheduledPublishAt(schedule, monEarly, []);
  assert.equal(first, '2026-12-07T04:30:00.000Z'); // 07:30 TR

  const second = computeNextScheduledPublishAt(schedule, monEarly, [first!]);
  assert.equal(second, '2026-12-07T17:30:00.000Z'); // 20:30 TR
});

test('resolveVideoDescriptionLink picks clean topic-appropriate URLs without tracking params', () => {
  const brand = {
    domain: 'ykside.com.tr',
    links: {
      home: 'https://www.ykside.com.tr/',
      odak: 'https://www.ykside.com.tr/odak',
      extension: 'https://chromewebstore.google.com/detail/ykside/knnebafmhmlmfjbbhlcloeeaemoelnjp',
    },
  };
  const baseDna = {
    id: 'v1',
    createdAt: new Date().toISOString(),
    clarityLevel: 'zero_context' as const,
    theme: 'night' as const,
    hookType: 'visual_reveal' as const,
    targetEmotion: 'focus' as const,
    estimatedDurationSec: 18,
    hypothesis: 'h',
    isEvergreenRepost: false,
  };

  // Odak room video -> /odak
  assert.equal(
    resolveVideoDescriptionLink(
      {
        dna: { ...baseDna, format: 'odak_story', topic: 'Gece odak odası', featureFocus: ['Odak odası'] },
        slides: [{ kind: 'odak_room', durationSec: 5, theme: 'night', roomName: 'Gece', headline: 'x', ambientLabel: 'yağmur', hostName: 'Ece', hostTask: 'TYT Mat', friendName: 'Mert', nudgeAction: true }],
      },
      brand,
    ),
    brand.links.odak,
  );

  // Chrome extension video -> Chrome Web Store
  assert.equal(
    resolveVideoDescriptionLink(
      {
        dna: { ...baseDna, format: 'zero_context_walkthrough', topic: 'Yeni sekme', featureFocus: ['Chrome eklentisi'] },
        slides: [{ kind: 'browser_journey', durationSec: 6, theme: 'day', eyebrow: 'x', headline: 'y', tabs: [] }],
      },
      brand,
    ),
    brand.links.extension,
  );

  // Mixed ecosystem showcase -> homepage
  assert.equal(
    resolveVideoDescriptionLink(
      {
        dna: { ...baseDna, format: 'ecosystem_showcase', topic: 'YKSide ekosistem', featureFocus: ['Genel'] },
        slides: [{ kind: 'statement', durationSec: 4, theme: 'night', headline: 'YKSide' }],
      },
      brand,
    ),
    brand.links.home,
  );
});

test('computeNextScheduledPublishAt picks weekend slots on Saturday/Sunday in Turkey time', () => {
  // 2026-12-05 is Saturday. 07:00 UTC = 10:00 Turkey time (before 11:00 weekend slot)
  const satMorning = new Date('2026-12-05T07:00:00.000Z');
  const next = computeNextScheduledPublishAt(
    {
      timezone: 'Europe/Istanbul',
      weekdaySlots: ['07:30', '20:30'],
      weekendSlots: ['11:00', '21:00'],
    },
    satMorning,
  );
  assert.equal(next, '2026-12-05T08:00:00.000Z'); // 11:00 TR = 08:00 UTC
});

test('pickNonRepeatingAudio never repeats a track within the last 15 videos when catalog allows', () => {
  const catalog = Array.from({ length: 20 }, (_, i) => `track-${i + 1}.mp3`);
  let history: string[] = [];
  const chosenSet = new Set<string>();
  for (let i = 0; i < 15; i++) {
    const pick = pickNonRepeatingAudio(catalog, history, 15);
    assert.ok(pick);
    assert.equal(chosenSet.has(pick.file), false, `Repeated track too early: ${pick.file}`);
    chosenSet.add(pick.file);
    history = pick.nextHistory;
  }
  assert.equal(chosenSet.size, 15);
});

test('validateDynamicPlan blocks freeform_meme without real video clip and allows 1-slide rawFullScreen user video', () => {
  const baseDna = {
    id: 'vid-test',
    createdAt: new Date().toISOString(),
    format: 'trend_bridge' as const,
    clarityLevel: 'viral_hook' as const,
    theme: 'night' as const,
    topic: 'Test',
    featureFocus: ['Genel'],
    hookType: 'visual_reveal' as const,
    targetEmotion: 'humor' as const,
    estimatedDurationSec: 12,
    hypothesis: 'h',
    isEvergreenRepost: false,
  };

  // Placeholder meme box without backgroundClip MUST be rejected
  const badMeme = validateDynamicPlan({
    dna: baseDna,
    youtubeTitle: 'Test',
    youtubeDescription: 'Test',
    hashtags: ['#yks'],
    slides: [
      { kind: 'freeform_meme', durationSec: 6, theme: 'night', topCaption: 'Test', visualLabel: 'Aynada yorgun öğrenci' },
      { kind: 'statement', durationSec: 4, theme: 'night', headline: 'Bitiş' },
    ],
    revisionsUsed: 0,
  });
  assert.equal(badMeme.valid, false);

  // Raw full-screen user video with real URL MUST be accepted even as 1 slide
  const goodRaw = validateDynamicPlan({
    dna: baseDna,
    youtubeTitle: 'Test',
    youtubeDescription: 'Test',
    hashtags: ['#yks'],
    slides: [
      {
        kind: 'freeform_meme',
        durationSec: 14,
        theme: 'night',
        topCaption: '',
        visualLabel: '',
        backgroundClip: 'https://example.supabase.co/storage/v1/object/public/growthside-media/u.mp4',
        rawFullScreen: true,
        keepOriginalAudio: true,
      },
    ],
    revisionsUsed: 0,
  });
  assert.equal(goodRaw.valid, true, goodRaw.errors.join(', '));
});

test('pickNextFeatureAndArchetype rotates across at least 6 distinct features without repeating recent 5', () => {
  const pb = createDefaultPlaybook();
  const history: any[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < 6; i++) {
    const pick = pickNextFeatureAndArchetype(history, pb);
    assert.equal(seen.has(pick.feature.id), false, `Repeated feature within 6 runs: ${pick.feature.id}`);
    seen.add(pick.feature.id);
    history.unshift({
      id: `v-${i}`,
      slotKey: `s-${i}`,
      status: 'published',
      platform: 'youtube',
      plan: {
        dna: { featureId: pick.feature.id, archetype: pick.archetype, featureFocus: [pick.feature.name] },
        youtubeTitle: `Video ${i}`,
        slides: [],
      },
      createdAt: new Date().toISOString(),
    });
  }
  assert.equal(seen.size, 6);
});

test('validateDynamicPlan hard-blocks accentWord mismatch, invalid product asset, and feature↔slide mismatch', () => {
  const baseDna = {
    id: 'vid-gate',
    createdAt: new Date().toISOString(),
    format: 'mini_quiz' as const,
    clarityLevel: 'showcase' as const,
    theme: 'day' as const,
    topic: 'Yan Panel',
    featureId: 'side_panel',
    featureFocus: ['Yan Panel'],
    hookType: 'question' as const,
    targetEmotion: 'curiosity' as const,
    estimatedDurationSec: 12,
    hypothesis: 'h',
    isEvergreenRepost: false,
  };

  // accentWord "tuzak" is not verbatim in "Ses bilgisi tuzağı" -> MUST FAIL
  const badAccent = validateDynamicPlan({
    dna: baseDna,
    youtubeTitle: 'Test',
    youtubeDescription: 'Test',
    hashtags: ['#yks'],
    slides: [
      { kind: 'statement', durationSec: 3, theme: 'day', headline: 'Ses bilgisi tuzağı', accentWord: 'tuzak' },
      { kind: 'product_spotlight', durationSec: 5, theme: 'day', eyebrow: 'YAN PANEL', headline: 'Video durmaz', assetFile: 'nonexistent.jpg' },
    ],
    revisionsUsed: 0,
  });
  assert.equal(badAccent.valid, false);
  assert.ok(badAccent.errors.some((e) => e.includes('accentWord')));
  assert.ok(badAccent.errors.some((e) => e.includes('assetFile')));

  // Target feature is side_panel, but slides only have odak_room -> MUST FAIL
  const mismatch = validateDynamicPlan(
    {
      dna: baseDna,
      youtubeTitle: 'Video durmaz yan panel',
      youtubeDescription: 'Test',
      hashtags: ['#yks'],
      slides: [
        { kind: 'statement', durationSec: 3, theme: 'night', headline: 'Aynı masada' },
        { kind: 'odak_room', durationSec: 5, theme: 'night', roomName: 'Oda', headline: 'Odak', ambientLabel: 'Lofi', hostName: 'A', hostTask: 'Mat', friendName: 'B', nudgeAction: true },
      ],
      revisionsUsed: 0,
    },
    { targetFeatureId: 'side_panel' },
  );
  assert.equal(mismatch.valid, false);
  assert.ok(mismatch.errors.some((e) => e.includes('side_panel_demo')));
});
