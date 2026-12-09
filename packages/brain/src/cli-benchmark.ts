/**
 * Real Diversity & Quality Benchmark:
 * Generates N consecutive video plans (simulating N real days of production in memory),
 * feeds each generated plan back into `recentVideos`, and measures:
 * - Unique YKSide features covered
 * - Unique slide sequences
 * - Hard Code Quality Gate pass rate (accentWord, title↔feature coherence, zero clichés, zero outdated years)
 * - Critic approval rate
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  DATA_DIR,
  type VideoRecord,
  createStateStore,
  loadBrand,
  loadEnv,
  validateDynamicPlan,
} from '@growthside/core';
import { runDeterministicChecks } from './critic';
import { generateApprovedVideoPlan } from './generator';
import { createLLMProvider } from './llm';

async function main() {
  loadEnv();
  const countArg = Number(process.argv.find((a) => a.startsWith('--count='))?.split('=')[1] || 8);
  const count = Math.max(2, Math.min(12, countArg));

  const store = createStateStore();
  const brand = loadBrand('ykside');
  const llm = createLLMProvider(store);

  const simulatedHistory: VideoRecord[] = [];
  const features = new Set<string>();
  const sequences = new Set<string>();
  let codeGatePassed = 0;
  let criticApproved = 0;

  console.log(`\n=== GrowthSide V2 Diversity & Quality Benchmark (${count} consecutive plans) ===\n`);

  for (let i = 0; i < count; i++) {
    const plan = await generateApprovedVideoPlan({
      brand,
      store,
      llm,
      recentVideosOverride: [...simulatedHistory],
      dryRun: true,
    });

    const seq = plan.slides.map((s) => s.kind).join(' > ');
    const fid = plan.dna.featureId || 'unknown';
    const hardErrors = runDeterministicChecks(plan, brand, {
      recentVideos: simulatedHistory,
      targetFeatureId: plan.dna.featureId,
    });
    const val = validateDynamicPlan(plan, {
      recentVideos: simulatedHistory,
      targetFeatureId: plan.dna.featureId,
    });

    const gateOk = val.valid && hardErrors.length === 0;
    if (gateOk) codeGatePassed++;
    if (plan.critic?.approved) criticApproved++;

    features.add(fid);
    sequences.add(seq);

    console.log(
      `#${i + 1} [${fid}] "${plan.youtubeTitle}"\n   Sahneler: ${seq} | Ses: ${plan.audioFile} | Kod Kapısı: ${gateOk ? 'OK' : 'FAIL (' + [...val.errors, ...hardErrors].join('; ') + ')'} | Editör: ${plan.critic?.approved ? 'ONAY' : 'RED'} (rev=${plan.revisionsUsed})`,
    );

    // Save the last plan so we can also render-test it with Remotion!
    if (i === count - 1) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(path.join(DATA_DIR, 'latest-plan.json'), JSON.stringify(plan, null, 2), 'utf8');
    }

    simulatedHistory.unshift({
      id: plan.dna.id,
      slotKey: `bench-${i}`,
      status: 'published',
      platform: 'youtube',
      plan,
      createdAt: new Date().toISOString(),
    });
  }

  console.log('\n--- ÖZET ---');
  console.log(`Benzersiz YKSide Özelliği : ${features.size} / ${count} (${[...features].join(', ')})`);
  console.log(`Benzersiz Sahne Dizilimi  : ${sequences.size} / ${count}`);
  console.log(`Kod Kalite Kapısı Geçiş   : ${codeGatePassed} / ${count}`);
  console.log(`Editör Onayı              : ${criticApproved} / ${count}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
