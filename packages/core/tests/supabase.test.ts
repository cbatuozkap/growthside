import assert from 'node:assert/strict';
import test from 'node:test';
import { SupabaseStore, createDefaultPlaybook } from '../src/index';

type FetchFn = typeof globalThis.fetch;

async function withMockFetch<T>(mock: FetchFn, run: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
}

test('SupabaseStore write succeeds when PostgREST answers 201 with an empty body', async () => {
  const store = new SupabaseStore('https://example.supabase.co', 'sb_secret_test');
  await withMockFetch(
    async () => new Response(null, { status: 201 }),
    async () => {
      await store.savePlaybook(createDefaultPlaybook());
      await store.logRun({
        id: 'run-1',
        workflow: 'manual',
        status: 'success',
        summary: 'test',
        durationMs: 1,
        createdAt: new Date().toISOString(),
      });
    },
  );
});

test('SupabaseStore still parses JSON bodies on reads', async () => {
  const store = new SupabaseStore('https://example.supabase.co', 'sb_secret_test');
  const playbook = createDefaultPlaybook();
  const result = await withMockFetch(
    async () =>
      new Response(JSON.stringify([{ state: playbook }]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    () => store.getPlaybook(),
  );
  assert.equal(result.paused, false);
});

test('SupabaseStore surfaces real database errors with status and endpoint', async () => {
  const store = new SupabaseStore('https://example.supabase.co', 'sb_secret_test');
  await withMockFetch(
    async () => new Response('{"message":"permission denied"}', { status: 403 }),
    async () => {
      await assert.rejects(() => store.listVideos(5), /403.*videos/s);
    },
  );
});
