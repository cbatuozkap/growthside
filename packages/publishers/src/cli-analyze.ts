import {
  createStateStore,
  loadEnv,
  updateCalmWeight,
} from '@growthside/core';
import { createYouTubePublisher } from './youtube';

async function main() {
  loadEnv();
  const startedAt = Date.now();
  const store = createStateStore();
  const yt = createYouTubePublisher(store);

  if (!yt) {
    console.log('YouTube OAuth secrets ayarlı değil; analiz atlandı.');
    return;
  }

  const videos = await store.listVideos(30);
  const published = videos.filter((v) => v.status === 'published' && v.externalVideoId);
  if (published.length === 0) {
    console.log('Analiz edilecek yayınlanmış video yok.');
    return;
  }

  const playbook = await store.getPlaybook();
  let updatedCount = 0;

  for (const video of published) {
    const extId = video.externalVideoId!;
    const metrics = await yt.fetchMetrics(
      video.id,
      extId,
      video.publishedAt || video.createdAt,
    );
    await store.recordMetrics(metrics);

    const comments = await yt.fetchComments(video.id, extId);
    await store.saveComments(comments);

    // Calm, non-radical weight update only after at least 24h & 50+ views
    if (metrics.hoursSincePublish >= 24 && metrics.views >= 50) {
      const retentionBonus = metrics.averageViewPercentage
        ? metrics.averageViewPercentage / 75
        : 1.0;
      const engagementRate = (metrics.likes + metrics.commentsCount * 3) / Math.max(1, metrics.views);
      const score = Number((retentionBonus * 0.65 + (0.7 + engagementRate * 12) * 0.35).toFixed(3));

      const fmt = video.plan.dna.format;
      const clr = video.plan.dna.clarityLevel;
      if (playbook.formatWeights[fmt]) {
        playbook.formatWeights[fmt] = updateCalmWeight(playbook.formatWeights[fmt], score);
      }
      if (playbook.clarityWeights[clr]) {
        playbook.clarityWeights[clr] = updateCalmWeight(playbook.clarityWeights[clr], score);
      }
    }
    updatedCount++;
  }

  await store.savePlaybook(playbook);
  await store.logRun({
    id: `run-${Date.now()}`,
    workflow: 'analyze',
    status: 'success',
    summary: `${updatedCount} video metriği ve yorumu güncellendi.`,
    durationMs: Date.now() - startedAt,
    createdAt: new Date().toISOString(),
  });
  console.log(`${updatedCount} video analiz edildi.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
