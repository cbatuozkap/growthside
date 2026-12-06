import fs from 'node:fs';
import path from 'node:path';
import {
  REPO_ROOT,
  type MetricsSnapshot,
  type StateStore,
  type VideoComment,
} from '@growthside/core';
import type { PublisherAdapter, UploadRequest, UploadResult } from './adapter';

export interface YouTubeConfig {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}

export class YouTubePublisher implements PublisherAdapter {
  platform: 'youtube' = 'youtube';
  private cfg: YouTubeConfig;
  private store: StateStore;

  constructor(cfg: YouTubeConfig, store: StateStore) {
    this.cfg = cfg;
    this.store = store;
  }

  private async getAccessToken(): Promise<string> {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.cfg.clientId,
        client_secret: this.cfg.clientSecret,
        refresh_token: this.cfg.refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(
        `YouTube OAuth refresh failed (${res.status}). Ensure OAuth consent screen is in Production mode: ${txt.slice(0, 250)}`,
      );
    }
    const data = (await res.json()) as { access_token?: string };
    if (!data.access_token) throw new Error('No access_token returned by Google OAuth.');
    return data.access_token;
  }

  async uploadShort(req: UploadRequest): Promise<UploadResult> {
    const startedAt = Date.now();
    const token = await this.getAccessToken();
    const videoBytes = fs.readFileSync(req.filePath);

    const cleanLink = req.descriptionLink || `https://www.${req.attributionDomain}/`;
    let musicCredit = '';
    if (req.plan.audioFile && req.plan.audioFile !== 'silent' && req.plan.audioFile !== 'sfx_transitions') {
      try {
        const creditsPath = path.join(REPO_ROOT, 'packages/studio/public/audio/credits.json');
        if (fs.existsSync(creditsPath)) {
          const credits = JSON.parse(fs.readFileSync(creditsPath, 'utf8')) as Record<string, string>;
          if (credits[req.plan.audioFile]) {
            musicCredit = `\n\nMüzik: ${credits[req.plan.audioFile]}`;
          }
        }
      } catch {
        // Ignore missing/unreadable credits manifest
      }
    }
    const description =
      `${req.plan.youtubeDescription}\n\n${cleanLink}\n\n${req.plan.hashtags.join(' ')}${musicCredit}`.trim();

    const statusPayload: Record<string, unknown> = req.publishAt
      ? {
          // YouTube API requires privacyStatus='private' when publishAt is specified;
          // YouTube flips it to public automatically at the exact publishAt minute.
          privacyStatus: 'private',
          publishAt: req.publishAt,
          selfDeclaredMadeForKids: false,
        }
      : {
          privacyStatus: req.privacyStatus,
          selfDeclaredMadeForKids: false,
        };

    const metadata = {
      snippet: {
        title: req.plan.youtubeTitle.slice(0, 100),
        description,
        tags: req.plan.hashtags.map((h) => h.replace(/^#/, '')),
        categoryId: '27', // Education
        defaultLanguage: 'tr',
      },
      status: statusPayload,
    };

    try {
      // 1) Initiate resumable upload session
      const initRes = await fetch(
        'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json; charset=UTF-8',
            'X-Upload-Content-Length': String(videoBytes.length),
            'X-Upload-Content-Type': 'video/mp4',
          },
          body: JSON.stringify(metadata),
        },
      );

      if (!initRes.ok) {
        const txt = await initRes.text();
        throw new Error(`YouTube upload init failed (${initRes.status}): ${txt.slice(0, 300)}`);
      }
      const uploadUrl = initRes.headers.get('location');
      if (!uploadUrl) throw new Error('YouTube did not return resumable upload location header.');

      // 2) Upload MP4 binary
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Length': String(videoBytes.length),
        },
        body: videoBytes,
      });

      if (!putRes.ok) {
        const txt = await putRes.text();
        throw new Error(`YouTube MP4 upload failed (${putRes.status}): ${txt.slice(0, 300)}`);
      }

      const uploaded = (await putRes.json()) as { id: string };
      await this.store.logApiTelemetry({
        id: `tel-${Date.now()}-ytup`,
        service: 'youtube_data',
        operation: 'videos.insert',
        quotaUnits: 1600,
        latencyMs: Date.now() - startedAt,
        ok: true,
        createdAt: new Date().toISOString(),
      });

      return {
        externalVideoId: uploaded.id,
        url: `https://www.youtube.com/shorts/${uploaded.id}`,
        privacyStatus: req.publishAt ? 'private' : req.privacyStatus,
      };
    } catch (err) {
      await this.store.logApiTelemetry({
        id: `tel-${Date.now()}-ytup`,
        service: 'youtube_data',
        operation: 'videos.insert',
        quotaUnits: 1600,
        latencyMs: Date.now() - startedAt,
        ok: false,
        errorMessage: err instanceof Error ? err.message : String(err),
        createdAt: new Date().toISOString(),
      });
      throw err;
    }
  }

  async fetchMetrics(
    videoId: string,
    externalVideoId: string,
    publishedAtIso: string,
  ): Promise<MetricsSnapshot> {
    const startedAt = Date.now();
    const token = await this.getAccessToken();

    // 1) Fast public stats via Data API v3 (1 quota unit)
    const statsRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(externalVideoId)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!statsRes.ok) {
      throw new Error(`YouTube statistics fetch failed (${statsRes.status})`);
    }
    const statsData = (await statsRes.json()) as {
      items?: Array<{
        statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
      }>;
    };
    const st = statsData.items?.[0]?.statistics || {};

    await this.store.logApiTelemetry({
      id: `tel-${Date.now()}-ytst`,
      service: 'youtube_data',
      operation: 'videos.list.statistics',
      quotaUnits: 1,
      latencyMs: Date.now() - startedAt,
      ok: true,
      createdAt: new Date().toISOString(),
    });

    // 2) Retention & subscriber gain via YouTube Analytics API v2 (optional best-effort)
    let avgDur: number | undefined;
    let avgPct: number | undefined;
    let subsGained: number | undefined;
    try {
      const startDate = publishedAtIso.slice(0, 10);
      const endDate = new Date().toISOString().slice(0, 10);
      const aStart = Date.now();
      const aRes = await fetch(
        `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${startDate}&endDate=${endDate}&metrics=averageViewDuration,averageViewPercentage,subscribersGained&filters=video==${encodeURIComponent(externalVideoId)}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (aRes.ok) {
        const aData = (await aRes.json()) as { rows?: number[][] };
        const row = aData.rows?.[0];
        if (row) {
          avgDur = Number(row[0]);
          avgPct = Number(row[1]);
          subsGained = Number(row[2]);
        }
        await this.store.logApiTelemetry({
          id: `tel-${Date.now()}-yta`,
          service: 'youtube_analytics',
          operation: 'reports.query',
          latencyMs: Date.now() - aStart,
          ok: true,
          createdAt: new Date().toISOString(),
        });
      }
    } catch {
      // Analytics often lags 24-48h for brand new videos; non-fatal.
    }

    const hoursSincePublish = Number(
      Math.max(0.1, (Date.now() - new Date(publishedAtIso).getTime()) / 3600_000).toFixed(2),
    );

    return {
      id: `met-${Date.now()}-${externalVideoId}`,
      videoId,
      externalVideoId,
      platform: 'youtube',
      hoursSincePublish,
      views: Number(st.viewCount || 0),
      likes: Number(st.likeCount || 0),
      commentsCount: Number(st.commentCount || 0),
      averageViewDurationSec: avgDur,
      averageViewPercentage: avgPct,
      subscribersGained: subsGained,
      capturedAt: new Date().toISOString(),
    };
  }

  /** Read-only connectivity proof for `npm run doctor` (1 quota unit, uploads nothing). */
  async verifyChannel(): Promise<{ channelId: string; title: string }> {
    const token = await this.getAccessToken();
    const res = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`YouTube channels.list failed (${res.status}): ${txt.slice(0, 200)}`);
    }
    const data = (await res.json()) as {
      items?: Array<{ id: string; snippet?: { title?: string } }>;
    };
    const ch = data.items?.[0];
    if (!ch) throw new Error('OAuth token valid but no YouTube channel found on this account.');
    return { channelId: ch.id, title: ch.snippet?.title || 'Unknown' };
  }

  async fetchComments(videoId: string, externalVideoId: string): Promise<VideoComment[]> {
    const startedAt = Date.now();
    const token = await this.getAccessToken();
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${encodeURIComponent(externalVideoId)}&maxResults=25&order=time`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!res.ok) {
      return [];
    }
    const data = (await res.json()) as {
      items?: Array<{
        id: string;
        snippet?: {
          topLevelComment?: {
            snippet?: {
              authorDisplayName?: string;
              textDisplay?: string;
              likeCount?: number;
              publishedAt?: string;
            };
          };
        };
      }>;
    };

    await this.store.logApiTelemetry({
      id: `tel-${Date.now()}-ytcm`,
      service: 'youtube_data',
      operation: 'commentThreads.list',
      quotaUnits: 1,
      latencyMs: Date.now() - startedAt,
      ok: true,
      createdAt: new Date().toISOString(),
    });

    const now = new Date().toISOString();
    return (data.items || []).map((item) => {
      const s = item.snippet?.topLevelComment?.snippet;
      return {
        id: `cmt-${item.id}`,
        videoId,
        externalCommentId: item.id,
        author: s?.authorDisplayName || 'Anonim',
        text: s?.textDisplay || '',
        likeCount: Number(s?.likeCount || 0),
        publishedAt: s?.publishedAt || now,
        capturedAt: now,
      };
    });
  }
}

export function createYouTubePublisher(store: StateStore): YouTubePublisher | null {
  const clientId = process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
  const refreshToken = process.env.YOUTUBE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) return null;
  return new YouTubePublisher({ clientId, clientSecret, refreshToken }, store);
}
