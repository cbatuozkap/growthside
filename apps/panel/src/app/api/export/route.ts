import { NextResponse } from 'next/server';
import { formatExportMarkdown } from '@growthside/core';
import { getStore, requireAdmin, safeRoute } from '@/lib/auth';

async function handleGet(request: Request) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get('format') === 'json' ? 'json' : 'md';
  const rawDays = Number(searchParams.get('days') ?? 14);
  const days = rawDays <= 0 ? 0 : Math.min(365, Math.max(1, rawDays));

  const store = getStore();
  const bundle = await store.buildExportBundle(days);
  const stamp = new Date().toISOString().slice(0, 10);

  if (format === 'json') {
    return new NextResponse(JSON.stringify(bundle, null, 2), {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="growthside-report-${stamp}.json"`,
      },
    });
  }

  return new NextResponse(formatExportMarkdown(bundle), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="growthside-report-${stamp}.md"`,
    },
  });
}

export const GET = safeRoute(handleGet);
