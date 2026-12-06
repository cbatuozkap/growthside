import type {
  DynamicVideoPlan,
  MetricsSnapshot,
  PlatformId,
  VideoComment,
} from '@growthside/core';

export interface UploadRequest {
  videoId: string;
  filePath: string;
  plan: DynamicVideoPlan;
  privacyStatus: 'private' | 'unlisted' | 'public';
  publishAt?: string; // ISO-8601 UTC timestamp for YouTube scheduled publishing
  attributionDomain: string;
  descriptionLink?: string; // Clean official URL tailored to the video topic
}

export interface UploadResult {
  externalVideoId: string;
  url: string;
  privacyStatus: 'private' | 'unlisted' | 'public';
}

export interface PublisherAdapter {
  platform: PlatformId;
  uploadShort(req: UploadRequest): Promise<UploadResult>;
  fetchMetrics(
    videoId: string,
    externalVideoId: string,
    publishedAtIso: string,
  ): Promise<MetricsSnapshot>;
  fetchComments(videoId: string, externalVideoId: string): Promise<VideoComment[]>;
}
