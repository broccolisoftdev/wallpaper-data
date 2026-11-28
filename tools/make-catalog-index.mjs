#!/usr/bin/env node
// Builds catalog-index.json for a release from the catalog files that will be attached to it.
// Usage: node tools/make-catalog-index.mjs <out-dir-or-file> <catalog.json>...
//   e.g. node tools/make-catalog-index.mjs dist dist/wallpaper.catalog.v2.json
// The apps read catalog-index.json first and download their catalog only when its dataVersion changed,
// then check the download against "bytes" and "sha256". Attach catalog-index.json to EVERY release.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

const [out, ...files] = process.argv.slice(2);
if (!out || files.length === 0) {
  console.error('usage: node tools/make-catalog-index.mjs <out-dir-or-file> <catalog.json>...');
  process.exit(2);
}

const catalogs = {};
for (const file of files) {
  const raw = readFileSync(file);
  const doc = JSON.parse(raw.toString('utf8'));
  if (doc.schemaVersion !== 2) throw new Error(`${file}: schemaVersion ${doc.schemaVersion} (expected 2)`);
  if (!/^[a-f0-9]{64}$/.test(doc.dataVersion ?? '')) throw new Error(`${file}: bad dataVersion`);
  if (Number.isNaN(Date.parse(doc.generatedAt))) throw new Error(`${file}: bad generatedAt`);
  if (!Array.isArray(doc.photos) || doc.photos.length === 0) throw new Error(`${file}: no photos`);
  catalogs[basename(file)] = {
    dataVersion: doc.dataVersion,
    generatedAt: doc.generatedAt,
    bytes: raw.length,
    sha256: createHash('sha256').update(raw).digest('hex'),
  };
  console.log(`${basename(file)}: ${doc.photos.length} photos, ${raw.length} bytes, ${doc.dataVersion.slice(0, 8)}`);
}

let target = out;
try {
  if (statSync(out).isDirectory()) target = join(out, 'catalog-index.json');
} catch { /* new file path */ }
writeFileSync(target, JSON.stringify({ schemaVersion: 1, generatedAt: new Date().toISOString(), catalogs }, null, 2) + '\n');
console.log('wrote ' + target);
