import { existsSync } from 'node:fs';
import { createApp } from './app.js';
import { createStore } from './store/jsonStore.js';
import { startEscalationCron } from './jobs/escalation.js';
import { startInactivityCron } from './jobs/inactivity.js';
import { buildSeed } from '../seed/buildSeed.js';
import { CLIENT_DIST, DB_FILE } from './paths.js';

const firstRun = !existsSync(DB_FILE);
const store = createStore({ file: DB_FILE, initial: firstRun ? buildSeed() : null });
if (firstRun) console.log('No data file found; loaded demo seed.');

startEscalationCron(store);
startInactivityCron(store);

const port = Number(process.env.PORT ?? 4000);
createApp(store, { clientDist: CLIENT_DIST }).listen(port, () => {
  console.log(`Mindora API on http://localhost:${port}`);
});
