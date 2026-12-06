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
  pickNonRepeatingAudio,
} from '../src/index';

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
