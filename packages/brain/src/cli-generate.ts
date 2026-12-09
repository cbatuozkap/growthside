import { createStateStore, loadBrand, loadEnv } from '@growthside/core';
import { generateApprovedVideoPlan } from './generator';
import { createLLMProvider } from './llm';
import type { ClarityLevel, FormatFamily } from '@growthside/core';

async function main() {
  loadEnv();
  const store = createStateStore();
  const brand = loadBrand('ykside');
  const llm = createLLMProvider(store);

  const args = process.argv.slice(2);
  const formatArg = args.find((a) => a.startsWith('--format='))?.split('=')[1] as
    | FormatFamily
    | undefined;
  const clarityArg = args.find((a) => a.startsWith('--clarity='))?.split('=')[1] as
    | ClarityLevel
    | undefined;
  const promptArg = args.find((a) => a.startsWith('--prompt='))?.slice('--prompt='.length);
  const mediaUrlArg = args.find((a) => a.startsWith('--media-url='))?.slice('--media-url='.length);
  const rawMode = args.includes('--raw-mode');

  const plan = await generateApprovedVideoPlan({
    brand,
    store,
    llm,
    forcedFormat: formatArg,
    forcedClarity: clarityArg,
    customPrompt: promptArg,
    rawMediaUrl: mediaUrlArg || undefined,
    rawMode,
  });

  console.log(`Onaylandı: ${plan.youtubeTitle} (revizyon: ${plan.revisionsUsed})`);
}

main().catch(async (err) => {
  console.error(err);
  // Persist the REAL error so the panel's "Son Çalışma Kayıtları" shows why a run failed.
  try {
    const store = createStateStore();
    await store.logRun({
      id: `run-${Date.now()}`,
      workflow: 'publish',
      status: 'failed',
      summary: `Plan üretilemedi: ${err instanceof Error ? err.message : String(err)}`.slice(0, 400),
      durationMs: 0,
      createdAt: new Date().toISOString(),
    });
  } catch {
    // never mask the original error
  }
  process.exit(1);
});
