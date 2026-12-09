import fs from 'node:fs';
import { createStateStore, loadEnv } from '@growthside/core';

function setOutput(key: string, value: string) {
  const outFile = process.env.GITHUB_OUTPUT;
  if (outFile) {
    fs.appendFileSync(outFile, `${key}=${value}\n`, 'utf8');
  }
}

/**
 * Runs BEFORE Gemini & Remotion render in publish.yml.
 * Prevents wasting API tokens and runner minutes when paused, daily cap is hit, or slot already ran.
 */
async function main() {
  loadEnv();
  const startedAt = Date.now();
  const store = createStateStore();
  const playbook = await store.getPlaybook();
  const isManual = process.argv.includes('--manual');
  const slotArg = process.argv.find((a) => a.startsWith('--slot='))?.split('=')[1] || '1';
  const slotKey = `${new Date().toISOString().slice(0, 10)}-slot-${slotArg}`;

  const skip = async (reason: string) => {
    setOutput('should_run', 'false');
    await store.logRun({
      id: `run-${Date.now()}`,
      workflow: 'publish',
      status: 'skipped',
      summary: `Preflight atlandı: ${reason}`,
      durationMs: Date.now() - startedAt,
      createdAt: new Date().toISOString(),
    });
    console.log(`SKIP: ${reason}`);
  };

  if (playbook.paused && !isManual) {
    await skip('Sistem duraklatılmış (paused=true).');
    return;
  }

  const publishedToday = await store.countVideosPublishedToday();
  const effectiveCap = Math.min(playbook.dailyPostTarget, playbook.maxDailyVideos);

  // Manual "Özel İstek" runs are NEVER blocked by the automatic daily cap
  if (!isManual && publishedToday >= effectiveCap) {
    await skip(`Günlük otomatik hedef doldu (${publishedToday}/${effectiveCap}).`);
    return;
  }

  const existing = await store.getVideoBySlotKey(slotKey);
  if (existing) {
    await skip(`Slot ${slotKey} zaten işlenmiş (${existing.id}).`);
    return;
  }

  const quotaUsed = await store.getYoutubeQuotaUsedToday();
  if (quotaUsed + 1600 > 9600) {
    await skip(`YouTube günlük kota limiti yakın (${quotaUsed}/10000).`);
    return;
  }

  setOutput('should_run', 'true');
  console.log(`OK: Preflight geçti (slot=${slotKey}, bugün=${publishedToday}/${effectiveCap}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
