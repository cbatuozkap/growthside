import { NextResponse } from 'next/server';
import { getStore, requireAdmin, safeRoute } from '@/lib/auth';

async function handlePatch(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { id, status } = (await request.json()) as {
    id: string;
    status: 'approved' | 'rejected' | 'queued';
  };

  const store = getStore();
  const list = await store.listVideos(100);
  const found = list.find((v) => v.id === id);
  if (!found) {
    return NextResponse.json({ error: 'Video not found' }, { status: 404 });
  }

  found.status = status;
  await store.saveVideo(found);
  return NextResponse.json({ video: found });
}

export const PATCH = safeRoute(handlePatch);
