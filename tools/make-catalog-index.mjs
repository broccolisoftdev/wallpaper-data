#!/usr/bin/env node
// Builds catalog-index.json from catalog files (normally done by publish-catalog.mjs).
// Usage: node tools/make-catalog-index.mjs <out-dir-or-file> <name.catalog.v2.json>...
import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { buildIndex, INDEX_NAME } from './catalog-lib.mjs';

const [out, ...paths] = process.argv.slice(2);
if (!out || paths.length === 0) {
  console.error('usage: node tools/make-catalog-index.mjs <out-dir-or-file> <name.catalog.v2.json>...');
  process.exit(2);
}

const files = Object.fromEntries(paths.map((p) => [basename(p), readFileSync(p)]));
const index = buildIndex(files);
for (const [name, e] of Object.entries(index.catalogs)) console.log(`${name}: ${e.bytes} bytes, ${e.dataVersion.slice(0, 8)}`);

let target = out;
try {
  if (statSync(out).isDirectory()) target = join(out, INDEX_NAME);
} catch { /* new file path */ }
writeFileSync(target, JSON.stringify(index, null, 2) + '\n');
console.log('wrote ' + target);
