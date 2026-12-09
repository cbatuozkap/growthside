import { NextResponse } from 'next/server';
import { ensurePanelEnv, requireAdmin, safeRoute } from '@/lib/auth';

const BUCKET = 'growthside-media';
const ALLOWED_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const MAX_BYTES = 14 * 1024 * 1024; // ~4.4 MB on Vercel Hobby, up to 14 MB locally

async function ensurePublicBucket(supabaseUrl: string, serviceKey: string) {
  const res = await fetch(`${supabaseUrl}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: BUCKET,
      name: BUCKET,
      public: true,
    }),
  });
  // 200/201 created, 409 already exists — both are fine
  if (!res.ok && res.status !== 409) {
    const txt = await res.text();
    // Ignore "already exists" messages returned as 400 by some Supabase versions
    if (!/already exists/i.test(txt)) {
      throw new Error(`Supabase Storage bucket hatası (${res.status}): ${txt.slice(0, 180)}`);
    }
  }
}

async function handlePost(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  ensurePanelEnv();
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: 'SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY tanımlı değil.' },
      { status: 503 },
    );
  }

  const form = await request.formData();
  const file = form.get('video');
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: 'Bir video dosyası seçmelisin (.mp4 / .webm / .mov).' },
      { status: 400 },
    );
  }

  const mimeType = file.type || 'video/mp4';
  if (!ALLOWED_MIME.has(mimeType)) {
    return NextResponse.json(
      { error: `Desteklenmeyen dosya türü: ${mimeType}. MP4, WebM veya MOV yükle.` },
      { status: 400 },
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: 'Video çok büyük (canlı Vercel ortamında 4 MB altı önerilir).' },
      { status: 413 },
    );
  }

  await ensurePublicBucket(supabaseUrl, serviceKey);

  const ext = mimeType === 'video/webm' ? 'webm' : mimeType === 'video/quicktime' ? 'mov' : 'mp4';
  const objectName = `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  const uploadRes = await fetch(`${supabaseUrl}/storage/v1/object/${BUCKET}/${objectName}`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': mimeType,
      'x-upsert': 'true',
    },
    body: bytes,
  });

  if (!uploadRes.ok) {
    const txt = await uploadRes.text();
    return NextResponse.json(
      { error: `Video yükleme hatası (${uploadRes.status}): ${txt.slice(0, 200)}` },
      { status: 502 },
    );
  }

  const mediaUrl = `${supabaseUrl}/storage/v1/object/public/${BUCKET}/${objectName}`;
  return NextResponse.json({ ok: true, mediaUrl, fileName: file.name });
}

export const POST = safeRoute(handlePost);
