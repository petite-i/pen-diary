import { spawnSync } from 'node:child_process';
const commands = [
  ['node_modules/typescript/bin/tsc', '--noEmit'],
  ['node_modules/eslint/bin/eslint.js', 'src', 'tests', 'scripts'],
  ['node_modules/vitest/vitest.mjs', 'run'],
  ['scripts/build.mjs'],
  ['node_modules/electron-builder/cli.js', '--win', 'dir', '--x64'],
  ['node_modules/@playwright/test/cli.js', 'test']
];
for (const args of commands) {
  console.log(`\n> node ${args.join(' ')}`);
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
