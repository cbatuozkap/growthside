import { createStateStore, loadEnv } from '@growthside/core';

async function main() {
  loadEnv();
  const store = createStateStore();
  console.log(JSON.stringify(await store.getPlaybook(), null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
