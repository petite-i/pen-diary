import { build } from 'esbuild';
import { build as viteBuild } from 'vite';
await build({ entryPoints: ['src/main/index.ts'], outfile: 'out/main/index.cjs', bundle: true, platform: 'node', format: 'cjs', packages: 'external' });
await build({ entryPoints: ['src/main/export-worker.ts'], outfile: 'out/main/export-worker.cjs', bundle: true, platform: 'node', format: 'cjs', packages: 'external' });
await build({ entryPoints: ['src/preload/index.ts'], outfile: 'out/preload/index.cjs', bundle: true, platform: 'node', format: 'cjs', external: ['electron'] });
await viteBuild();
