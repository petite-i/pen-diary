import { parentPort, workerData } from 'node:worker_threads';
import { exportWord } from './services/export';
import { MediaService } from './services/media';
import type { Snapshot, DateRange } from '../shared/contracts';
const input = workerData as { snapshot: Snapshot; ranges: DateRange[]; root: string; destination: string };
exportWord(input.snapshot, input.ranges, new MediaService(input.root), input.destination).then(value => parentPort?.postMessage({ ok: true, value })).catch(() => parentPort?.postMessage({ ok: false }));
