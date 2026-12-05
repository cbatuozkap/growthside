import { NextResponse } from 'next/server';
import { getStore, requireAdmin, safeRoute } from '@/lib/auth';

async function handlePatch(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id, status } = (await request.json()) as {
    id: string;
    status: 'approved' | 'dismissed' | 'pending';
  };

  const store = getStore();
  const trends = await store.listTrends(100);
  const updated = trends.map((t) => (t.id === id ? { ...t, status } : t));
  await store.saveTrends(updated);
  return NextResponse.json({ ok: true });
}

export const PATCH = safeRoute(handlePatch);
