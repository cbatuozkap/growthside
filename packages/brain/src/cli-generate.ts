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

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
