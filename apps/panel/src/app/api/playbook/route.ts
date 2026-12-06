import { NextResponse } from 'next/server';
import type { PlaybookState } from '@growthside/core';
import { getStore, requireAdmin, safeRoute } from '@/lib/auth';

async function handlePatch(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const body = (await request.json()) as Partial<PlaybookState>;
  const store = getStore();
  const current = await store.getPlaybook();

  const updated: PlaybookState = {
    ...current,
    ...(typeof body.paused === 'boolean' ? { paused: body.paused } : {}),
    ...(body.autonomyMode ? { autonomyMode: body.autonomyMode } : {}),
    ...(typeof body.dailyPostTarget === 'number'
      ? { dailyPostTarget: Math.max(0, Math.min(6, body.dailyPostTarget)) }
      : {}),
    ...(typeof body.maxDailyVideos === 'number'
      ? { maxDailyVideos: Math.max(1, Math.min(6, body.maxDailyVideos)) }
      : {}),
    ...(body.schedule && Array.isArray(body.schedule.weekdaySlots)
      ? { schedule: body.schedule }
      : {}),
    ...(Array.isArray(body.criticRules) ? { criticRules: body.criticRules } : {}),
    ...(Array.isArray(body.directives) ? { directives: body.directives } : {}),
    ...(Array.isArray(body.scheduleOverrides)
      ? { scheduleOverrides: body.scheduleOverrides }
      : {}),
    ...(Array.isArray(body.learnedNotes) ? { learnedNotes: body.learnedNotes } : {}),
  };

  await store.savePlaybook(updated);
  return NextResponse.json({ playbook: updated });
}

export const PATCH = safeRoute(handlePatch);
