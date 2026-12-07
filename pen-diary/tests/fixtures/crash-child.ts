import { Store, type CommitStep } from '../../src/main/storage/store';
import { EventService } from '../../src/main/services/events';
import { blankDraft } from '../../src/shared/rules';
const [root, step] = process.argv.slice(2);
const store = new Store(root, current => { if (current === step as CommitStep) process.exit(73); });
store.init().then(() => new EventService(store).save({ ...blankDraft('2026-11-28'), tagNames: ['Crash Recovery'], title: 'Forced exit' })).catch(() => process.exit(74));
