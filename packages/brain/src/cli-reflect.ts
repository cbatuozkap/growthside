import { createStateStore, loadEnv } from '@growthside/core';
import { createLLMProvider } from './llm';
import { runWeeklyReflection } from './reflect';

async function main() {
  loadEnv();
  const startedAt = Date.now();
  const store = createStateStore();
  const llm = createLLMProvider(store);
  const force = process.argv.includes('--force');

  const result = await runWeeklyReflection(store, llm, { force, windowDays: 30 });
  await store.logRun({
    id: `run-${Date.now()}`,
    workflow: 'analyze',
    status: result.ran ? 'success' : 'skipped',
    summary: `Haftalık Reflection: ${result.reason}`,
    details: { matureVideoCount: result.matureVideoCount, notesCount: result.notesCount },
    durationMs: Date.now() - startedAt,
    createdAt: new Date().toISOString(),
  });

  console.log(result.reason);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
