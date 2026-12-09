import fs from 'node:fs';
import path from 'node:path';
import { createDefaultPlaybook, getTurkeyDayStartUtcIso } from './defaults';
import { DATA_DIR } from './env';
import type {
  ApiTelemetryEvent,
  AttributionEvent,
  ExportBundle,
  MetricsSnapshot,
  PlaybookState,
  RunLog,
  TrendIdea,
  VideoComment,
  VideoRecord,
} from './types';

export interface StateStore {
  mode: 'local' | 'supabase';
  getPlaybook(): Promise<PlaybookState>;
  savePlaybook(state: PlaybookState): Promise<void>;
  saveVideo(record: VideoRecord): Promise<void>;
  getVideoBySlotKey(slotKey: string): Promise<VideoRecord | null>;
  listVideos(limit?: number): Promise<VideoRecord[]>;
  countVideosPublishedToday(): Promise<number>;
  recordMetrics(snapshot: MetricsSnapshot): Promise<void>;
  listMetrics(limit?: number): Promise<MetricsSnapshot[]>;
  saveComments(comments: VideoComment[]): Promise<void>;
  listComments(limit?: number): Promise<VideoComment[]>;
  recordAttribution(event: AttributionEvent): Promise<void>;
  listAttributions(limit?: number): Promise<AttributionEvent[]>;
  saveTrends(trends: TrendIdea[]): Promise<void>;
  listTrends(limit?: number): Promise<TrendIdea[]>;
  logApiTelemetry(event: ApiTelemetryEvent): Promise<void>;
  listApiTelemetry(limit?: number): Promise<ApiTelemetryEvent[]>;
  getYoutubeQuotaUsedToday(): Promise<number>;
  logRun(log: RunLog): Promise<void>;
  listRuns(limit?: number): Promise<RunLog[]>;
  buildExportBundle(windowDays?: number): Promise<ExportBundle>;
}

function readJsonArray<T>(filePath: string): T[] {
  if (!fs.existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJson(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

export class LocalJsonStore implements StateStore {
  mode: 'local' = 'local';
  private dir: string;

  constructor(dir = DATA_DIR) {
    this.dir = dir;
    fs.mkdirSync(this.dir, { recursive: true });
  }

  private p(name: string) {
    return path.join(this.dir, name);
  }

  async getPlaybook(): Promise<PlaybookState> {
    const fp = this.p('playbook.json');
    if (!fs.existsSync(fp)) {
      const def = createDefaultPlaybook();
      writeJson(fp, def);
      return def;
    }
    const raw = JSON.parse(fs.readFileSync(fp, 'utf8')) as Partial<PlaybookState>;
    const def = createDefaultPlaybook();
    return {
      ...def,
      ...raw,
      schedule: raw.schedule?.weekdaySlots ? raw.schedule : def.schedule,
      lastUsedAudioIds: Array.isArray(raw.lastUsedAudioIds) ? raw.lastUsedAudioIds : [],
      criticRules: raw.criticRules && raw.criticRules.length > 0 ? raw.criticRules : def.criticRules,
      maxDailyVideos: raw.maxDailyVideos ?? def.maxDailyVideos,
      feedbackHistory: Array.isArray(raw.feedbackHistory) ? raw.feedbackHistory : [],
      pendingQuestions: Array.isArray(raw.pendingQuestions) ? raw.pendingQuestions : [],
    };
  }

  async savePlaybook(state: PlaybookState): Promise<void> {
    writeJson(this.p('playbook.json'), state);
  }

  async saveVideo(record: VideoRecord): Promise<void> {
    const list = readJsonArray<VideoRecord>(this.p('videos.json'));
    const idx = list.findIndex((v) => v.id === record.id || v.slotKey === record.slotKey);
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    writeJson(this.p('videos.json'), list);
  }

  async getVideoBySlotKey(slotKey: string): Promise<VideoRecord | null> {
    const list = readJsonArray<VideoRecord>(this.p('videos.json'));
    return list.find((v) => v.slotKey === slotKey) ?? null;
  }

  async listVideos(limit = 50): Promise<VideoRecord[]> {
    return readJsonArray<VideoRecord>(this.p('videos.json')).slice(0, limit);
  }

  async countVideosPublishedToday(): Promise<number> {
    const trStartMs = Date.parse(getTurkeyDayStartUtcIso());
    const list = readJsonArray<VideoRecord>(this.p('videos.json'));
    return list.filter((v) => {
      if (v.status !== 'published') return false;
      // Manual "Özel İstek" videos never eat into the 7/24 automatic daily quota
      if (v.slotKey.includes('manual')) return false;
      const ts = Date.parse(v.publishedAt || v.createdAt);
      return !Number.isNaN(ts) && ts >= trStartMs;
    }).length;
  }

  async recordMetrics(snapshot: MetricsSnapshot): Promise<void> {
    const list = readJsonArray<MetricsSnapshot>(this.p('metrics.json'));
    list.unshift(snapshot);
    writeJson(this.p('metrics.json'), list);
  }

  async listMetrics(limit = 200): Promise<MetricsSnapshot[]> {
    return readJsonArray<MetricsSnapshot>(this.p('metrics.json')).slice(0, limit);
  }

  async saveComments(comments: VideoComment[]): Promise<void> {
    const list = readJsonArray<VideoComment>(this.p('comments.json'));
    const existing = new Set(list.map((c) => c.externalCommentId));
    for (const c of comments) {
      if (!existing.has(c.externalCommentId)) {
        list.unshift(c);
        existing.add(c.externalCommentId);
      }
    }
    writeJson(this.p('comments.json'), list);
  }

  async listComments(limit = 200): Promise<VideoComment[]> {
    return readJsonArray<VideoComment>(this.p('comments.json')).slice(0, limit);
  }

  async recordAttribution(event: AttributionEvent): Promise<void> {
    const list = readJsonArray<AttributionEvent>(this.p('attributions.json'));
    list.unshift(event);
    writeJson(this.p('attributions.json'), list);
  }

  async listAttributions(limit = 200): Promise<AttributionEvent[]> {
    return readJsonArray<AttributionEvent>(this.p('attributions.json')).slice(0, limit);
  }

  async saveTrends(trends: TrendIdea[]): Promise<void> {
    const list = readJsonArray<TrendIdea>(this.p('trends-store.json'));
    const merged = [...trends, ...list].slice(0, 100);
    writeJson(this.p('trends-store.json'), merged);
  }

  async listTrends(limit = 50): Promise<TrendIdea[]> {
    return readJsonArray<TrendIdea>(this.p('trends-store.json')).slice(0, limit);
  }

  async logApiTelemetry(event: ApiTelemetryEvent): Promise<void> {
    const list = readJsonArray<ApiTelemetryEvent>(this.p('telemetry.json'));
    list.unshift(event);
    writeJson(this.p('telemetry.json'), list.slice(0, 1000));
  }

  async listApiTelemetry(limit = 200): Promise<ApiTelemetryEvent[]> {
    return readJsonArray<ApiTelemetryEvent>(this.p('telemetry.json')).slice(0, limit);
  }

  async getYoutubeQuotaUsedToday(): Promise<number> {
    const today = new Date().toISOString().slice(0, 10);
    const list = readJsonArray<ApiTelemetryEvent>(this.p('telemetry.json'));
    return list
      .filter((e) => e.service === 'youtube_data' && e.createdAt.startsWith(today))
      .reduce((acc, e) => acc + (e.quotaUnits || 0), 0);
  }

  async logRun(log: RunLog): Promise<void> {
    const list = readJsonArray<RunLog>(this.p('runs.json'));
    list.unshift(log);
    writeJson(this.p('runs.json'), list.slice(0, 500));
  }

  async listRuns(limit = 100): Promise<RunLog[]> {
    return readJsonArray<RunLog>(this.p('runs.json')).slice(0, limit);
  }

  async buildExportBundle(windowDays = 14): Promise<ExportBundle> {
    const useAll = windowDays <= 0;
    const cutoff = useAll ? 0 : Date.now() - windowDays * 86400_000;
    const within = <T extends { createdAt?: string; capturedAt?: string; discoveredAt?: string }>(
      arr: T[],
    ) => {
      if (useAll) return arr;
      return arr.filter((item) => {
        const ts = item.createdAt || item.capturedAt || item.discoveredAt;
        return !ts || new Date(ts).getTime() >= cutoff;
      });
    };

    const [playbook, videos, metrics, comments, attributions, trends, telemetry, runs, ytQuota] =
      await Promise.all([
        this.getPlaybook(),
        this.listVideos(200),
        this.listMetrics(500),
        this.listComments(500),
        this.listAttributions(500),
        this.listTrends(100),
        this.listApiTelemetry(500),
        this.listRuns(200),
        this.getYoutubeQuotaUsedToday(),
      ]);

    const recentTelemetry = within(telemetry);
    return {
      exportedAt: new Date().toISOString(),
      windowDays,
      playbook,
      videos: within(videos),
      metrics: within(metrics),
      comments: within(comments),
      attributions: within(attributions),
      trends: within(trends),
      telemetrySummary: {
        totalCalls: recentTelemetry.length,
        failedCalls: recentTelemetry.filter((t) => !t.ok).length,
        geminiPromptTokens: recentTelemetry.reduce((a, t) => a + (t.promptTokens || 0), 0),
        geminiOutputTokens: recentTelemetry.reduce((a, t) => a + (t.outputTokens || 0), 0),
        youtubeQuotaUsedToday: ytQuota,
      },
      recentRuns: within(runs),
    };
  }
}

/**
 * Production cloud store backed by Supabase PostgREST (0$ free tier).
 * Uses service_role key server-side (GitHub Actions / Vercel server routes).
 */
export class SupabaseStore implements StateStore {
  mode: 'supabase' = 'supabase';
  private url: string;
  private key: string;

  constructor(url: string, serviceRoleKey: string) {
    this.url = url.replace(/\/$/, '');
    this.key = serviceRoleKey;
  }

  private async req<T>(endpoint: string, init: RequestInit = {}): Promise<T> {
    const isLegacyJwt = this.key.startsWith('eyJ');
    const res = await fetch(`${this.url}/rest/v1/${endpoint}`, {
      ...init,
      headers: {
        apikey: this.key,
        ...(isLegacyJwt ? { Authorization: `Bearer ${this.key}` } : {}),
        'Content-Type': 'application/json',
        ...(init.headers || {}),
      },
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`SupabaseStore error (${res.status}) on ${endpoint}: ${txt.slice(0, 300)}`);
    }
    if (res.status === 204) return undefined as T;
    // PostgREST answers successful writes (POST/PATCH) with an empty body by default.
    const body = await res.text();
    if (!body) return undefined as T;
    return JSON.parse(body) as T;
  }

  async getPlaybook(): Promise<PlaybookState> {
    const rows = await this.req<Array<{ state: Partial<PlaybookState> }>>(
      'playbook_state?id=eq.default&select=state',
    );
    const def = createDefaultPlaybook();
    if (!rows[0]?.state) {
      await this.savePlaybook(def);
      return def;
    }
    const raw = rows[0].state;
    return {
      ...def,
      ...raw,
      schedule: raw.schedule?.weekdaySlots ? raw.schedule : def.schedule,
      lastUsedAudioIds: Array.isArray(raw.lastUsedAudioIds) ? raw.lastUsedAudioIds : [],
      criticRules: raw.criticRules && raw.criticRules.length > 0 ? raw.criticRules : def.criticRules,
      maxDailyVideos: raw.maxDailyVideos ?? def.maxDailyVideos,
      feedbackHistory: Array.isArray(raw.feedbackHistory) ? raw.feedbackHistory : [],
      pendingQuestions: Array.isArray(raw.pendingQuestions) ? raw.pendingQuestions : [],
    };
  }

  async savePlaybook(state: PlaybookState): Promise<void> {
    await this.req('playbook_state', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({ id: 'default', state, updated_at: new Date().toISOString() }),
    });
  }

  async saveVideo(record: VideoRecord): Promise<void> {
    const planWithMeta = {
      ...record.plan,
      _meta: {
        scheduledFor: record.scheduledFor,
        scoredAt: record.scoredAt,
      },
    };
    await this.req('videos', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify({
        id: record.id,
        slot_key: record.slotKey,
        status: record.status,
        platform: record.platform,
        external_video_id: record.externalVideoId ?? null,
        privacy_status: record.privacyStatus ?? null,
        plan: planWithMeta,
        published_at: record.publishedAt ?? null,
        created_at: record.createdAt,
      }),
    });
  }

  private mapVideoRow(r: Record<string, unknown>): VideoRecord {
    const rawPlan = (r.plan || {}) as VideoRecord['plan'] & {
      _meta?: { scheduledFor?: string; scoredAt?: string };
    };
    return {
      id: String(r.id),
      slotKey: String(r.slot_key),
      status: r.status as VideoRecord['status'],
      platform: r.platform as VideoRecord['platform'],
      externalVideoId: r.external_video_id ? String(r.external_video_id) : undefined,
      privacyStatus: r.privacy_status as VideoRecord['privacyStatus'],
      scheduledFor: rawPlan._meta?.scheduledFor,
      scoredAt: rawPlan._meta?.scoredAt,
      plan: rawPlan,
      publishedAt: r.published_at ? String(r.published_at) : undefined,
      createdAt: String(r.created_at),
    };
  }

  async getVideoBySlotKey(slotKey: string): Promise<VideoRecord | null> {
    const rows = await this.req<Array<Record<string, unknown>>>(
      `videos?slot_key=eq.${encodeURIComponent(slotKey)}&limit=1`,
    );
    return rows[0] ? this.mapVideoRow(rows[0]) : null;
  }

  async listVideos(limit = 50): Promise<VideoRecord[]> {
    const rows = await this.req<Array<Record<string, unknown>>>(
      `videos?order=created_at.desc&limit=${limit}`,
    );
    return rows.map((r) => this.mapVideoRow(r));
  }

  async countVideosPublishedToday(): Promise<number> {
    const trStartIso = getTurkeyDayStartUtcIso();
    // Exclude manual "Özel İstek" videos so they never eat into the 7/24 automatic daily target
    const rows = await this.req<Array<{ id: string }>>(
      `videos?status=eq.published&slot_key=not.ilike.*manual*&published_at=gte.${encodeURIComponent(trStartIso)}&select=id`,
    );
    return rows.length;
  }

  async recordMetrics(snapshot: MetricsSnapshot): Promise<void> {
    await this.req('metrics_snapshots', {
      method: 'POST',
      body: JSON.stringify({
        id: snapshot.id,
        video_id: snapshot.videoId,
        external_video_id: snapshot.externalVideoId,
        platform: snapshot.platform,
        hours_since_publish: snapshot.hoursSincePublish,
        views: snapshot.views,
        likes: snapshot.likes,
        comments_count: snapshot.commentsCount,
        average_view_duration_sec: snapshot.averageViewDurationSec ?? null,
        average_view_percentage: snapshot.averageViewPercentage ?? null,
        subscribers_gained: snapshot.subscribersGained ?? null,
        captured_at: snapshot.capturedAt,
      }),
    });
  }

  async listMetrics(limit = 200): Promise<MetricsSnapshot[]> {
    const rows = await this.req<Array<Record<string, unknown>>>(
      `metrics_snapshots?order=captured_at.desc&limit=${limit}`,
    );
    return rows.map((r) => ({
      id: String(r.id),
      videoId: String(r.video_id),
      externalVideoId: String(r.external_video_id),
      platform: r.platform as MetricsSnapshot['platform'],
      hoursSincePublish: Number(r.hours_since_publish),
      views: Number(r.views),
      likes: Number(r.likes),
      commentsCount: Number(r.comments_count),
      averageViewDurationSec: r.average_view_duration_sec != null ? Number(r.average_view_duration_sec) : undefined,
      averageViewPercentage: r.average_view_percentage != null ? Number(r.average_view_percentage) : undefined,
      subscribersGained: r.subscribers_gained != null ? Number(r.subscribers_gained) : undefined,
      capturedAt: String(r.captured_at),
    }));
  }

  async saveComments(comments: VideoComment[]): Promise<void> {
    if (comments.length === 0) return;
    await this.req('video_comments', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify(
        comments.map((c) => ({
          id: c.id,
          video_id: c.videoId,
          external_comment_id: c.externalCommentId,
          author: c.author,
          text: c.text,
          like_count: c.likeCount,
          published_at: c.publishedAt,
          captured_at: c.capturedAt,
        })),
      ),
    });
  }

  async listComments(limit = 200): Promise<VideoComment[]> {
    const rows = await this.req<Array<Record<string, unknown>>>(
      `video_comments?order=published_at.desc&limit=${limit}`,
    );
    return rows.map((r) => ({
      id: String(r.id),
      videoId: String(r.video_id),
      externalCommentId: String(r.external_comment_id),
      author: String(r.author),
      text: String(r.text),
      likeCount: Number(r.like_count),
      publishedAt: String(r.published_at),
      capturedAt: String(r.captured_at),
    }));
  }

  async recordAttribution(event: AttributionEvent): Promise<void> {
    await this.req('attribution_events', {
      method: 'POST',
      body: JSON.stringify({
        id: event.id,
        video_id: event.videoId,
        source_tag: event.sourceTag,
        event_type: event.eventType,
        created_at: event.createdAt,
      }),
    });
  }

  async listAttributions(limit = 200): Promise<AttributionEvent[]> {
    const rows = await this.req<Array<Record<string, unknown>>>(
      `attribution_events?order=created_at.desc&limit=${limit}`,
    );
    return rows.map((r) => ({
      id: String(r.id),
      videoId: String(r.video_id),
      sourceTag: String(r.source_tag),
      eventType: r.event_type as AttributionEvent['eventType'],
      createdAt: String(r.created_at),
    }));
  }

  async saveTrends(trends: TrendIdea[]): Promise<void> {
    if (trends.length === 0) return;
    await this.req('trends', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(
        trends.map((t) => ({
          id: t.id,
          raw_trend: t.rawTrend,
          category: t.category,
          bridge_angle: t.bridgeAngle,
          sample_hook: t.sampleHook,
          suggested_format: t.suggestedFormat,
          critic_approved: t.criticApproved,
          critic_note: t.criticNote,
          status: t.status,
          discovered_at: t.discoveredAt,
        })),
      ),
    });
  }

  async listTrends(limit = 50): Promise<TrendIdea[]> {
    const rows = await this.req<Array<Record<string, unknown>>>(
      `trends?order=discovered_at.desc&limit=${limit}`,
    );
    return rows.map((r) => ({
      id: String(r.id),
      rawTrend: String(r.raw_trend),
      category: r.category as TrendIdea['category'],
      bridgeAngle: String(r.bridge_angle),
      sampleHook: String(r.sample_hook),
      suggestedFormat: r.suggested_format as TrendIdea['suggestedFormat'],
      criticApproved: Boolean(r.critic_approved),
      criticNote: String(r.critic_note),
      status: r.status as TrendIdea['status'],
      discoveredAt: String(r.discovered_at),
    }));
  }

  async logApiTelemetry(event: ApiTelemetryEvent): Promise<void> {
    await this.req('api_telemetry', {
      method: 'POST',
      body: JSON.stringify({
        id: event.id,
        service: event.service,
        operation: event.operation,
        model: event.model ?? null,
        prompt_tokens: event.promptTokens ?? null,
        output_tokens: event.outputTokens ?? null,
        quota_units: event.quotaUnits ?? null,
        latency_ms: event.latencyMs,
        ok: event.ok,
        error_message: event.errorMessage ?? null,
        created_at: event.createdAt,
      }),
    });
  }

  async listApiTelemetry(limit = 200): Promise<ApiTelemetryEvent[]> {
    const rows = await this.req<Array<Record<string, unknown>>>(
      `api_telemetry?order=created_at.desc&limit=${limit}`,
    );
    return rows.map((r) => ({
      id: String(r.id),
      service: r.service as ApiTelemetryEvent['service'],
      operation: String(r.operation),
      model: r.model ? String(r.model) : undefined,
      promptTokens: r.prompt_tokens != null ? Number(r.prompt_tokens) : undefined,
      outputTokens: r.output_tokens != null ? Number(r.output_tokens) : undefined,
      quotaUnits: r.quota_units != null ? Number(r.quota_units) : undefined,
      latencyMs: Number(r.latency_ms),
      ok: Boolean(r.ok),
      errorMessage: r.error_message ? String(r.error_message) : undefined,
      createdAt: String(r.created_at),
    }));
  }

  async getYoutubeQuotaUsedToday(): Promise<number> {
    const today = new Date().toISOString().slice(0, 10);
    const rows = await this.req<Array<{ quota_units: number }>>(
      `api_telemetry?service=eq.youtube_data&created_at=gte.${today}T00:00:00Z&select=quota_units`,
    );
    return rows.reduce((a, r) => a + (Number(r.quota_units) || 0), 0);
  }

  async logRun(log: RunLog): Promise<void> {
    await this.req('run_logs', {
      method: 'POST',
      body: JSON.stringify({
        id: log.id,
        workflow: log.workflow,
        status: log.status,
        summary: log.summary,
        details: log.details ?? null,
        duration_ms: log.durationMs,
        created_at: log.createdAt,
      }),
    });
  }

  async listRuns(limit = 100): Promise<RunLog[]> {
    const rows = await this.req<Array<Record<string, unknown>>>(
      `run_logs?order=created_at.desc&limit=${limit}`,
    );
    return rows.map((r) => ({
      id: String(r.id),
      workflow: r.workflow as RunLog['workflow'],
      status: r.status as RunLog['status'],
      summary: String(r.summary),
      details: (r.details as Record<string, unknown>) ?? undefined,
      durationMs: Number(r.duration_ms),
      createdAt: String(r.created_at),
    }));
  }

  async buildExportBundle(windowDays = 14): Promise<ExportBundle> {
    const [playbook, videos, metrics, comments, attributions, trends, telemetry, runs, ytQuota] =
      await Promise.all([
        this.getPlaybook(),
        this.listVideos(200),
        this.listMetrics(500),
        this.listComments(500),
        this.listAttributions(500),
        this.listTrends(100),
        this.listApiTelemetry(500),
        this.listRuns(200),
        this.getYoutubeQuotaUsedToday(),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      windowDays,
      playbook,
      videos,
      metrics,
      comments,
      attributions,
      trends,
      telemetrySummary: {
        totalCalls: telemetry.length,
        failedCalls: telemetry.filter((t) => !t.ok).length,
        geminiPromptTokens: telemetry.reduce((a, t) => a + (t.promptTokens || 0), 0),
        geminiOutputTokens: telemetry.reduce((a, t) => a + (t.outputTokens || 0), 0),
        youtubeQuotaUsedToday: ytQuota,
      },
      recentRuns: runs,
    };
  }
}

export function createStateStore(): StateStore {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) {
    return new SupabaseStore(url, key);
  }
  return new LocalJsonStore();
}

export function formatExportMarkdown(bundle: ExportBundle): string {
  const windowLabel = bundle.windowDays <= 0 ? 'Tüm Arşiv' : `Son ${bundle.windowDays} Gün`;

  // Group metrics, comments, attributions by videoId for crystal-clear per-video dossiers
  const metricsByVideo = new Map<string, MetricsSnapshot[]>();
  for (const m of bundle.metrics) {
    const arr = metricsByVideo.get(m.videoId) || [];
    arr.push(m);
    metricsByVideo.set(m.videoId, arr);
  }

  const commentsByVideo = new Map<string, VideoComment[]>();
  for (const c of bundle.comments) {
    const arr = commentsByVideo.get(c.videoId) || [];
    arr.push(c);
    commentsByVideo.set(c.videoId, arr);
  }

  const attrByVideo = new Map<string, AttributionEvent[]>();
  for (const a of bundle.attributions) {
    const arr = attrByVideo.get(a.videoId) || [];
    arr.push(a);
    attrByVideo.set(a.videoId, arr);
  }

  const pb = bundle.playbook;
  const lines: string[] = [
    `# GrowthSide — Kapsamlı Sistem & Performans Analiz Paketi (${windowLabel})`,
    '',
    '## 1. Sistem ve Ürün Bağlamı (Dış Agent İçin Özet)',
    '- **Ürün:** YKSide (`ykside.com.tr`) — YKS öğrencileri için iki parçalı tek ekosistem:',
    '  1. **Chrome Eklentisi:** YouTube/web durmadan açılan Yan Panel, her 3–5 yeni sekmede 3 sn yazım/ezber sorusu (Yeni Sekme), yanlışları unutmayan Kapsül destesi, İlerleme Haritası, Mantar Pano ve Deneme Arşivi.',
    '  2. **Web Çalışma Odaları (`/odak`):** Ortak sayaç, ortak müzik/ambiyans, sekme dışına kaçanı dürtme, sohbet kilidi, ortak ve senkron Soru Tahtası, 7/24 sabit odalar. (Mobil uygulama yolda.)',
    '- **Marka Dili:** Sakin, zeki, öğrenciyle göz hizasında, sıfır yapay reklam dili ("AI slop" yasak). Türkçe AI seslendirme kullanılmaz; görsel akış + kısa keskin tipografi + etkileşimli arayüz sahneleri.',
    '- **Motor (GrowthSide):** 0$ bütçeli otonom tanıtım sistemi (Remotion 1080x1920 video stüdyosu + Gemini API + 2 aşamalı Editör + Sakin Playbook + YouTube Data/Analytics API + `?src=yt_<videoId>` site dönüşüm takibi).',
    `- **Rapor Oluşturulma:** ${bundle.exportedAt}`,
    `- **Sistem Durumu:** ${pb.paused ? 'DURAKLATILDI' : 'AKTİF'} | Otonomi: \`${pb.autonomyMode}\` | Günlük Hedef: ${pb.dailyPostTarget} (Tavan: ${pb.maxDailyVideos}) | Keşif Oranı: %${Math.round(pb.exploreRatio * 100)}`,
    '',
    '## 2. Güncel Playbook, Editör Kuralları ve Öğrenilen Dersler',
    '### Format Ağırlıkları (0.35–1.85 sakin aralık)',
    ...Object.entries(pb.formatWeights).map(
      ([k, v]) =>
        `- \`${k}\`: ağırlık **${v.weight.toFixed(2)}** | güven: %${Math.round(v.confidence * 100)} | örnek: ${v.samples}`,
    ),
    '',
    '### Anlatım Derinliği Ağırlıkları',
    ...Object.entries(pb.clarityWeights).map(
      ([k, v]) =>
        `- \`${k}\`: ağırlık **${v.weight.toFixed(2)}** | güven: %${Math.round(v.confidence * 100)} | örnek: ${v.samples}`,
    ),
    '',
    `### Aktif Editör Kuralları (${pb.criticRules.filter((r) => r.enabled).length}/${pb.criticRules.length})`,
    ...pb.criticRules.map(
      (r) => `- [${r.enabled ? 'AKTİF' : 'PASİF'} · ${r.severity}] **${r.label}:** ${r.rule}`,
    ),
    '',
    `### Kalıcı Direktifler (${pb.directives.length})`,
    ...(pb.directives.length === 0
      ? ['- Aktif direktif yok.']
      : pb.directives.map((d) => `- ${d.instruction} (${d.createdAt.slice(0, 10)})`)),
    '',
    `### Sistemin Öğrendiği Dersler (${pb.learnedNotes.length})`,
    ...(pb.learnedNotes.length === 0
      ? ['- Henüz haftalık konsolide ders oluşmadı (en az 5 olgun video bekleniyor).']
      : pb.learnedNotes.map(
          (n) => `- [güven %${Math.round(n.confidence * 100)}] ${n.note} (${n.createdAt.slice(0, 10)})`,
        )),
    '',
    `## 3. Video Bazlı Tam Dosya (${bundle.videos.length} Video)`,
    ...(bundle.videos.length === 0
      ? ['- Bu aralıkta kayıtlı video yok.']
      : bundle.videos.flatMap((v) => {
          const vm = metricsByVideo.get(v.id) || [];
          const vc = commentsByVideo.get(v.id) || [];
          const va = attrByVideo.get(v.id) || [];
          const c = v.plan.critic;
          const slideSummary = v.plan.slides
            .map((s, idx) => {
              if (s.kind === 'statement') return `S${idx + 1}[statement ${s.durationSec}s]: "${s.headline}"`;
              if (s.kind === 'quiz') return `S${idx + 1}[quiz ${s.durationSec}s]: "${s.question}" (${s.optionA}/${s.optionB})`;
              if (s.kind === 'browser_journey')
                return `S${idx + 1}[browser_journey ${s.durationSec}s]: "${s.headline}" (${s.tabs.map((t) => t.type).join('→')})`;
              if (s.kind === 'odak_room')
                return `S${idx + 1}[odak_room ${s.durationSec}s]: "${s.headline}" (${s.roomName})`;
              if (s.kind === 'whiteboard_sync')
                return `S${idx + 1}[whiteboard_sync ${s.durationSec}s]: "${s.headline}" (${s.annotationText})`;
              if (s.kind === 'chat_hook')
                return `S${idx + 1}[chat_hook ${s.durationSec}s]: ${s.senderName} (${s.messages.length} mesaj)`;
              if (s.kind === 'split_contrast')
                return `S${idx + 1}[split_contrast ${s.durationSec}s]: "${s.badLabel}" vs "${s.goodLabel}"`;
              if (s.kind === 'capsule_swipe')
                return `S${idx + 1}[capsule_swipe ${s.durationSec}s]: "${s.cardQuestion}" (${s.progressStage} %${s.progressPct})`;
              if (s.kind === 'freeform_meme')
                return `S${idx + 1}[freeform_meme ${s.durationSec}s]: "${s.topCaption}"`;
              if (s.kind === 'product_spotlight')
                return `S${idx + 1}[product_spotlight ${s.durationSec}s]: "${s.headline}" (${s.assetFile})`;
              if (s.kind === 'side_panel_demo')
                return `S${idx + 1}[side_panel_demo ${s.durationSec}s]: "${s.question}" (${s.optionA}/${s.optionB})`;
              if (s.kind === 'feature_card')
                return `S${idx + 1}[feature_card:${s.featureVariant} ${s.durationSec}s]: "${s.headline}"`;
              if (s.kind === 'steps') return `S${idx + 1}[steps ${s.durationSec}s]: "${s.title}"`;
              return `S${idx + 1}[closing ${s.durationSec}s]: "${s.cta}"`;
            })
            .join(' | ');

          const block = [
            `### ${v.plan.youtubeTitle}`,
            `- **ID / Slot / Durum:** \`${v.id}\` | \`${v.slotKey}\` | \`${v.status}\`${v.externalVideoId ? ` | YouTube: https://youtube.com/shorts/${v.externalVideoId}` : ''}`,
            `- **DNA:** format=\`${v.plan.dna.format}\`, anlatım=\`${v.plan.dna.clarityLevel}\`, tema=\`${v.plan.dna.theme}\`, kanca=\`${v.plan.dna.hookType}\`, duygu=\`${v.plan.dna.targetEmotion}\`, konu="${v.plan.dna.topic}"`,
            `- **Hipotez:** ${v.plan.dna.hypothesis}`,
            `- **Sahneler:** ${slideSummary}`,
            `- **Editör Raporu:** ${
              c
                ? `Onay=${c.approved} (Revizyon: ${v.plan.revisionsUsed}) | Doğallık=${c.scores.naturalness} Kanca=${c.scores.hookPower} Netlik=${c.scores.clarity} Marka=${c.scores.brandFit} | Karar: "${c.verdict}"${c.issues.length > 0 ? ` | Sorunlar: ${c.issues.join('; ')}` : ''}`
                : 'Yok'
            }`,
            `- **Metrik Zaman Serisi (${vm.length} ölçüm):** ${
              vm.length === 0
                ? 'Henüz ölçüm yok'
                : vm
                    .slice(0, 5)
                    .map(
                      (m) =>
                        `[${m.hoursSincePublish}s: ${m.views} izlenme, ${m.likes} beğeni, ${m.commentsCount} yorum${m.averageViewPercentage != null ? `, %${m.averageViewPercentage} izlenme` : ''}${m.subscribersGained != null ? `, +${m.subscribersGained} abone` : ''}]`,
                    )
                    .join(' → ')
            }`,
            `- **Site Dönüşümü (\`?src=yt_${v.id}\`):** ${va.length} olay${va.length > 0 ? ` (${va.map((a) => a.eventType).join(', ')})` : ''}`,
            ...(vc.length > 0
              ? [
                  `- **Yorumlar (${vc.length}):**`,
                  ...vc.slice(0, 10).map((cm) => `  - **${cm.author}:** "${cm.text}" (${cm.likeCount} beğeni)`),
                ]
              : ['- **Yorumlar:** 0']),
            '',
          ];
          return block;
        })),
    `## 4. Gündem Önerileri (${bundle.trends.length})`,
    ...(bundle.trends.length === 0
      ? ['- Bu aralıkta gündem önerisi yok.']
      : bundle.trends.slice(0, 15).map(
          (t) => `- [${t.status}] **${t.rawTrend}** → Kanca: "${t.sampleHook}" | Köprü: ${t.bridgeAngle}`,
        )),
    '',
    '## 5. API Telemetri, Kota ve Sistem Logları',
    `- **Toplam API Çağrısı:** ${bundle.telemetrySummary.totalCalls} (${bundle.telemetrySummary.failedCalls} hata)`,
    `- **Gemini Token:** ${bundle.telemetrySummary.geminiPromptTokens} giriş / ${bundle.telemetrySummary.geminiOutputTokens} çıkış`,
    `- **Bugünkü YouTube Kotası:** ${bundle.telemetrySummary.youtubeQuotaUsedToday} / 10000`,
    ...(bundle.recentRuns.length === 0
      ? ['- Çalışma logu yok.']
      : [
          '### Son Çalışma Logları',
          ...bundle.recentRuns
            .slice(0, 20)
            .map((r) => `- [${r.status}] \`${r.workflow}\` (${r.durationMs}ms · ${r.createdAt.slice(0, 16)}): ${r.summary}`),
        ]),
    '',
    '## 6. Analiz İstemi (Bu Dosyayı Harici Bir AI/Agent\'a Verirken)',
    '1. Hangi format, kanca ve anlatım seviyesi hem yüksek izlenme yüzdesi (%) hem gerçek site dönüşümü getiriyor?',
    '2. Düşük performanslı videolarda ortak sorun ne (kanca, yazı yoğunluğu, konu, saat)? Hangisini tamamen bırakmak yerine farklı kancayla tekrar denemeliyiz?',
    '3. Yorumlardan çıkan gerçek öğrenci soruları veya itirazları neler?',
    '4. Editör kurallarında veya Playbook ağırlıklarında hangi somut revizeleri önerirsin?',
  ];
  return lines.join('\n');
}
