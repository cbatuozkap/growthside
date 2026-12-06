import { createStateStore, loadEnv } from '@growthside/core';
import { createYouTubePublisher } from './youtube';

/**
 * Read-only connectivity proof (`npm run doctor`).
 * Uploads NOTHING, modifies NOTHING — verifies Supabase, Gemini, and YouTube OAuth live.
 */
async function main() {
  loadEnv();
  let failed = false;

  // 1) Supabase / Store
  try {
    const store = createStateStore();
    const pb = await store.getPlaybook();
    console.log(`[OK] Store (${store.mode}): Playbook okundu (paused=${pb.paused}, mode=${pb.autonomyMode})`);
  } catch (err) {
    failed = true;
    console.error(`[HATA] Store:`, err instanceof Error ? err.message : err);
  }

  // 2) Gemini API
  try {
    const key = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    if (!key) throw new Error('GEMINI_API_KEY eksik');
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Sadece OK yaz.' }] }],
          generationConfig: { maxOutputTokens: 8 },
        }),
      },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    console.log(`[OK] Gemini API (${model}): Yanıt alındı`);
  } catch (err) {
    failed = true;
    console.error(`[HATA] Gemini API:`, err instanceof Error ? err.message : err);
  }

  // 3) YouTube OAuth (read-only channel check)
  try {
    const store = createStateStore();
    const yt = createYouTubePublisher(store);
    if (!yt) throw new Error('YOUTUBE_CLIENT_ID / SECRET / REFRESH_TOKEN eksik');
    const ch = await yt.verifyChannel();
    console.log(`[OK] YouTube OAuth: Kanal doğrulandı -> "${ch.title}" (${ch.channelId})`);
  } catch (err) {
    failed = true;
    console.error(`[HATA] YouTube OAuth:`, err instanceof Error ? err.message : err);
  }

  if (failed) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
