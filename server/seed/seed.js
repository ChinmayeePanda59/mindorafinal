import { DB_FILE } from '../src/paths.js';
import { createStore } from '../src/store/jsonStore.js';
import { buildSeed } from './buildSeed.js';

const store = createStore({ file: DB_FILE });
store.reset(buildSeed());
console.log(`Seeded demo data → ${DB_FILE}`);
