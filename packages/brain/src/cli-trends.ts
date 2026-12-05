import { createStateStore, loadBrand, loadEnv } from '@growthside/core';
import { createLLMProvider } from './llm';
import { scanTrendsAndPropose } from './trends';

async function main() {
  loadEnv();
  const store = createStateStore();
  const brand = loadBrand('ykside');
  const llm = createLLMProvider(store);
  const startedAt = Date.now();

  const ideas = await scanTrendsAndPropose(brand, store, llm, process.argv.slice(2));
  await store.logRun({
    id: `run-${Date.now()}`,
    workflow: 'trends',
    status: 'success',
    summary: `${ideas.length} gündem önerisi üretildi`,
    durationMs: Date.now() - startedAt,
    createdAt: new Date().toISOString(),
  });
  console.log(`${ideas.length} gündem önerisi kaydedildi (${store.mode}).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
