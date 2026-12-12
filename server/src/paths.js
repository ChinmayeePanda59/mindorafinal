import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const here = fileURLToPath(new URL('.', import.meta.url));
export const DB_FILE = process.env.DB_FILE ?? resolve(here, '../data/db.json');
export const CLIENT_DIST = resolve(here, '../../client/dist');
