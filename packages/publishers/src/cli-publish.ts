import fs from 'node:fs';
import path from 'node:path';
import {
  DATA_DIR,
  REPO_ROOT,
  type DynamicVideoPlan,
  type VideoRecord,
  createStateStore,
  loadBrand,
  loadEnv,
} from '@growthside/core';
import { createYouTubePublisher } from './youtube';

async function main() {
  loadEnv();
  const startedAt = Date.now();
  const store = createStateStore();
  const brand = loadBrand('ykside');
  const playbook = await store.getPlaybook();

  // 1) Pause guard
  if (playbook.paused) {
    await store.logRun({
      id: `run-${Date.now()}`,
      workflow: 'publish',
      status: 'skipped',
      summary: 'Sistem kullanıcı tarafından duraklatılmış (paused=true).',
      durationMs: Date.now() - startedAt,
      createdAt: new Date().toISOString(),
    });
    console.log('Sistem duraklatılmış, çıkılıyor.');
    return;
  }

  // 2) Daily circuit breaker
  const publishedToday = await store.countVideosPublishedToday();
  if (publishedToday >= playbook.maxDailyVideos) {
    await store.logRun({
      id: `run-${Date.now()}`,
      workflow: 'publish',
      status: 'skipped',
      summary: `Günlük tavan doldu (${publishedToday}/${playbook.maxDailyVideos}).`,
      durationMs: Date.now() - startedAt,
      createdAt: new Date().toISOString(),
    });
    console.log('Günlük video tavanına ulaşıldı.');
    return;
  }

  // 3) Idempotent slot key (prevents double-post on cron retry)
  const slotArg = process.argv.find((a) => a.startsWith('--slot='))?.split('=')[1] || '1';
  const slotKey = `${new Date().toISOString().slice(0, 10)}-slot-${slotArg}`;
  const existing = await store.getVideoBySlotKey(slotKey);
  if (existing) {
    await store.logRun({
      id: `run-${Date.now()}`,
      workflow: 'publish',
      status: 'skipped',
      summary: `Slot ${slotKey} zaten işlenmiş (${existing.id}).`,
      durationMs: Date.now() - startedAt,
      createdAt: new Date().toISOString(),
    });
    console.log(`Slot ${slotKey} zaten işlenmiş, çifte yükleme engellendi.`);
    return;
  }

  // 4) Load rendered video & plan
  const planPath = path.join(DATA_DIR, 'latest-plan.json');
  const mp4Path =
    process.argv.find((a) => a.startsWith('--file='))?.split('=')[1] ||
    path.join(REPO_ROOT, 'packages/studio/out/ykside-dynamic-latest.mp4');

  if (!fs.existsSync(planPath) || !fs.existsSync(mp4Path)) {
    throw new Error(`Plan veya MP4 bulunamadı: ${planPath} / ${mp4Path}`);
  }
  const plan = JSON.parse(fs.readFileSync(planPath, 'utf8')) as DynamicVideoPlan;
  const videoId = `${plan.dna.id}-${Date.now().toString(36)}`;

  // 5) Approval-required queues all; hybrid queues experimental/trend/viral videos for safety
  const isSensitiveHybrid =
    playbook.autonomyMode === 'hybrid' &&
    (plan.dna.format === 'trend_bridge' || plan.dna.clarityLevel === 'viral_hook');

  if (playbook.autonomyMode === 'approval_required' || isSensitiveHybrid) {
    const queued: VideoRecord = {
      id: videoId,
      slotKey,
      status: 'queued',
      platform: 'youtube',
      plan,
      createdAt: new Date().toISOString(),
    };
    await store.saveVideo(queued);
    await store.logRun({
      id: `run-${Date.now()}`,
      workflow: 'publish',
      status: 'success',
      summary: isSensitiveHybrid
        ? `Hibrit mod: deneysel/gündem videosu onaya alındı (${videoId}).`
        : `Video onay kuyruğuna alındı (${videoId}).`,
      durationMs: Date.now() - startedAt,
      createdAt: new Date().toISOString(),
    });
    console.log(`Video onay kuyruğuna alındı: ${videoId}`);
    return;
  }

  // 6) Quota check + YouTube upload
  const quotaUsed = await store.getYoutubeQuotaUsedToday();
  if (quotaUsed + 1600 > 9600) {
    throw new Error(`YouTube günlük kota limiti yakın (${quotaUsed}/10000).`);
  }

  const yt = createYouTubePublisher(store);
  if (!yt) {
    throw new Error('YouTube OAuth secrets eksik (YOUTUBE_CLIENT_ID / SECRET / REFRESH_TOKEN).');
  }

  const privacy = (process.env.YOUTUBE_PRIVACY_STATUS || 'private') as
    | 'private'
    | 'unlisted'
    | 'public';

  const uploaded = await yt.uploadShort({
    videoId,
    filePath: mp4Path,
    plan,
    privacyStatus: privacy,
    attributionDomain: brand.domain,
  });

  const record: VideoRecord = {
    id: videoId,
    slotKey,
    status: 'published',
    platform: 'youtube',
    externalVideoId: uploaded.externalVideoId,
    privacyStatus: uploaded.privacyStatus,
    plan,
    publishedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  await store.saveVideo(record);
  await store.logRun({
    id: `run-${Date.now()}`,
    workflow: 'publish',
    status: 'success',
    summary: `YouTube'a yüklendi (${uploaded.privacyStatus}): ${uploaded.url}`,
    details: { externalVideoId: uploaded.externalVideoId, slotKey },
    durationMs: Date.now() - startedAt,
    createdAt: new Date().toISOString(),
  });
  console.log(`Yüklendi: ${uploaded.url} (${uploaded.privacyStatus})`);
}

main().catch(async (err) => {
  console.error(err);
  process.exit(1);
});
