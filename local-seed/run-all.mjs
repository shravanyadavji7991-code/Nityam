/*
 * Rebuild the whole local test school in nityam_local, in order:
 *   00-base → 10-school → 20-learn → 30-exams → 40-community
 *
 *   cd "../nityam-backend" && node ../local-seed/run-all.mjs
 *
 * 00-base empties nityam_local first (never any other database), so this always gives the
 * same fresh school, with dates moved to "today".
 */
import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const steps = fs.readdirSync(HERE).filter((f) => /^\d\d-.*\.mjs$/.test(f)).sort();

for (const f of steps) {
  const mod = await import(pathToFileURL(path.join(HERE, f)).href);
  console.log(`\n== ${f}`);
  await mod.run();
}
await mongoose.disconnect();
console.log('\nDone. Sign in to the app with 9876543210 and PIN 1234.');
