import { NextResponse } from 'next/server';
import { getStore, requireAdmin } from '@/lib/auth';

export async function GET(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  try {
    const store = getStore();
    const [
      playbook,
      videos,
      metrics,
      comments,
      attributions,
      trends,
      telemetry,
      runs,
      youtubeQuotaUsedToday,
    ] = await Promise.all([
      store.getPlaybook(),
      store.listVideos(40),
      store.listMetrics(100),
      store.listComments(60),
      store.listAttributions(100),
      store.listTrends(30),
      store.listApiTelemetry(80),
      store.listRuns(40),
      store.getYoutubeQuotaUsedToday(),
    ]);

    return NextResponse.json({
      adminEmail: auth.email,
      storeMode: store.mode,
      playbook,
      videos,
      metrics,
      comments,
      attributions,
      trends,
      telemetry,
      runs,
      youtubeQuotaUsedToday,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
