import fs from 'node:fs';
import path from 'node:path';
import {
  DATA_DIR,
  createStateStore,
  formatExportMarkdown,
  loadEnv,
} from '@growthside/core';

async function main() {
  loadEnv();
  const store = createStateStore();
  const daysArg = Number(process.argv[2] || 14);
  const bundle = await store.buildExportBundle(Number.isFinite(daysArg) ? daysArg : 14);
  const md = formatExportMarkdown(bundle);

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const jsonPath = path.join(DATA_DIR, 'export-report.json');
  const mdPath = path.join(DATA_DIR, 'export-report.md');
  fs.writeFileSync(jsonPath, JSON.stringify(bundle, null, 2), 'utf8');
  fs.writeFileSync(mdPath, md, 'utf8');

  console.log(`Analiz paketi oluşturuldu:\n- ${mdPath}\n- ${jsonPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
