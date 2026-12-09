import fs from 'node:fs';
import path from 'node:path';
import {
  DATA_DIR,
  REPO_ROOT,
  type DynamicVideoPlan,
  type VideoRecord,
  computeNextScheduledPublishAt,
  createStateStore,
  getActiveScheduleOverride,
  loadBrand,
  loadEnv,
  resolveVideoDescriptionLink,
} from '@growthside/core';
import { createYouTubePublisher } from './youtube';

async function main() {
  loadEnv();
  const startedAt = Date.now();
  const store = createStateStore();
  const brand = loadBrand('ykside');
  const playbook = await store.getPlaybook();

  const isManual = process.argv.includes('--manual');
  const immediate = process.argv.includes('--immediate');
  const publishAtArg = process.argv
    .find((a) => a.startsWith('--publish-at='))
    ?.slice('--publish-at='.length);
  const slotArg = process.argv.find((a) => a.startsWith('--slot='))?.split('=')[1] || '1';
  const slotKey = `${new Date().toISOString().slice(0, 10)}-slot-${slotArg}`;

  // Safety checks (also enforced in preflight)
  if (playbook.paused && !isManual) {
    console.log('Sistem duraklatılmış, çıkılıyor.');
    return;
  }

  const existing = await store.getVideoBySlotKey(slotKey);
  if (existing) {
    console.log(`Slot ${slotKey} zaten işlenmiş, çifte yükleme engellendi.`);
    return;
  }

  const planPath = path.join(DATA_DIR, 'latest-plan.json');
  const mp4Path =
    process.argv.find((a) => a.startsWith('--file='))?.split('=')[1] ||
    path.join(REPO_ROOT, 'packages/studio/out/ykside-dynamic-latest.mp4');

  if (!fs.existsSync(planPath) || !fs.existsSync(mp4Path)) {
    throw new Error(`Plan veya MP4 bulunamadı: ${planPath} / ${mp4Path}`);
  }
  const plan = JSON.parse(fs.readFileSync(planPath, 'utf8')) as DynamicVideoPlan;
  const videoId = `${plan.dna.id}-${Date.now().toString(36)}`;

  // Check active 3-day schedule override note (annotated on plan metadata)
  const activeOverride = getActiveScheduleOverride(playbook);
  if (activeOverride && !isManual) {
    plan.dna.hypothesis = `[Sabitlenen Kampanya: ${activeOverride.label}] ${plan.dna.hypothesis}`;
  }

  // Determine exact publishAt:
  // 1) Explicit --publish-at from Panel ("Şu gün şu saatte")
  // 2) Manual "Özel İstek" defaults to immediate (never steals automatic 07:30/20:30 slots!)
  // 3) Automatic 7/24 runs pick the next unoccupied weekday/weekend slot
  let resolvedPublishAt: string | undefined;
  if (publishAtArg && !Number.isNaN(Date.parse(publishAtArg))) {
    resolvedPublishAt = new Date(publishAtArg).toISOString();
  } else if (!immediate && !isManual) {
    const recentVideos = await store.listVideos(20);
    const occupiedSlots = recentVideos
      .filter((v) => !v.slotKey.includes('manual'))
      .map((v) => v.scheduledFor)
      .filter((iso): iso is string => Boolean(iso));
    resolvedPublishAt =
      computeNextScheduledPublishAt(playbook.schedule, new Date(), occupiedSlots) ?? undefined;
  }

  const quotaUsed = await store.getYoutubeQuotaUsedToday();
  if (quotaUsed + 1600 > 9600) {
    throw new Error(`YouTube günlük kota limiti yakın (${quotaUsed}/10000).`);
  }

  const yt = createYouTubePublisher(store);
  if (!yt) {
    throw new Error('YouTube OAuth secrets eksik (YOUTUBE_CLIENT_ID / SECRET / REFRESH_TOKEN).');
  }

  const privacy = (process.env.YOUTUBE_PRIVACY_STATUS || 'public') as
    | 'private'
    | 'unlisted'
    | 'public';

  const descriptionLink = resolveVideoDescriptionLink(plan, brand);
  const uploaded = await yt.uploadShort({
    videoId,
    filePath: mp4Path,
    plan,
    privacyStatus: privacy,
    publishAt: resolvedPublishAt,
    attributionDomain: brand.domain,
    descriptionLink,
  });

  const record: VideoRecord = {
    id: videoId,
    slotKey,
    status: 'published',
    platform: 'youtube',
    externalVideoId: uploaded.externalVideoId,
    privacyStatus: uploaded.privacyStatus,
    scheduledFor: resolvedPublishAt,
    plan,
    publishedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };

  await store.saveVideo(record);
  await store.logRun({
    id: `run-${Date.now()}`,
    workflow: 'publish',
    status: 'success',
    summary: resolvedPublishAt
      ? `YouTube'a zamanlı yüklendi (${resolvedPublishAt}): ${uploaded.url}`
      : `YouTube'a yüklendi (${uploaded.privacyStatus}): ${uploaded.url}`,
    details: { externalVideoId: uploaded.externalVideoId, slotKey, scheduledFor: resolvedPublishAt },
    durationMs: Date.now() - startedAt,
    createdAt: new Date().toISOString(),
  });
  console.log(`Yüklendi: ${uploaded.url} (publishAt=${resolvedPublishAt || 'hemen'})`);
}

main().catch(async (err) => {
  console.error(err);
  try {
    loadEnv();
    await createStateStore().logRun({
      id: `run-${Date.now()}`,
      workflow: 'publish',
      status: 'failed',
      summary: `Yayın başarısız: ${err instanceof Error ? err.message : String(err)}`.slice(0, 400),
      durationMs: 0,
      createdAt: new Date().toISOString(),
    });
  } catch {
    // never mask the original error
  }
  process.exit(1);
});
