/*
 * Shared setup for every seed script in this folder.
 *
 * Run scripts FROM THE BACKEND FOLDER so its .env (MONGODB_URI) and node_modules are used:
 *   cd "../nityam-backend" && node ../local-seed/run-all.mjs
 *
 * SAFETY: refuses to touch anything but a localhost database named exactly `nityam_local`.
 */
import { connectDB } from '../nityam-backend/src/config/db.js';
import { env } from '../nityam-backend/src/config/env.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const IDS_FILE = path.join(HERE, '.ids.json');

export async function connect() {
  const uri = env.mongoUri;
  const host = new URL(uri).hostname;
  if (!['localhost', '127.0.0.1'].includes(host)) throw new Error(`Refusing: MONGODB_URI host is "${host}", not localhost`);
  if (env.isProd) throw new Error('Refusing: NODE_ENV=production');
  const conn = await connectDB();
  if (conn.name !== 'nityam_local') throw new Error(`Refusing: database is "${conn.name}", expected "nityam_local"`);
  return conn;
}

/** Date `days` from now (negative = past), optionally at hour:minute local time. */
export function at(days = 0, hour, minute = 0) {
  const d = new Date(Date.now() + days * 86400000);
  if (hour !== undefined) d.setHours(hour, minute, 0, 0);
  return d;
}
/** "YYYY-MM-DD" local, `days` from today. */
export function ymd(days = 0) {
  const d = at(days);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Ids created by 00-base, shared with the feature scripts. */
export const saveIds = (ids) => fs.writeFileSync(IDS_FILE, JSON.stringify(ids, null, 2));
export function loadIds() {
  if (!fs.existsSync(IDS_FILE)) throw new Error('Run 00-base.mjs first (no .ids.json)');
  return JSON.parse(fs.readFileSync(IDS_FILE, 'utf8'));
}

/** Free sample media so lessons/images render. */
export const MEDIA = {
  hls: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  mp4: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  pdf: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
  img: (seed, w = 640, h = 360) => `https://picsum.photos/seed/${seed}/${w}/${h}`,
};

/** Wipe the given models' collections (this script's own data) before re-inserting. */
export async function wipe(...models) {
  await Promise.all(models.map((m) => m.collection.deleteMany({})));
}

/** True when this module was run directly (`node 10-x.mjs`), not imported by run-all. */
export const isMain = (url) => url === pathToFileURL(process.argv[1]).href;
