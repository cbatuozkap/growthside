import { NextResponse } from 'next/server';
import { createStateStore, loadEnv } from '@growthside/core';

let envLoaded = false;
export function ensurePanelEnv() {
  if (!envLoaded) {
    loadEnv();
    envLoaded = true;
  }
}

export function getStore() {
  ensurePanelEnv();
  return createStateStore();
}

/**
 * Strict Admin Auth Guard:
 * - In cloud/production (when SUPABASE_URL & PANEL_ADMIN_EMAIL are set):
 *   requires a valid Supabase JWT Bearer token matching PANEL_ADMIN_EMAIL.
 * - In local dev (no SUPABASE_URL configured): allows localhost preview seamlessly.
 */
export async function requireAdmin(
  request: Request,
): Promise<{ ok: true; email: string } | { ok: false; response: NextResponse }> {
  ensurePanelEnv();
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const adminEmail = process.env.PANEL_ADMIN_EMAIL;

  if (!supabaseUrl || !adminEmail) {
    if (process.env.NODE_ENV === 'production') {
      return {
        ok: false,
        response: NextResponse.json(
          { error: 'PANEL_ADMIN_EMAIL and SUPABASE_URL must be configured in production.' },
          { status: 503 },
        ),
      };
    }
    return { ok: true, email: 'local-dev@growthside.local' };
  }

  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !supabaseAnon) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  const res = await fetch(`${supabaseUrl.replace(/\/$/, '')}/auth/v1/user`, {
    headers: {
      apikey: supabaseAnon,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 }),
    };
  }

  const user = (await res.json()) as { email?: string };
  if (!user.email || user.email.toLowerCase() !== adminEmail.toLowerCase()) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Forbidden: admin only' }, { status: 403 }),
    };
  }

  return { ok: true, email: user.email };
}

/**
 * Wraps a route handler so any unexpected failure becomes a readable JSON error
 * (instead of an empty 500 response that the browser cannot parse).
 */
export function safeRoute(handler: (request: Request) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    try {
      return await handler(request);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : String(err) },
        { status: 500 },
      );
    }
  };
}
