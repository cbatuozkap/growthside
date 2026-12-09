export type ClarityLevel = 'zero_context' | 'showcase' | 'viral_hook';

export type FormatFamily =
  | 'text_motion'
  | 'mini_quiz'
  | 'zero_context_walkthrough'
  | 'odak_story'
  | 'ecosystem_showcase'
  | 'trend_bridge'
  | 'sharp_contrast';

export type ThemeMode = 'day' | 'night' | 'day_to_night';

export type PlatformId = 'youtube' | 'instagram' | 'tiktok';

export interface BrandLinks {
  home: string;
  odak?: string;
  extension?: string;
}

export interface BrandConfig {
  id: string;
  name: string;
  domain: string;
  links?: BrandLinks;
  tagline: string;
  closingCta: string;
  colors: {
    day: Record<string, string>;
    night: Record<string, string>;
  };
  typography: {
    display: string;
    body: string;
    mono: string;
  };
  voice: {
    principles: string[];
    clarityLevels: Array<{ id: ClarityLevel; label: string; rule: string }>;
    bannedPatterns: string[];
    referenceLines: string[];
  };
  platforms: Array<{ name: string; status: string }>;
}

export interface VideoDNA {
  id: string;
  createdAt: string;
  format: FormatFamily;
  clarityLevel: ClarityLevel;
  theme: ThemeMode;
  topic: string;
  featureId?: string; // YksideFeatureId for deterministic feature rotation
  archetype?: string; // VideoArchetypeId for structural variety
  featureFocus: string[];
  hookType: 'question' | 'relatable_pain' | 'contrast' | 'trend_twist' | 'visual_reveal';
  targetEmotion: 'curiosity' | 'relief' | 'humor' | 'focus' | 'challenge';
  estimatedDurationSec: number;
  hypothesis: string;
  isEvergreenRepost: boolean;
  sourceTrend?: string;
}

export interface BrowserJourneyTab {
  type: 'youtube' | 'netflix' | 'ykside_newtab' | 'url_typing';
  tabTitle: string;
  heading: string;
  subtitle?: string;
  quote?: string;
  quizQuestion?: string;
  quizOptions?: [string, string];
  quizCorrect?: 'A' | 'B';
  typedUrl?: string;
}

export type AudioMood =
  | 'lofi_night'
  | 'minimal_pulse'
  | 'piano_calm'
  | 'rain_ambient'
  | 'upbeat_short'
  | 'sfx_only';

export type DynamicSlide =
  | {
      kind: 'statement';
      durationSec: number;
      theme: 'day' | 'night';
      eyebrow?: string;
      headline: string;
      accentWord?: string;
      subtext?: string;
    }
  | {
      kind: 'quiz';
      durationSec: number;
      theme: 'day' | 'night';
      eyebrow: string;
      question: string;
      optionA: string;
      optionB: string;
      correct: 'A' | 'B';
      footerPill: string;
    }
  | {
      kind: 'steps';
      durationSec: number;
      theme: 'day' | 'night';
      eyebrow: string;
      title: string;
      steps: Array<{ num: string; label: string; detail: string }>;
    }
  | {
      kind: 'browser_journey';
      durationSec: number;
      theme: 'day' | 'night';
      eyebrow: string;
      headline: string;
      tabs: BrowserJourneyTab[];
    }
  | {
      kind: 'odak_room';
      durationSec: number;
      theme: 'night';
      roomName: string;
      headline: string;
      ambientLabel: string;
      hostName: string;
      hostTask: string;
      friendName: string;
      nudgeAction: boolean;
    }
  | {
      kind: 'whiteboard_sync';
      durationSec: number;
      theme: 'night';
      eyebrow: string;
      headline: string;
      userA: string;
      userB: string;
      annotationText: string;
    }
  | {
      kind: 'chat_hook';
      durationSec: number;
      theme: 'day' | 'night';
      senderName: string;
      messages: Array<{ from: 'them' | 'me'; text: string }>;
      bottomTag?: string;
    }
  | {
      kind: 'split_contrast';
      durationSec: number;
      theme: 'day' | 'night';
      headline: string;
      badLabel: string;
      badSubtext: string;
      goodLabel: string;
      goodSubtext: string;
    }
  | {
      kind: 'capsule_swipe';
      durationSec: number;
      theme: 'day';
      eyebrow: string;
      headline: string;
      cardTopic: string;
      cardQuestion: string;
      swipeDirection: 'right' | 'left';
      progressStage: string;
      progressPct: number;
    }
  | {
      kind: 'freeform_meme';
      durationSec: number;
      theme: 'day' | 'night';
      topCaption: string;
      visualLabel: string;
      punchline?: string;
      minimalSignoff?: string;
      backgroundClip?: string;
      rawFullScreen?: boolean;
      keepOriginalAudio?: boolean;
    }
  | {
      kind: 'product_spotlight';
      durationSec: number;
      theme: 'day' | 'night';
      eyebrow: string;
      headline: string;
      subtext?: string;
      assetFile: string;
      calloutPill?: string;
    }
  | {
      kind: 'side_panel_demo';
      durationSec: number;
      theme: 'day';
      eyebrow: string;
      headline: string;
      videoTitle: string;
      videoSubtitle: string;
      question: string;
      optionA: string;
      optionB: string;
      correct: 'A' | 'B';
      feedbackNote: string;
    }
  | {
      kind: 'feature_card';
      durationSec: number;
      theme: 'day' | 'night';
      featureVariant: 'mantar_pano' | 'deneme_arsivi' | 'zincir' | 'progress_map';
      eyebrow: string;
      headline: string;
      subtext: string;
      items: string[];
      highlightBadge: string;
    }
  | {
      kind: 'closing';
      durationSec: number;
      theme: 'day' | 'night';
      eyebrow: string;
      cta: string;
      platformsNote?: string;
    };

export interface CriticRule {
  id: string;
  label: string;
  rule: string;
  enabled: boolean;
  severity: 'hard' | 'soft';
}

export interface CriticScores {
  naturalness: number;
  hookPower: number;
  clarity: number;
  brandFit: number;
}

export interface CriticReport {
  approved: boolean;
  aiSlopDetected: boolean;
  ruleViolations: string[];
  scores: CriticScores;
  issues: string[];
  concreteFixes: string[];
  verdict: string;
}

export interface DynamicVideoPlan {
  dna: VideoDNA;
  youtubeTitle: string;
  youtubeDescription: string;
  hashtags: string[];
  audioMood?: AudioMood;
  audioFile?: string;
  audioStartOffsetSec?: number;
  slides: DynamicSlide[];
  critic?: CriticReport;
  revisionsUsed: number;
}

export interface WeightedSignal {
  weight: number;
  confidence: number;
  samples: number;
  lastUpdated: string;
}

export interface ScheduleOverride {
  id: string;
  videoId: string;
  label: string;
  startDate: string;
  endDate: string;
  active: boolean;
}

export interface ReferenceVideoBlueprint {
  fileName: string;
  hookMechanic: string;
  pacingSummary: string;
  punchlineTwist: string;
  yksideAdaptation: string;
  analyzedAt: string;
}

export interface UserDirective {
  id: string;
  instruction: string;
  allowFreeformMeme?: boolean;
  referenceBlueprint?: ReferenceVideoBlueprint;
  createdAt: string;
  expiresAt?: string;
  active: boolean;
}

export interface ScheduleConfig {
  timezone: string; // e.g. 'Europe/Istanbul'
  weekdaySlots: string[]; // HH:mm in local timezone, e.g. ['07:30', '20:30']
  weekendSlots: string[]; // HH:mm in local timezone, e.g. ['11:00', '21:00']
}

export interface UserVideoFeedback {
  videoId: string;
  title: string;
  featureId?: string;
  rating: 'good' | 'bad';
  reasons: string[];
  note?: string;
  createdAt: string;
}

export interface SystemQuestion {
  id: string;
  question: string;
  context?: string;
  options: string[];
  answer?: string;
  answeredAt?: string;
  createdAt: string;
}

export interface PlaybookState {
  paused: boolean;
  autonomyMode: 'approval_required' | 'hybrid' | 'full_auto';
  dailyPostTarget: number;
  maxDailyVideos: number; // Circuit breaker
  exploreRatio: number;
  schedule: ScheduleConfig;
  lastUsedAudioIds: string[]; // 15-video no-repeat audio history
  formatWeights: Record<FormatFamily, WeightedSignal>;
  clarityWeights: Record<ClarityLevel, WeightedSignal>;
  criticRules: CriticRule[];
  directives: UserDirective[];
  scheduleOverrides: ScheduleOverride[];
  evergreenPool: Array<{ id: string; title: string; format: FormatFamily; lastPostedAt?: string }>;
  learnedNotes: Array<{ id: string; note: string; confidence: number; createdAt: string }>;
  feedbackHistory?: UserVideoFeedback[];
  pendingQuestions?: SystemQuestion[];
}

export interface TrendIdea {
  id: string;
  rawTrend: string;
  category: 'turkey_general' | 'yks_student';
  bridgeAngle: string;
  sampleHook: string;
  suggestedFormat: FormatFamily;
  criticApproved: boolean;
  criticNote: string;
  status: 'pending' | 'approved' | 'dismissed';
  discoveredAt: string;
}

export interface VideoRecord {
  id: string;
  slotKey: string;
  status: 'queued' | 'approved' | 'published' | 'failed' | 'rejected';
  platform: PlatformId;
  externalVideoId?: string;
  privacyStatus?: 'private' | 'unlisted' | 'public';
  scheduledFor?: string; // ISO timestamp for YouTube publishAt
  scoredAt?: string; // Prevents scoring the same video more than once
  plan: DynamicVideoPlan;
  publishedAt?: string;
  createdAt: string;
}

export interface MetricsSnapshot {
  id: string;
  videoId: string;
  externalVideoId: string;
  platform: PlatformId;
  hoursSincePublish: number;
  views: number;
  likes: number;
  commentsCount: number;
  averageViewDurationSec?: number;
  averageViewPercentage?: number;
  subscribersGained?: number;
  capturedAt: string;
}

export interface VideoComment {
  id: string;
  videoId: string;
  externalCommentId: string;
  author: string;
  text: string;
  likeCount: number;
  publishedAt: string;
  capturedAt: string;
}

export interface AttributionEvent {
  id: string;
  videoId: string;
  sourceTag: string; // e.g. yt_vid-123
  eventType: 'landing_visit' | 'odak_open' | 'store_click' | 'signup';
  createdAt: string;
}

export interface ApiTelemetryEvent {
  id: string;
  service: 'gemini' | 'youtube_data' | 'youtube_analytics' | 'google_trends';
  operation: string;
  model?: string;
  promptTokens?: number;
  outputTokens?: number;
  quotaUnits?: number;
  latencyMs: number;
  ok: boolean;
  errorMessage?: string;
  createdAt: string;
}

export interface RunLog {
  id: string;
  workflow: 'publish' | 'analyze' | 'trends' | 'manual';
  status: 'success' | 'skipped' | 'failed';
  summary: string;
  details?: Record<string, unknown>;
  durationMs: number;
  createdAt: string;
}

export interface ExportBundle {
  exportedAt: string;
  windowDays: number;
  playbook: PlaybookState;
  videos: VideoRecord[];
  metrics: MetricsSnapshot[];
  comments: VideoComment[];
  attributions: AttributionEvent[];
  trends: TrendIdea[];
  telemetrySummary: {
    totalCalls: number;
    failedCalls: number;
    geminiPromptTokens: number;
    geminiOutputTokens: number;
    youtubeQuotaUsedToday: number;
  };
  recentRuns: RunLog[];
}
