'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ApiTelemetryEvent,
  AttributionEvent,
  CriticRule,
  DynamicSlide,
  MetricsSnapshot,
  PlaybookState,
  ReferenceVideoBlueprint,
  RunLog,
  TrendIdea,
  VideoComment,
  VideoRecord,
} from '@growthside/core';
import { resolveVideoDescriptionLink } from '@growthside/core/defaults';
import {
  IconChat,
  IconChevronDown,
  IconDownload,
  IconExternalLink,
  IconFilm,
  IconGrid,
  IconMoon,
  IconPlus,
  IconSend,
  IconSliders,
  IconSun,
  IconTrend,
} from './Icons';

import type { ProposedAction } from '@/app/api/chat/route';

type PanelStateResponse = {
  adminEmail: string;
  storeMode: 'local' | 'supabase';
  playbook: PlaybookState;
  videos: VideoRecord[];
  metrics: MetricsSnapshot[];
  comments: VideoComment[];
  attributions: AttributionEvent[];
  trends: TrendIdea[];
  telemetry: ApiTelemetryEvent[];
  runs: RunLog[];
  youtubeQuotaUsedToday: number;
};

type TabId = 'overview' | 'videos' | 'playbook' | 'trends' | 'chat';

/** Parses a JSON response without throwing when the body is empty or not JSON. */
async function readJson<T>(res: Response, fallback: T): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

const PAGE_TITLE: Record<TabId, string> = {
  overview: 'Genel Bakış',
  videos: 'Videolar',
  playbook: 'Editör & Playbook',
  trends: 'Gündem',
  chat: 'Sohbet',
};

const YKSIDE_BRAND_LINKS = {
  domain: 'ykside.com.tr',
  links: {
    home: 'https://www.ykside.com.tr/',
    odak: 'https://www.ykside.com.tr/odak',
    extension: 'https://chromewebstore.google.com/detail/ykside/knnebafmhmlmfjbbhlcloeeaemoelnjp',
  },
};

const FORMAT_LABELS: Record<string, string> = {
  text_motion: 'Tipografi / Kanca',
  mini_quiz: 'Mini Soru',
  zero_context_walkthrough: 'Sıfırdan Akış',
  odak_story: 'Odak Odası',
  ecosystem_showcase: 'Ekosistem Vitrini',
  trend_bridge: 'Gündem Köprüsü',
  sharp_contrast: 'Keskin Karşılaştırma',
};

function formatTrDateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function getVideoStatusBadge(v: VideoRecord): { label: string; dot: 'live' | 'warn' | 'paused' } {
  if (v.status === 'published') {
    if (v.scheduledFor && Date.parse(v.scheduledFor) > Date.now()) {
      return { label: `Planlandı · ${formatTrDateTime(v.scheduledFor)}`, dot: 'warn' };
    }
    return { label: 'Yayında', dot: 'live' };
  }
  if (v.status === 'queued') return { label: 'Onay Bekliyor', dot: 'warn' };
  if (v.status === 'approved') return { label: 'Onaylandı', dot: 'live' };
  if (v.status === 'rejected') return { label: 'Reddedildi', dot: 'paused' };
  return { label: 'Hata', dot: 'paused' };
}

function getLinkBadgeLabel(url: string): string {
  if (url.includes('chromewebstore.google.com')) return 'Chrome Web Store';
  if (url.includes('/odak')) return 'ykside.com.tr/odak';
  return 'ykside.com.tr';
}

function summarizeSlide(s: DynamicSlide): { tag: string; text: string } {
  switch (s.kind) {
    case 'statement':
      return { tag: 'Metin', text: s.headline };
    case 'quiz':
      return { tag: 'Soru', text: `${s.question} (${s.optionA} / ${s.optionB})` };
    case 'steps':
      return { tag: 'Adımlar', text: `${s.title} (${s.steps.length} adım)` };
    case 'browser_journey':
      return { tag: 'Tarayıcı', text: `${s.headline} (${s.tabs.length} sekme)` };
    case 'odak_room':
      return { tag: 'Odak Odası', text: `${s.roomName} — ${s.headline}` };
    case 'whiteboard_sync':
      return { tag: 'Tahta', text: `${s.headline} — ${s.annotationText}` };
    case 'chat_hook':
      return { tag: 'Mesaj', text: s.messages.map((m) => m.text).join(' / ') };
    case 'split_contrast':
      return { tag: 'Karşılaştırma', text: `${s.badLabel} → ${s.goodLabel}` };
    case 'capsule_swipe':
      return { tag: 'Kapsül', text: `${s.headline} (${s.cardTopic})` };
    case 'product_spotlight':
      return { tag: 'Gerçek UI', text: `${s.headline} (${s.assetFile})` };
    case 'side_panel_demo':
      return { tag: 'Yan Panel', text: `${s.headline} — ${s.question}` };
    case 'feature_card':
      return { tag: s.featureVariant, text: `${s.headline} (${s.items.length} madde)` };
    case 'freeform_meme':
      return { tag: 'Serbest', text: s.topCaption || 'Ham Video' };
    case 'closing':
      return { tag: 'Kapanış', text: `${s.cta} · ${s.eyebrow}` };
  }
}

const SESSION_STORAGE_KEY = 'gs_session';

type StoredSession = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // ms epoch
};

function readStoredSession(): StoredSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (!parsed.accessToken) return null;
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken || '',
      expiresAt: typeof parsed.expiresAt === 'number' ? parsed.expiresAt : 0,
    };
  } catch {
    return null;
  }
}

function writeStoredSession(session: StoredSession) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
}

function clearStoredSession() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem('gs_token');
  } catch {
    // Ignore
  }
}

export function CommandCenter() {
  const [data, setData] = useState<PanelStateResponse | null>(null);
  const [authToken, setAuthToken] = useState<string>('');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [tab, setTab] = useState<TabId>('overview');
  const [theme, setTheme] = useState<'obsidian' | 'paper'>('obsidian');
  const [toast, setToast] = useState<string>('');
  const [loadError, setLoadError] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [timingMode, setTimingMode] = useState<'next_slot' | 'immediate' | 'custom_time'>(
    'immediate',
  );
  const [customPublishAt, setCustomPublishAt] = useState('');
  const [newWeekdaySlot, setNewWeekdaySlot] = useState('17:00');
  const [newWeekendSlot, setNewWeekendSlot] = useState('15:00');
  const [showRuleForm, setShowRuleForm] = useState(false);
  const [newRuleLabel, setNewRuleLabel] = useState('');
  const [newRuleText, setNewRuleText] = useState('');
  const [newDirective, setNewDirective] = useState('');
  const [allowFreeformMeme, setAllowFreeformMeme] = useState(false);
  const [refVideoFile, setRefVideoFile] = useState<File | null>(null);
  const [refBlueprint, setRefBlueprint] = useState<{
    blueprint: ReferenceVideoBlueprint;
    readyPrompt: string;
  } | null>(null);
  const [remixBusy, setRemixBusy] = useState(false);
  const [windowDays, setWindowDays] = useState<number>(14);
  const [expandedVideoId, setExpandedVideoId] = useState<string | null>(null);
  const [ratingTargetId, setRatingTargetId] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatHistory, setChatHistory] = useState<
    Array<{
      role: 'user' | 'assistant';
      content: string;
      actions?: ProposedAction[];
      appliedIdx?: number[];
    }>
  >([
    {
      role: 'assistant',
      content:
        'Tüm video DNA kayıtları, Editör notları, API kotası ve gündem verisi elimde. Soru sorabilir ya da "text-motion direktifi ekle", "günlük hedefi 1 yap", "şu konuda video üret" diyebilirsin.',
    },
  ]);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3200);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-theme',
      theme === 'paper' ? 'paper' : 'obsidian',
    );
  }, [theme]);

  const apiFetch = useCallback(
    (input: string, init: RequestInit = {}) => {
      const token =
        authToken ||
        (typeof window !== 'undefined' ? sessionStorage.getItem('gs_token') || '' : '');
      const headers = new Headers(init.headers);
      if (token) headers.set('Authorization', `Bearer ${token}`);
      return fetch(input, { ...init, headers });
    },
    [authToken],
  );

  const loadState = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await apiFetch('/api/state');
      if (res.status === 401 || res.status === 403) {
        setNeedsLogin(true);
        setData(null);
        return;
      }
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`HTTP ${res.status}: ${body.slice(0, 300)}`);
      }
      setNeedsLogin(false);
      setData((await res.json()) as PanelStateResponse);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLoadError(msg);
      notify(`Veri alınamadı: ${msg}`);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, notify]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseAnon) {
      setLoginError('NEXT_PUBLIC_SUPABASE_URL veya ANON_KEY eksik.');
      return;
    }
    setLoginBusy(true);
    setLoginError('');
    try {
      const res = await fetch(
        `${supabaseUrl.replace(/\/$/, '')}/auth/v1/token?grant_type=password`,
        {
          method: 'POST',
          headers: {
            apikey: supabaseAnon,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
        },
      );
      const json = (await res.json()) as { access_token?: string; error_description?: string };
      if (!res.ok || !json.access_token) {
        setLoginError(json.error_description || 'Giriş başarısız. E-posta/şifreyi kontrol et.');
        return;
      }
      sessionStorage.setItem('gs_token', json.access_token);
      setAuthToken(json.access_token);
      setNeedsLogin(false);
      setLoginPassword('');
      await loadState();
    } finally {
      setLoginBusy(false);
    }
  };

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const patchPlaybook = async (patch: Partial<PlaybookState>, msg: string) => {
    const res = await apiFetch('/api/playbook', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      notify(msg);
      await loadState();
    } else {
      const err = await readJson<{ error?: string }>(res, {});
      notify(`Kaydedilemedi: ${err.error || `HTTP ${res.status}`}`);
    }
  };

  const triggerWorkflow = async (
    workflow: string,
    prompt?: string,
    opts?: { immediate?: boolean; publishAt?: string; mediaUrl?: string; rawMode?: boolean },
  ) => {
    notify(`${workflow} tetikleniyor...`);
    const res = await apiFetch('/api/trigger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workflow,
        prompt,
        immediate: opts?.immediate,
        publishAt: opts?.publishAt,
        mediaUrl: opts?.mediaUrl,
        rawMode: opts?.rawMode,
      }),
    });
    const json = await readJson<{ message?: string; error?: string }>(res, {});
    notify(
      json.message ||
        json.error ||
        (res.ok ? 'İşlem tamamlandı.' : `İşlem başarısız: HTTP ${res.status}`),
    );
    await loadState();
  };

  const downloadExport = async (format: 'md' | 'json') => {
    const res = await apiFetch(`/api/export?format=${format}&days=${windowDays}`);
    if (!res.ok) {
      notify('Rapor indirilemedi.');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `growthside-report-${new Date().toISOString().slice(0, 10)}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateVideoStatus = async (id: string, status: 'approved' | 'rejected') => {
    const res = await apiFetch('/api/videos', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (!res.ok) {
      const err = await readJson<{ error?: string }>(res, {});
      notify(`Güncellenemedi: ${err.error || `HTTP ${res.status}`}`);
      return;
    }
    notify(status === 'approved' ? 'Video onaylandı.' : 'Video reddedildi.');
    await loadState();
  };

  const pinVideoFor3Days = async (video: VideoRecord) => {
    if (!data) return;
    const today = new Date();
    const end = new Date(today.getTime() + 3 * 86400_000);
    const nextOverrides = [
      {
        id: `ovr-${Date.now()}`,
        videoId: video.id,
        label: video.plan.youtubeTitle,
        startDate: today.toISOString().slice(0, 10),
        endDate: end.toISOString().slice(0, 10),
        active: true,
      },
      ...data.playbook.scheduleOverrides,
    ];
    await patchPlaybook(
      { scheduleOverrides: nextOverrides },
      'Önümüzdeki 3 gün için sabitlendi.',
    );
  };

  const submitOneOffRequest = async () => {
    const timingOpts =
      timingMode === 'custom_time' && customPublishAt
        ? { publishAt: new Date(customPublishAt).toISOString() }
        : { immediate: timingMode !== 'next_slot' };

    if (refVideoFile) {
      setRemixBusy(true);
      try {
        if (allowFreeformMeme) {
          // DIRECT RAW VIDEO MODE: Upload user's exact MP4 to Supabase Storage and use it as-is!
          notify('Video yükleniyor (tasarımsız ham mod)...');
          const fd = new FormData();
          fd.append('video', refVideoFile);
          const upRes = await apiFetch('/api/upload-media', { method: 'POST', body: fd });
          const upJson = await readJson<{ mediaUrl?: string; error?: string }>(upRes, {});
          if (!upRes.ok || !upJson.mediaUrl) {
            notify(upJson.error || 'Video yüklenemedi.');
            return;
          }
          await triggerWorkflow('publish.yml', customPrompt.trim() || undefined, {
            ...timingOpts,
            mediaUrl: upJson.mediaUrl,
            rawMode: true,
          });
          setRefVideoFile(null);
          setCustomPrompt('');
          setCustomPublishAt('');
          setAllowFreeformMeme(false);
          setShowCustomForm(false);
          return;
        }

        // REMIX MODE: Analyze video mechanic with Gemini and adapt
        notify('Referans video Gemini ile analiz ediliyor...');
        const fd = new FormData();
        fd.append('video', refVideoFile);
        fd.append('instruction', customPrompt.trim());
        fd.append('allowFreeformMeme', 'false');
        const res = await apiFetch('/api/reference-remix', { method: 'POST', body: fd });
        const json = await readJson<{
          blueprint?: ReferenceVideoBlueprint;
          readyPrompt?: string;
          error?: string;
        }>(res, {});
        if (!res.ok || !json.blueprint || !json.readyPrompt) {
          notify(json.error || 'Video analiz edilemedi.');
          return;
        }
        setRefBlueprint({ blueprint: json.blueprint, readyPrompt: json.readyPrompt });
        setRefVideoFile(null);
        notify('Referans video analiz edildi — aşağıdan tek tıkla üretime gönderebilirsin.');
      } finally {
        setRemixBusy(false);
      }
      return;
    }

    if (!customPrompt.trim()) return;
    await triggerWorkflow('publish.yml', customPrompt.trim(), timingOpts);
    setCustomPrompt('');
    setCustomPublishAt('');
    setTimingMode('immediate');
    setAllowFreeformMeme(false);
    setShowCustomForm(false);
  };

  const addPermanentDirective = async () => {
    if (!data || !newDirective.trim()) return;
    const next = [
      {
        id: `dir-${Date.now()}`,
        instruction: newDirective.trim(),
        createdAt: new Date().toISOString(),
        active: true,
      },
      ...data.playbook.directives,
    ];
    setNewDirective('');
    await patchPlaybook({ directives: next }, 'Direktif eklendi.');
  };

  const saveVideoFeedback = async (
    v: VideoRecord,
    rating: 'good' | 'bad',
    reason: string,
  ) => {
    if (!data) return;
    const existing = (data.playbook.feedbackHistory || []).filter((f) => f.videoId !== v.id);
    const next = [
      {
        videoId: v.id,
        title: v.plan.youtubeTitle,
        featureId: v.plan.dna.featureId,
        rating,
        reasons: [reason],
        createdAt: new Date().toISOString(),
      },
      ...existing,
    ].slice(0, 40);
    setRatingTargetId(null);
    await patchPlaybook(
      { feedbackHistory: next },
      rating === 'good'
        ? 'Kalite profili güncellendi (Beğenildi).'
        : `Kalite profili güncellendi (Reddedildi: ${reason}).`,
    );
  };

  const answerSystemQuestion = async (questionId: string, option: string) => {
    if (!data) return;
    const now = new Date().toISOString();
    const targetQ = (data.playbook.pendingQuestions || []).find((q) => q.id === questionId);
    const nextQuestions = (data.playbook.pendingQuestions || []).map((q) =>
      q.id === questionId ? { ...q, answer: option, answeredAt: now } : q,
    );
    const nextDirectives = targetQ
      ? [
          {
            id: `dir-q-${Date.now()}`,
            instruction: `Soru yanıtı (${targetQ.question}): ${option}`,
            createdAt: now,
            active: true,
          },
          ...data.playbook.directives,
        ]
      : data.playbook.directives;
    await patchPlaybook(
      { pendingQuestions: nextQuestions, directives: nextDirectives },
      'Yanıtın kaydedildi ve sisteme yönlendirme olarak işlendi.',
    );
  };

  const sendChat = async () => {
    if (!chatInput.trim() || chatBusy) return;
    const q = chatInput.trim();
    setChatInput('');
    setChatHistory((h) => [...h, { role: 'user', content: q }]);
    setChatBusy(true);
    try {
      const res = await apiFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, windowDays }),
      });
      const json = await readJson<{
        reply?: string;
        proposedActions?: ProposedAction[];
        error?: string;
      }>(res, {});
      setChatHistory((h) => [
        ...h,
        {
          role: 'assistant',
          content: json.reply || json.error || 'Yanıt alınamadı.',
          actions: json.proposedActions || [],
          appliedIdx: [],
        },
      ]);
    } finally {
      setChatBusy(false);
    }
  };

  const applyChatAction = async (msgIdx: number, actionIdx: number, action: ProposedAction) => {
    if (!data) return;
    if (action.kind === 'set_paused') {
      await patchPlaybook({ paused: action.paused }, action.label);
    } else if (action.kind === 'set_daily_target') {
      await patchPlaybook({ dailyPostTarget: action.dailyPostTarget }, action.label);
    } else if (action.kind === 'set_autonomy_mode') {
      await patchPlaybook({ autonomyMode: action.autonomyMode }, action.label);
    } else if (action.kind === 'add_directive') {
      const next = [
        {
          id: `dir-${Date.now()}`,
          instruction: action.instruction,
          createdAt: new Date().toISOString(),
          active: true,
        },
        ...data.playbook.directives,
      ];
      await patchPlaybook({ directives: next }, 'Direktif eklendi.');
    } else if (action.kind === 'add_critic_rule') {
      const next: CriticRule[] = [
        ...data.playbook.criticRules,
        {
          id: `rule-${Date.now()}`,
          label: action.ruleLabel,
          rule: action.rule,
          enabled: true,
          severity: 'hard',
        },
      ];
      await patchPlaybook({ criticRules: next }, 'Editör kuralı eklendi.');
    } else if (action.kind === 'trigger_video') {
      await triggerWorkflow('publish.yml', action.prompt);
    } else if (action.kind === 'trigger_trends') {
      await triggerWorkflow('trends.yml');
    }

    setChatHistory((prev) =>
      prev.map((m, i) =>
        i === msgIdx ? { ...m, appliedIdx: [...(m.appliedIdx || []), actionIdx] } : m,
      ),
    );
  };

  if (needsLogin) {
    return (
      <div
        style={{
          minHeight: '100dvh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 20,
        }}
      >
        <form
          onSubmit={(e) => void handleLogin(e)}
          className="panel"
          style={{ width: '100%', maxWidth: 380 }}
        >
          <div className="panel-head">
            <span className="brand-mark">
              GrowthSide<i>.</i>
            </span>
            <span className="meta-line">Admin</span>
          </div>
          <div className="panel-body section-stack" style={{ gap: 12 }}>
            <input
              className="field"
              type="email"
              required
              placeholder="Admin e-posta"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
            />
            <input
              className="field"
              type="password"
              required
              placeholder="Şifre"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
            />
            {loginError && (
              <div style={{ fontSize: 12.5, color: 'var(--rose)' }}>{loginError}</div>
            )}
            <button
              className="btn btn-primary"
              type="submit"
              disabled={loginBusy}
              style={{ width: '100%' }}
            >
              {loginBusy ? 'Giriş yapılıyor...' : 'Giriş Yap'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="empty-state" style={{ paddingTop: 120 }}>
        GrowthSide yükleniyor...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="empty-state section-stack" style={{ paddingTop: 100, alignItems: 'center' }}>
        <div>Panel verisi alınamadı.</div>
        {loadError && (
          <div className="quote-box mono" style={{ maxWidth: 640, textAlign: 'left' }}>
            {loadError}
          </div>
        )}
        <div className="row-wrap">
          <button className="btn btn-primary btn-sm" onClick={() => void loadState()}>
            Tekrar Dene
          </button>
          <button
            className="btn btn-sm"
            onClick={() => {
              sessionStorage.removeItem('gs_token');
              setAuthToken('');
              setNeedsLogin(true);
            }}
          >
            Tekrar Giriş Yap
          </button>
        </div>
      </div>
    );
  }

  const pb = data.playbook;
  const failedCalls = data.telemetry.filter((t) => !t.ok).length;
  const quotaPct = Math.min(100, (data.youtubeQuotaUsedToday / 10000) * 100);
  const queuedCount = data.videos.filter((v) => v.status === 'queued').length;

  // Latest metric snapshot & attribution count per video for deep numeric views
  const latestMetricByVideo = new Map<string, MetricsSnapshot>();
  for (const m of data.metrics) {
    if (!latestMetricByVideo.has(m.videoId)) {
      latestMetricByVideo.set(m.videoId, m);
    }
  }
  const attrCountByVideo = new Map<string, number>();
  for (const a of data.attributions) {
    attrCountByVideo.set(a.videoId, (attrCountByVideo.get(a.videoId) || 0) + 1);
  }

  // Format-level numeric performance aggregation
  const formatPerfRows = Object.entries(pb.formatWeights).map(([fmt, w]) => {
    const vids = data.videos.filter((v) => v.plan.dna.format === fmt);
    const snaps = vids
      .map((v) => latestMetricByVideo.get(v.id))
      .filter((m): m is MetricsSnapshot => Boolean(m));
    const avgViews =
      snaps.length > 0
        ? Math.round(snaps.reduce((a, m) => a + m.views, 0) / snaps.length)
        : 0;
    const retSnaps = snaps.filter((m) => m.averageViewPercentage != null);
    const avgRet =
      retSnaps.length > 0
        ? (
            retSnaps.reduce((a, m) => a + (m.averageViewPercentage || 0), 0) /
            retSnaps.length
          ).toFixed(1)
        : '—';
    const attrs = vids.reduce((a, v) => a + (attrCountByVideo.get(v.id) || 0), 0);
    return { fmt, weight: w.weight, count: vids.length, avgViews, avgRet, attrs };
  });

  const navItems: Array<{
    id: TabId;
    label: string;
    short: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: 'overview', label: 'Genel Bakış', short: 'Genel', icon: <IconGrid /> },
    {
      id: 'videos',
      label: 'Videolar',
      short: 'Videolar',
      icon: <IconFilm />,
      count: data.videos.length,
    },
    { id: 'playbook', label: 'Editör & Playbook', short: 'Playbook', icon: <IconSliders /> },
    {
      id: 'trends',
      label: 'Gündem',
      short: 'Gündem',
      icon: <IconTrend />,
      count: data.trends.filter((t) => t.status === 'pending').length,
    },
    { id: 'chat', label: 'Sohbet', short: 'Sohbet', icon: <IconChat /> },
  ];

  const title = PAGE_TITLE[tab];

  return (
    <div className="app-shell">
      {/* Desktop Left Rail */}
      <aside className="sidebar">
        <div>
          <div className="sidebar-brand">
            <span className="brand-mark">
              GrowthSide<i>.</i>
            </span>
            <button
              className="btn btn-ghost btn-sm"
              aria-label="Tema değiştir"
              onClick={() => setTheme((t) => (t === 'obsidian' ? 'paper' : 'obsidian'))}
            >
              {theme === 'obsidian' ? <IconSun /> : <IconMoon />}
            </button>
          </div>

          <nav className="nav-group">
            {navItems.map((item) => (
              <button
                key={item.id}
                className={`nav-btn ${tab === item.id ? 'is-active' : ''}`}
                onClick={() => setTab(item.id)}
              >
                <span className="nav-btn-left">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="nav-count">{item.count}</span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-foot">
          <div className="row-wrap" style={{ justifyContent: 'space-between', padding: '0 4px' }}>
            <span className="status-pill">
              <span className={`dot ${pb.paused ? 'paused' : 'live'}`} />
              {pb.paused ? 'Duraklatıldı' : '7/24 Aktif'}
            </span>
            <span className="meta-line">{data.storeMode}</span>
          </div>

          <button
            className={`btn btn-sm ${pb.paused ? 'btn-primary' : 'btn-danger'}`}
            style={{ width: '100%' }}
            onClick={() =>
              void patchPlaybook(
                { paused: !pb.paused },
                pb.paused ? 'Sistem aktifleştirildi.' : 'Sistem duraklatıldı.',
              )
            }
          >
            {pb.paused ? 'Sistemi Başlat' : 'Üretimi Duraklat'}
          </button>

          <button
            className="btn btn-ghost btn-sm"
            style={{ width: '100%', justifyContent: 'flex-start' }}
            onClick={() => void downloadExport('md')}
          >
            <IconDownload />
            Analiz Paketi (.md)
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="mobile-bar">
        <span className="brand-mark">
          GrowthSide<i>.</i>
        </span>
        <div className="row-wrap">
          <span className="status-pill">
            <span className={`dot ${pb.paused ? 'paused' : 'live'}`} />
            {pb.paused ? 'Duraklatıldı' : 'Aktif'}
          </span>
          <button
            className="btn btn-ghost btn-sm"
            aria-label="Tema değiştir"
            onClick={() => setTheme((t) => (t === 'obsidian' ? 'paper' : 'obsidian'))}
          >
            {theme === 'obsidian' ? <IconSun /> : <IconMoon />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="main-area">
        <div className="main-inner">
          <div className="page-header">
            <h1 className="page-title">{title}</h1>

            {tab === 'overview' && (
              <div className="row-wrap">
                <button
                  className="btn"
                  onClick={() => setShowCustomForm((s) => !s)}
                >
                  <IconPlus />
                  Özel İstek
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => void triggerWorkflow('publish.yml')}
                >
                  Video Üret
                </button>
              </div>
            )}

            {tab === 'trends' && (
              <button
                className="btn btn-primary"
                onClick={() => void triggerWorkflow('trends.yml')}
              >
                Gündemi Tara
              </button>
            )}
          </div>

          {/* ---------------- TAB 1: OVERVIEW ---------------- */}
          {tab === 'overview' && (
            <div className="section-stack">
              {showCustomForm && (
                <section className="panel">
                  <div className="panel-head">
                    <h2 className="panel-title">Tek Seferlik Video İsteği</h2>
                    <span className="meta-line">Metin veya Referans Video</span>
                  </div>
                  <div className="panel-body section-stack" style={{ gap: 12 }}>
                    <input
                      className="field"
                      placeholder="Ör. Bu şakayı /odak masasına uygula (veya tek seferlik video fikri)"
                      value={customPrompt}
                      onChange={(e) => setCustomPrompt(e.target.value)}
                    />
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <div className="segmented">
                        {(
                          [
                            ['next_slot', 'Sıradaki Saat'],
                            ['immediate', 'Hemen Yükle'],
                            ['custom_time', 'Şu Tarih/Saat'],
                          ] as const
                        ).map(([m, lbl]) => (
                          <button
                            key={m}
                            className={`seg-btn ${timingMode === m ? 'is-active' : ''}`}
                            style={{ padding: '5px 10px', fontSize: 12 }}
                            onClick={() => setTimingMode(m)}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                      {timingMode === 'custom_time' && (
                        <input
                          className="field"
                          type="datetime-local"
                          style={{ width: 220 }}
                          value={customPublishAt}
                          onChange={(e) => setCustomPublishAt(e.target.value)}
                        />
                      )}
                    </div>
                    <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                      <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0] || null;
                            setRefVideoFile(f);
                            setRefBlueprint(null);
                            if (f) setAllowFreeformMeme(true);
                          }}
                        />
                        {refVideoFile ? `Video: ${refVideoFile.name}` : 'Video Seç (.mp4/.mov)'}
                      </label>

                      {refVideoFile && (
                        <label
                          className="row-wrap"
                          style={{ fontSize: 12.5, color: 'var(--ink-2)', cursor: 'pointer' }}
                        >
                          <input
                            type="checkbox"
                            checked={allowFreeformMeme}
                            onChange={(e) => setAllowFreeformMeme(e.target.checked)}
                          />
                          Direkt bu videoyu kullan (tasarım ekleme)
                        </label>
                      )}

                      <button
                        className="btn btn-primary btn-sm"
                        disabled={remixBusy}
                        onClick={() => void submitOneOffRequest()}
                      >
                        {remixBusy
                          ? allowFreeformMeme
                            ? 'Yükleniyor...'
                            : 'Analiz ediliyor...'
                          : refVideoFile
                            ? allowFreeformMeme
                              ? 'Direkt Videoyla Üret'
                              : 'İlham Al (Analiz Et)'
                            : 'Üretime Gönder'}
                      </button>
                    </div>

                    {refBlueprint && (
                      <div className="quote-box" style={{ marginTop: 0 }}>
                        <div className="meta-line" style={{ marginBottom: 4 }}>
                          Referans: {refBlueprint.blueprint.fileName}
                        </div>
                        <div>
                          <strong>Kanca:</strong> {refBlueprint.blueprint.hookMechanic}
                        </div>
                        <div>
                          <strong>YKSide Uyarlaması:</strong>{' '}
                          {refBlueprint.blueprint.yksideAdaptation}
                        </div>
                        <div className="row-wrap" style={{ marginTop: 10 }}>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={async () => {
                              await triggerWorkflow('publish.yml', refBlueprint.readyPrompt);
                              setRefBlueprint(null);
                              setCustomPrompt('');
                              setAllowFreeformMeme(false);
                              setShowCustomForm(false);
                            }}
                          >
                            Bu Planla Video Üret
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => setRefBlueprint(null)}
                          >
                            İptal
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* 4 KPI Tiles */}
              {(pb.pendingQuestions || []).filter((q) => !q.answer).length > 0 && (
                <section className="panel" style={{ borderColor: 'var(--accent)' }}>
                  <div className="panel-head">
                    <h2 className="panel-title">Sistemin Sana Sorusu Var</h2>
                    <span className="meta-line">Tek dokunuşla yön ver</span>
                  </div>
                  <div className="panel-body section-stack" style={{ gap: 12 }}>
                    {(pb.pendingQuestions || [])
                      .filter((q) => !q.answer)
                      .slice(0, 2)
                      .map((q) => (
                        <div key={q.id} className="section-stack" style={{ gap: 8 }}>
                          <div style={{ fontWeight: 600, fontSize: 14.5 }}>{q.question}</div>
                          {q.context && (
                            <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{q.context}</div>
                          )}
                          <div className="row-wrap" style={{ gap: 8 }}>
                            {q.options.map((opt) => (
                              <button
                                key={opt}
                                className="btn btn-sm btn-primary"
                                onClick={() => void answerSystemQuestion(q.id, opt)}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                  </div>
                </section>
              )}

              <div className="kpi-grid">
                <div className="kpi-tile">
                  <span className="kpi-label">YouTube Kota</span>
                  <span className="kpi-value">{data.youtubeQuotaUsedToday}</span>
                  <div className="meter-track">
                    <div className="meter-fill" style={{ width: `${quotaPct}%` }} />
                  </div>
                  <span className="kpi-sub">/ 10.000 günlük</span>
                </div>

                <div className="kpi-tile">
                  <span className="kpi-label">Kayıtlı Video</span>
                  <span className="kpi-value">{data.videos.length}</span>
                  <span className="kpi-sub">{queuedCount} onay bekliyor</span>
                </div>

                <div className="kpi-tile">
                  <span className="kpi-label">API Sağlığı</span>
                  <span className="kpi-value">{data.telemetry.length}</span>
                  <span
                    className="kpi-sub"
                    style={{ color: failedCalls > 0 ? 'var(--rose)' : 'var(--emerald)' }}
                  >
                    {failedCalls} hata kaydı
                  </span>
                </div>

                <div className="kpi-tile">
                  <span className="kpi-label">Site Dönüşümü</span>
                  <span className="kpi-value">{data.attributions.length}</span>
                  <span className="kpi-sub">?src=yt_* tıklama</span>
                </div>
              </div>

              {/* Control & Export */}
              <div className="split-2">
                <section className="panel">
                  <div className="panel-head">
                    <h2 className="panel-title">Otonomi Modu</h2>
                    <span className="meta-line">
                      {pb.dailyPostTarget} hedef / maks {pb.maxDailyVideos}
                    </span>
                  </div>
                  <div className="panel-body section-stack" style={{ gap: 14 }}>
                    <div className="segmented" style={{ width: '100%' }}>
                      {(
                        [
                          ['approval_required', 'Onay Kuyruğu'],
                          ['hybrid', 'Hibrit'],
                          ['full_auto', 'Tam Otonom'],
                        ] as Array<[PlaybookState['autonomyMode'], string]>
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          className={`seg-btn ${pb.autonomyMode === mode ? 'is-active' : ''}`}
                          onClick={() =>
                            void patchPlaybook(
                              { autonomyMode: mode },
                              `Otonomi modu: ${label}`,
                            )
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                      {pb.autonomyMode === 'approval_required' &&
                        'Videolar üretilir, sen Videolar sekmesinden onaylamadan YouTube’a yüklenmez.'}
                      {pb.autonomyMode === 'hybrid' &&
                        'Standart formatlar otomatik yayınlanır; gündem ve viral videolar onayına düşer.'}
                      {pb.autonomyMode === 'full_auto' &&
                        'Sistem 7/24 üretir, Editör’den geçirir ve günlük tavan içinde otomatik yayınlar.'}
                    </div>
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-head">
                    <h2 className="panel-title">Veri Dışa Aktarımı</h2>
                    <div className="segmented">
                      {(
                        [
                          [14, '14g'],
                          [30, '30g'],
                          [90, '90g'],
                          [0, 'Tümü'],
                        ] as Array<[number, string]>
                      ).map(([d, lbl]) => (
                        <button
                          key={d}
                          className={`seg-btn ${windowDays === d ? 'is-active' : ''}`}
                          style={{ padding: '4px 9px', fontSize: 11.5 }}
                          onClick={() => setWindowDays(d)}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="panel-body section-stack" style={{ gap: 14 }}>
                    <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>
                      Tüm video DNA&apos;ları, Editör yorumları, yorumlar ve API loglarını
                      tek dosyada indirip harici modellere analiz ettir.
                    </div>
                    <div className="row-wrap">
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => void downloadExport('md')}
                      >
                        <IconDownload />
                        Markdown (.md)
                      </button>
                      <button
                        className="btn btn-sm"
                        onClick={() => void downloadExport('json')}
                      >
                        <IconDownload />
                        Ham JSON (.json)
                      </button>
                    </div>
                  </div>
                </section>
              </div>

              {/* Deep Numeric Format Performance Table */}
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">Format Performans Tablosu</h2>
                  <button
                    className="btn btn-sm"
                    onClick={() => void triggerWorkflow('analyze.yml')}
                  >
                    Metrikleri Çek
                  </button>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Format</th>
                        <th className="num">Video</th>
                        <th className="num">Ağırlık</th>
                        <th className="num">Ort. İzlenme</th>
                        <th className="num">Ort. %</th>
                        <th className="num">Site Tıklama</th>
                      </tr>
                    </thead>
                    <tbody>
                      {formatPerfRows.map((row) => (
                        <tr key={row.fmt}>
                          <td className="mono" style={{ color: 'var(--ink)' }}>
                            {row.fmt}
                          </td>
                          <td className="num">{row.count}</td>
                          <td className="num">{row.weight.toFixed(2)}</td>
                          <td className="num">{row.avgViews}</td>
                          <td className="num">{row.avgRet === '—' ? '—' : `%${row.avgRet}`}</td>
                          <td className="num">{row.attrs}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Deep API Telemetry Table */}
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">API Telemetri Kayıtları</h2>
                  <span className="meta-line">Son {Math.min(12, data.telemetry.length)} çağrı</span>
                </div>
                {data.telemetry.length === 0 ? (
                  <div className="empty-state">Henüz API telemetri kaydı yok.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Servis</th>
                          <th>İşlem</th>
                          <th className="num">Token / Kota</th>
                          <th className="num">Süre</th>
                          <th className="num">Durum</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.telemetry.slice(0, 12).map((t) => (
                          <tr key={t.id}>
                            <td className="mono" style={{ color: 'var(--ink)' }}>
                              {t.service}
                            </td>
                            <td className="mono">{t.operation}</td>
                            <td className="num">
                              {t.quotaUnits
                                ? `${t.quotaUnits} kota`
                                : t.promptTokens || t.outputTokens
                                  ? `${t.promptTokens || 0}/${t.outputTokens || 0}`
                                  : '—'}
                            </td>
                            <td className="num">{t.latencyMs}ms</td>
                            <td className="num">
                              <span
                                style={{ color: t.ok ? 'var(--emerald)' : 'var(--rose)' }}
                              >
                                {t.ok ? 'OK' : t.errorMessage || 'HATA'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Run Logs */}
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">Son Çalışma Kayıtları</h2>
                  <span className="meta-line">{data.runs.length} kayıt</span>
                </div>
                {data.runs.length === 0 ? (
                  <div className="empty-state">Henüz otomatik çalışma kaydı oluşmadı.</div>
                ) : (
                  <div className="list-divide">
                    {data.runs.slice(0, 8).map((r) => (
                      <div key={r.id} className="list-row">
                        <div className="row-wrap">
                          <span
                            className={`dot ${
                              r.status === 'success'
                                ? 'live'
                                : r.status === 'failed'
                                  ? 'paused'
                                  : 'warn'
                            }`}
                          />
                          <span className="mono" style={{ fontSize: 12 }}>
                            {r.workflow}
                          </span>
                          <span style={{ color: 'var(--ink-2)', fontSize: 13 }}>{r.summary}</span>
                        </div>
                        <span className="meta-line">{r.durationMs}ms</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ---------------- TAB 2: VIDEOS & COMMENTS ---------------- */}
          {tab === 'videos' && (
            <div className="section-stack">
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">Video Kuyruğu & Arşiv</h2>
                  <span className="meta-line">{data.videos.length} video</span>
                </div>
                {data.videos.length === 0 ? (
                  <div className="empty-state">Henüz kaydedilmiş video yok.</div>
                ) : (
                  <div className="list-divide">
                    {data.videos.map((v) => {
                      const badge = getVideoStatusBadge(v);
                      const cleanLink = resolveVideoDescriptionLink(v.plan, YKSIDE_BRAND_LINKS);
                      const totalSec = v.plan.slides.reduce((s, sl) => s + sl.durationSec, 0);
                      const ytShortsUrl = v.externalVideoId
                        ? `https://youtube.com/shorts/${v.externalVideoId}`
                        : null;
                      const ytStudioUrl = v.externalVideoId
                        ? `https://studio.youtube.com/video/${v.externalVideoId}/edit`
                        : null;
                      const isExpanded = expandedVideoId === v.id;
                      const m = latestMetricByVideo.get(v.id);
                      const attrs = attrCountByVideo.get(v.id) || 0;

                      return (
                        <div
                          key={v.id}
                          className="list-row"
                          style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}
                        >
                          <div
                            className="row-wrap"
                            style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
                          >
                            <div style={{ flex: 1, minWidth: 220 }}>
                              <div style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.35 }}>
                                {ytShortsUrl ? (
                                  <a
                                    href={ytShortsUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{
                                      color: 'var(--ink)',
                                      textDecoration: 'none',
                                    }}
                                  >
                                    {v.plan.youtubeTitle}
                                  </a>
                                ) : (
                                  v.plan.youtubeTitle
                                )}
                              </div>
                              <div className="meta-line" style={{ marginTop: 4 }}>
                                {FORMAT_LABELS[v.plan.dna.format] || v.plan.dna.format} · ~
                                {Math.round(totalSec)}s · {v.plan.slides.length} sahne · Link:{' '}
                                {getLinkBadgeLabel(cleanLink)}
                                {v.plan.audioFile
                                  ? ` · Ses: ${
                                      v.plan.audioFile === 'silent'
                                        ? 'Sessiz'
                                        : v.plan.audioFile === 'sfx_transitions'
                                          ? 'UI Ses Efekti'
                                          : v.plan.audioFile
                                    }`
                                  : ''}
                              </div>
                            </div>
                            <span className="status-pill">
                              <span className={`dot ${badge.dot}`} />
                              {badge.label}
                            </span>
                          </div>

                          {(m || attrs > 0) && (
                            <div className="metric-strip">
                              <span>
                                İzlenme: <strong>{m?.views ?? 0}</strong>
                              </span>
                              <span>
                                Ort. %:{' '}
                                <strong>
                                  {m?.averageViewPercentage != null
                                    ? `%${m.averageViewPercentage}`
                                    : '—'}
                                </strong>
                              </span>
                              <span>
                                Süre:{' '}
                                <strong>
                                  {m?.averageViewDurationSec != null
                                    ? `${m.averageViewDurationSec}s`
                                    : '—'}
                                </strong>
                              </span>
                              <span>
                                Beğeni: <strong>{m?.likes ?? 0}</strong>
                              </span>
                              <span>
                                Yorum: <strong>{m?.commentsCount ?? 0}</strong>
                              </span>
                              <span>
                                Abone: <strong>+{m?.subscribersGained ?? 0}</strong>
                              </span>
                            </div>
                          )}

                          {v.plan.critic && (
                            <div className="quote-box">
                              <div className="meta-line" style={{ marginBottom: 4 }}>
                                Editör · Doğallık {v.plan.critic.scores.naturalness} · Kanca{' '}
                                {v.plan.critic.scores.hookPower} · Netlik{' '}
                                {v.plan.critic.scores.clarity} · Marka{' '}
                                {v.plan.critic.scores.brandFit}
                              </div>
                              &ldquo;{v.plan.critic.verdict}&rdquo;
                            </div>
                          )}

                          <div className="row-wrap" style={{ gap: 8 }}>
                            {ytShortsUrl && (
                              <a
                                href={ytShortsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-primary btn-sm"
                                style={{ textDecoration: 'none' }}
                              >
                                <IconExternalLink />
                                YouTube&apos;da Aç
                              </a>
                            )}
                            {ytStudioUrl && (
                              <a
                                href={ytStudioUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-sm"
                                style={{ textDecoration: 'none' }}
                              >
                                Studio&apos;da Düzenle
                              </a>
                            )}
                            <button
                              className="btn btn-sm"
                              onClick={() =>
                                setExpandedVideoId(isExpanded ? null : v.id)
                              }
                            >
                              <IconChevronDown />
                              {isExpanded
                                ? 'Senaryoyu Gizle'
                                : `Senaryoyu Gör (${v.plan.slides.length})`}
                            </button>
                            {v.status === 'queued' && (
                              <>
                                <button
                                  className="btn btn-primary btn-sm"
                                  onClick={() => void updateVideoStatus(v.id, 'approved')}
                                >
                                  Onayla
                                </button>
                                <button
                                  className="btn btn-danger btn-sm"
                                  onClick={() => void updateVideoStatus(v.id, 'rejected')}
                                >
                                  Reddet
                                </button>
                              </>
                            )}
                            <button
                              className="btn btn-sm"
                              onClick={() => void pinVideoFor3Days(v)}
                            >
                              3 Gün Sabitle
                            </button>
                            {(() => {
                              const fb = (pb.feedbackHistory || []).find((f) => f.videoId === v.id);
                              return (
                                <>
                                  <button
                                    className={`btn btn-sm ${fb?.rating === 'good' ? 'btn-primary' : ''}`}
                                    onClick={() => void saveVideoFeedback(v, 'good', 'Doğal ve kaliteli')}
                                  >
                                    {fb?.rating === 'good' ? 'İyi ✓' : 'İyi'}
                                  </button>
                                  <button
                                    className={`btn btn-sm ${fb?.rating === 'bad' ? 'btn-danger' : ''}`}
                                    onClick={() =>
                                      setRatingTargetId(ratingTargetId === v.id ? null : v.id)
                                    }
                                  >
                                    {fb?.rating === 'bad'
                                      ? `Kötü (${fb.reasons[0] || ''})`
                                      : 'Kötü'}
                                  </button>
                                </>
                              );
                            })()}
                          </div>

                          {ratingTargetId === v.id && (
                            <div className="quote-box" style={{ marginTop: 2 }}>
                              <div className="meta-line" style={{ marginBottom: 6 }}>
                                NEDEN KÖTÜ? (SİSTEM BUNU ÖĞRENECEK)
                              </div>
                              <div className="row-wrap" style={{ gap: 6 }}>
                                {[
                                  'Tekrar ediyor',
                                  'Dil yapay/bozuk',
                                  'Ürünü göstermiyor',
                                  'Başlık-içerik uyumsuz',
                                  'Görsel zayıf',
                                ].map((reason) => (
                                  <button
                                    key={reason}
                                    className="btn btn-danger btn-sm"
                                    onClick={() => void saveVideoFeedback(v, 'bad', reason)}
                                  >
                                    {reason}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {isExpanded && (
                            <div
                              className="quote-box"
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 10,
                                marginTop: 2,
                              }}
                            >
                              <div>
                                <div className="meta-line" style={{ marginBottom: 3 }}>
                                  HİPOTEZ
                                </div>
                                <div style={{ fontSize: 13, color: 'var(--ink)' }}>
                                  {v.plan.dna.hypothesis}
                                </div>
                              </div>

                              <div>
                                <div className="meta-line" style={{ marginBottom: 4 }}>
                                  SAHNE AKIŞI
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                                  {v.plan.slides.map((sl, idx) => {
                                    const sum = summarizeSlide(sl);
                                    return (
                                      <div
                                        key={idx}
                                        style={{
                                          fontSize: 12.5,
                                          display: 'flex',
                                          gap: 8,
                                          alignItems: 'baseline',
                                        }}
                                      >
                                        <span className="mono" style={{ color: 'var(--ink-3)', minWidth: 32 }}>
                                          {idx + 1}. ({sl.durationSec}s)
                                        </span>
                                        <span
                                          className="mono"
                                          style={{ color: 'var(--accent)', minWidth: 88 }}
                                        >
                                          {sum.tag}
                                        </span>
                                        <span style={{ color: 'var(--ink-2)' }}>{sum.text}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              <div>
                                <div className="meta-line" style={{ marginBottom: 3 }}>
                                  AÇIKLAMA & LİNK
                                </div>
                                <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                                  {v.plan.youtubeDescription}
                                </div>
                                <a
                                  href={cleanLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="mono"
                                  style={{
                                    display: 'inline-block',
                                    marginTop: 4,
                                    fontSize: 12,
                                    color: 'var(--accent)',
                                  }}
                                >
                                  {cleanLink}
                                </a>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">Yorumlar</h2>
                  <span className="meta-line">{data.comments.length} yorum</span>
                </div>
                {data.comments.length === 0 ? (
                  <div className="empty-state">
                    YouTube API bağlandığında yorumlar otomatik burada toplanır.
                  </div>
                ) : (
                  <div className="list-divide">
                    {data.comments.slice(0, 15).map((c) => (
                      <div key={c.id} className="list-row">
                        <div>
                          <span style={{ fontWeight: 600 }}>{c.author}</span>
                          <span style={{ color: 'var(--ink-2)', marginLeft: 8 }}>{c.text}</span>
                        </div>
                        <span className="meta-line">{c.likeCount} beğeni</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ---------------- TAB 3: CRITIC RULES & PLAYBOOK ---------------- */}
          {tab === 'playbook' && (
            <div className="section-stack">
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">Editör Yönergeleri</h2>
                  <button
                    className="btn btn-sm"
                    onClick={() => setShowRuleForm((s) => !s)}
                  >
                    <IconPlus />
                    Kural Ekle
                  </button>
                </div>

                {showRuleForm && (
                  <div
                    className="panel-body section-stack"
                    style={{ borderBottom: '1px solid var(--line)', gap: 10 }}
                  >
                    <div className="split-2">
                      <input
                        className="field"
                        placeholder="Kural başlığı (ör. Kısa Kanca)"
                        value={newRuleLabel}
                        onChange={(e) => setNewRuleLabel(e.target.value)}
                      />
                      <input
                        className="field"
                        placeholder="Editöre talimat (ör. İlk cümle en fazla 5 kelime)"
                        value={newRuleText}
                        onChange={(e) => setNewRuleText(e.target.value)}
                      />
                    </div>
                    <div>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          if (!newRuleLabel.trim() || !newRuleText.trim()) return;
                          const next: CriticRule[] = [
                            ...pb.criticRules,
                            {
                              id: `rule-${Date.now()}`,
                              label: newRuleLabel.trim(),
                              rule: newRuleText.trim(),
                              enabled: true,
                              severity: 'hard',
                            },
                          ];
                          setNewRuleLabel('');
                          setNewRuleText('');
                          setShowRuleForm(false);
                          void patchPlaybook({ criticRules: next }, 'Editör kuralı eklendi.');
                        }}
                      >
                        Kaydet
                      </button>
                    </div>
                  </div>
                )}

                <div className="list-divide">
                  {pb.criticRules.map((rule) => (
                    <div key={rule.id} className="list-row">
                      <div style={{ flex: 1 }}>
                        <div className="row-wrap" style={{ marginBottom: 4 }}>
                          <span className={`dot ${rule.enabled ? 'live' : 'paused'}`} />
                          <span style={{ fontWeight: 600 }}>{rule.label}</span>
                          <span className="meta-line">{rule.severity}</span>
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{rule.rule}</div>
                      </div>
                      <div className="row-wrap">
                        <button
                          className="btn btn-sm"
                          onClick={() => {
                            const next = pb.criticRules.map((r) =>
                              r.id === rule.id ? { ...r, enabled: !r.enabled } : r,
                            );
                            void patchPlaybook({ criticRules: next }, 'Kural güncellendi.');
                          }}
                        >
                          {rule.enabled ? 'Kapat' : 'Aç'}
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            const next = pb.criticRules.filter((r) => r.id !== rule.id);
                            void patchPlaybook({ criticRules: next }, 'Kural silindi.');
                          }}
                        >
                          Sil
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <div className="split-2">
                <section className="panel">
                  <div className="panel-head">
                    <h2 className="panel-title">Direktifler</h2>
                    <span className="meta-line">Kalıcı 7/24 yön</span>
                  </div>
                  <div className="panel-body section-stack" style={{ gap: 12 }}>
                    <div className="row-wrap">
                      <input
                        className="field"
                        style={{ flex: 1 }}
                        placeholder="Ör. Bu hafta /odak soru tahtasına odaklan"
                        value={newDirective}
                        onChange={(e) => setNewDirective(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') void addPermanentDirective();
                        }}
                      />
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => void addPermanentDirective()}
                      >
                        Ekle
                      </button>
                    </div>
                    {pb.directives.length === 0 ? (
                      <div className="meta-line">Aktif direktif yok.</div>
                    ) : (
                      pb.directives.map((d) => (
                        <div
                          key={d.id}
                          className="row-wrap"
                          style={{
                            justifyContent: 'space-between',
                            padding: '10px 12px',
                            borderRadius: 10,
                            background: 'var(--bg-subtle)',
                            border: '1px solid var(--line)',
                          }}
                        >
                          <span style={{ fontSize: 13 }}>{d.instruction}</span>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() =>
                              void patchPlaybook(
                                { directives: pb.directives.filter((x) => x.id !== d.id) },
                                'Direktif kaldırıldı.',
                              )
                            }
                          >
                            Sil
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-head">
                    <h2 className="panel-title">Sakin Format Ağırlıkları</h2>
                    <span className="meta-line">keşif %{Math.round(pb.exploreRatio * 100)}</span>
                  </div>
                  <div className="panel-body section-stack" style={{ gap: 14 }}>
                    {Object.entries(pb.formatWeights).map(([k, v]) => (
                      <div key={k}>
                        <div
                          className="row-wrap"
                          style={{ justifyContent: 'space-between', marginBottom: 6 }}
                        >
                          <span className="mono" style={{ fontSize: 12 }}>
                            {k}
                          </span>
                          <span className="meta-line">
                            {v.weight.toFixed(2)} · %{Math.round(v.confidence * 100)} ({v.samples})
                          </span>
                        </div>
                        <div className="meter-track">
                          <div
                            className="meter-fill"
                            style={{ width: `${Math.min(100, (v.weight / 2) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Weekday / Weekend Schedule Editor */}
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">Yayın Saatleri (TR · Europe/Istanbul)</h2>
                  <span className="meta-line">Aksi söylenmedikçe otomatik</span>
                </div>
                <div className="panel-body split-2">
                  <div className="section-stack" style={{ gap: 10 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>Hafta İçi</div>
                    <div className="row-wrap">
                      {pb.schedule.weekdaySlots.map((slot) => (
                        <span key={slot} className="status-pill">
                          {slot}
                          <button
                            className="btn-ghost"
                            style={{ border: 0, cursor: 'pointer', color: 'var(--ink-3)', padding: 0 }}
                            onClick={() =>
                              void patchPlaybook(
                                {
                                  schedule: {
                                    ...pb.schedule,
                                    weekdaySlots: pb.schedule.weekdaySlots.filter((s) => s !== slot),
                                  },
                                },
                                `${slot} kaldırıldı.`,
                              )
                            }
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="row-wrap">
                      <input
                        className="field"
                        type="time"
                        style={{ width: 130 }}
                        value={newWeekdaySlot}
                        onChange={(e) => setNewWeekdaySlot(e.target.value)}
                      />
                      <button
                        className="btn btn-sm"
                        onClick={() => {
                          if (!newWeekdaySlot || pb.schedule.weekdaySlots.includes(newWeekdaySlot)) return;
                          void patchPlaybook(
                            {
                              schedule: {
                                ...pb.schedule,
                                weekdaySlots: [...pb.schedule.weekdaySlots, newWeekdaySlot].sort(),
                              },
                            },
                            `Hafta içi saat eklendi: ${newWeekdaySlot}`,
                          );
                        }}
                      >
                        + Ekle
                      </button>
                    </div>
                  </div>

                  <div className="section-stack" style={{ gap: 10 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>Hafta Sonu</div>
                    <div className="row-wrap">
                      {pb.schedule.weekendSlots.map((slot) => (
                        <span key={slot} className="status-pill">
                          {slot}
                          <button
                            className="btn-ghost"
                            style={{ border: 0, cursor: 'pointer', color: 'var(--ink-3)', padding: 0 }}
                            onClick={() =>
                              void patchPlaybook(
                                {
                                  schedule: {
                                    ...pb.schedule,
                                    weekendSlots: pb.schedule.weekendSlots.filter((s) => s !== slot),
                                  },
                                },
                                `${slot} kaldırıldı.`,
                              )
                            }
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    <div className="row-wrap">
                      <input
                        className="field"
                        type="time"
                        style={{ width: 130 }}
                        value={newWeekendSlot}
                        onChange={(e) => setNewWeekendSlot(e.target.value)}
                      />
                      <button
                        className="btn btn-sm"
                        onClick={() => {
                          if (!newWeekendSlot || pb.schedule.weekendSlots.includes(newWeekendSlot)) return;
                          void patchPlaybook(
                            {
                              schedule: {
                                ...pb.schedule,
                                weekendSlots: [...pb.schedule.weekendSlots, newWeekendSlot].sort(),
                              },
                            },
                            `Hafta sonu saat eklendi: ${newWeekendSlot}`,
                          );
                        }}
                      >
                        + Ekle
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Weekly Consolidated Learned Notes */}
              <section className="panel">
                <div className="panel-head">
                  <h2 className="panel-title">Öğrenilen Dersler (Haftalık · Maks 8)</h2>
                  <button
                    className="btn btn-sm"
                    onClick={() => void triggerWorkflow('reflect.yml')}
                  >
                    Haftalık Analizi Çalıştır
                  </button>
                </div>
                {pb.learnedNotes.length === 0 ? (
                  <div className="empty-state">
                    Henüz haftalık ders oluşmadı (en az 5 olgun video biriktiğinde otomatik güncellenir).
                  </div>
                ) : (
                  <div className="list-divide">
                    {pb.learnedNotes.map((n) => (
                      <div key={n.id} className="list-row">
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13.5 }}>{n.note}</div>
                          <div className="meta-line" style={{ marginTop: 4 }}>
                            güven %{Math.round(n.confidence * 100)} · {n.createdAt.slice(0, 10)}
                          </div>
                        </div>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() =>
                            void patchPlaybook(
                              { learnedNotes: pb.learnedNotes.filter((x) => x.id !== n.id) },
                              'Ders silindi.',
                            )
                          }
                        >
                          Sil
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ---------------- TAB 4: TRENDS ---------------- */}
          {tab === 'trends' && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">Önerilen Gündem Köprüleri</h2>
                <span className="meta-line">{data.trends.length} öneri</span>
              </div>
              {data.trends.length === 0 ? (
                <div className="empty-state">
                  Henüz gündem önerisi yok. Sağ üstten &ldquo;Gündemi Tara&rdquo;ya basabilirsin.
                </div>
              ) : (
                <div className="list-divide">
                  {data.trends.map((t) => (
                    <div
                      key={t.id}
                      className="list-row"
                      style={{ flexDirection: 'column', alignItems: 'stretch' }}
                    >
                      <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                        <span style={{ fontWeight: 600, fontSize: 15 }}>{t.rawTrend}</span>
                        <span className="status-pill">{t.status}</span>
                      </div>
                      <div style={{ fontSize: 13.5, color: 'var(--ink-2)' }}>{t.bridgeAngle}</div>
                      <div className="quote-box">Kanca: &ldquo;{t.sampleHook}&rdquo;</div>
                      <div className="row-wrap" style={{ marginTop: 6 }}>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            void triggerWorkflow(
                              'publish.yml',
                              `Gündem: ${t.rawTrend}. Köprü: ${t.bridgeAngle}. Kanca: ${t.sampleHook}`,
                            )
                          }
                        >
                          Bundan Video Üret
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={async () => {
                            await apiFetch('/api/trends', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ id: t.id, status: 'dismissed' }),
                            });
                            notify('Öneri geçildi.');
                            await loadState();
                          }}
                        >
                          Geç
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ---------------- TAB 5: CHAT ---------------- */}
          {tab === 'chat' && (
            <section className="panel">
              <div className="panel-head">
                <h2 className="panel-title">Sohbet</h2>
                <div className="segmented">
                  {(
                    [
                      [14, '14g'],
                      [30, '30g'],
                      [90, '90g'],
                      [0, 'Tümü'],
                    ] as Array<[number, string]>
                  ).map(([d, lbl]) => (
                    <button
                      key={d}
                      className={`seg-btn ${windowDays === d ? 'is-active' : ''}`}
                      style={{ padding: '4px 9px', fontSize: 11.5 }}
                      onClick={() => setWindowDays(d)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="chat-viewport">
                {chatHistory.map((m, idx) => (
                  <div key={idx} className={`chat-bubble ${m.role}`}>
                    <div>{m.content}</div>
                    {m.actions && m.actions.length > 0 && (
                      <div
                        className="section-stack"
                        style={{ marginTop: 10, gap: 6 }}
                      >
                        {m.actions.map((act, aIdx) => {
                          const done = m.appliedIdx?.includes(aIdx);
                          return (
                            <div
                              key={aIdx}
                              className="row-wrap"
                              style={{
                                justifyContent: 'space-between',
                                padding: '8px 10px',
                                borderRadius: 8,
                                background: 'var(--surface)',
                                border: '1px solid var(--line)',
                              }}
                            >
                              <span style={{ fontSize: 12.5 }}>{act.label}</span>
                              <button
                                className="btn btn-primary btn-sm"
                                disabled={done}
                                onClick={() => void applyChatAction(idx, aIdx, act)}
                              >
                                {done ? 'Uygulandı' : 'Uygula'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div
                className="panel-body row-wrap"
                style={{ borderTop: '1px solid var(--line)' }}
              >
                <input
                  className="field"
                  style={{ flex: 1 }}
                  placeholder="Sor veya komut ver: ör. Günlük hedefi 1 yap, /odak videosu üret"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void sendChat();
                  }}
                />
                <button
                  className="btn btn-primary"
                  disabled={chatBusy}
                  onClick={() => void sendChat()}
                >
                  <IconSend />
                  {chatBusy ? 'Yazıyor' : 'Gönder'}
                </button>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Mobile Bottom Dock (PWA) */}
      <nav className="mobile-dock" aria-label="Alt menü">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={`dock-btn ${tab === item.id ? 'is-active' : ''}`}
            onClick={() => setTab(item.id)}
          >
            {item.icon}
            <span>{item.short}</span>
          </button>
        ))}
      </nav>

      {/* Floating Toast */}
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
