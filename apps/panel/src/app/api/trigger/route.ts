import { NextResponse } from 'next/server';
import { getStore, requireAdmin, safeRoute } from '@/lib/auth';

const ALLOWED_WORKFLOWS = new Set([
  'publish.yml',
  'analyze.yml',
  'trends.yml',
  'reflect.yml',
  'doctor.yml',
]);

async function handlePost(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { workflow, prompt, publishAt, immediate, mediaUrl, rawMode } = (await request.json()) as {
    workflow: string;
    prompt?: string;
    publishAt?: string;
    immediate?: boolean;
    mediaUrl?: string;
    rawMode?: boolean;
  };

  if (!ALLOWED_WORKFLOWS.has(workflow)) {
    return NextResponse.json({ error: 'Geçersiz workflow.' }, { status: 400 });
  }

  const repo = process.env.GITHUB_REPO; // e.g. "username/growthside"
  const token = process.env.GITHUB_DISPATCH_TOKEN;
  const store = getStore();

  if (!repo || !token) {
    await store.logRun({
      id: `run-${Date.now()}`,
      workflow: 'manual',
      status: 'skipped',
      summary: `Yerel önizleme: ${workflow} tetikleme isteği alındı (GITHUB_REPO / GITHUB_DISPATCH_TOKEN canlıda bağlanacak).`,
      details: prompt ? { prompt } : undefined,
      durationMs: 1,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({
      dispatched: false,
      message:
        'Yerel mod: GITHUB_REPO ve GITHUB_DISPATCH_TOKEN tanımlandığında GitHub Actions anında tetiklenir.',
    });
  }

  const inputs: Record<string, string> = {};
  if (workflow === 'publish.yml') {
    inputs.slot = `manual-${Date.now().toString(36)}`;
    if (prompt) inputs.prompt = prompt;
    if (publishAt) inputs.publish_at = publishAt;
    if (immediate) inputs.immediate = 'true';
    if (mediaUrl) inputs.media_url = mediaUrl;
    if (rawMode) inputs.raw_mode = 'true';
  }

  const res = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/${workflow}/dispatches`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ref: 'main', inputs }),
    },
  );

  if (!res.ok) {
    const txt = await res.text();
    return NextResponse.json(
      { error: `GitHub dispatch hatası (${res.status}): ${txt.slice(0, 200)}` },
      { status: 502 },
    );
  }

  await store.logRun({
    id: `run-${Date.now()}`,
    workflow: 'manual',
    status: 'success',
    summary: `Panelden tetiklendi: ${workflow}`,
    details: inputs,
    durationMs: 1,
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json({ dispatched: true, message: `${workflow} tetiklendi.` });
}

export const POST = safeRoute(handlePost);
