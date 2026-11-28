#!/usr/bin/env node
// Publishes catalog changes as a new GitHub release that carries EVERY app's catalog plus catalog-index.json.
// The apps read releases/latest/download/<file>, and "latest" is a single release, so a release missing an
// app's file would cut that app off. This script copies the unchanged files from the current latest release.
//
// Usage:
//   node tools/publish-catalog.mjs [--dry-run | --draft-only] [--tag <name>] [--notes <text>] [--repo <owner/name>] <app>=<catalog.json> ...
// Examples:
//   node tools/publish-catalog.mjs --dry-run color=E:/VSProjects/flickrApiGetPhotosUrl/manager-build/exports/color/catalog.v2.json
//   node tools/publish-catalog.mjs --notes "Color: 30 new photos" color=.../exports/color/catalog.v2.json
// <app> is the asset prefix: wallpaper, color, fourseason (a new prefix adds a new app's file).
// Refuses to publish if a replacement is unchanged (same dataVersion) or not newer (generatedAt), because the apps
// would ignore it. Requires the GitHub CLI logged in as an account that can write to the repo.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildIndex, validateCatalog, CATALOG_SUFFIX, INDEX_NAME } from './catalog-lib.mjs';

process.on('uncaughtException', (e) => {
  console.error('ERROR: ' + e.message);
  process.exit(1);
});

const args = process.argv.slice(2);
let repo = 'broccolisoftdev/wallpaper-data';
let tag = null;
let notes = null;
let dryRun = false;
let draftOnly = false; // testing: upload the draft and stop (apps never see drafts)
const replacements = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--dry-run') dryRun = true;
  else if (a === '--draft-only') draftOnly = true;
  else if (a === '--repo') repo = args[++i];
  else if (a === '--tag') tag = args[++i];
  else if (a === '--notes') notes = args[++i];
  else if (/^[a-z0-9-]+=/.test(a)) {
    const eq = a.indexOf('=');
    replacements.push({ app: a.slice(0, eq), path: a.slice(eq + 1) });
  } else {
    console.error(`unknown argument: ${a}`);
    process.exit(2);
  }
}
if (replacements.length === 0) {
  console.error('usage: node tools/publish-catalog.mjs [--dry-run] [--tag <name>] [--notes <text>] <app>=<catalog.json> ...');
  process.exit(2);
}

const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const fail = (msg) => {
  console.error('ERROR: ' + msg);
  process.exit(1);
};

// 1. Current latest release and its catalogs.
const latest = JSON.parse(gh('release', 'view', '--repo', repo, '--json', 'tagName,assets'));
const work = mkdtempSync(join(tmpdir(), 'wallpaper-catalogs-'));
gh('release', 'download', latest.tagName, '--repo', repo, '--pattern', '*' + CATALOG_SUFFIX, '--dir', work);
const files = {};
for (const name of readdirSync(work).filter((n) => n.endsWith(CATALOG_SUFFIX))) files[name] = readFileSync(join(work, name));
console.log(`latest release: ${latest.tagName} (${Object.keys(files).join(', ')})`);

// 2. Apply replacements (validated, must be a real, newer change).
const rows = [];
for (const { app, path } of replacements) {
  const name = app + CATALOG_SUFFIX;
  const raw = readFileSync(path);
  const doc = validateCatalog(raw, path);
  const old = files[name] ? JSON.parse(files[name].toString('utf8')) : null;
  if (old && old.dataVersion === doc.dataVersion) fail(`${name}: unchanged (same dataVersion ${doc.dataVersion.slice(0, 8)})`);
  if (old && Date.parse(doc.generatedAt) <= Date.parse(old.generatedAt))
    fail(`${name}: generatedAt ${doc.generatedAt} is not newer than ${old.generatedAt}; apps would ignore it (re-export to roll back)`);
  rows.push(`${name}: ${old ? `${old.photos.length} → ${doc.photos.length} photos, ${old.categories.length} → ${doc.categories.length} categories` : `NEW app, ${doc.photos.length} photos`}, ${doc.dataVersion.slice(0, 8)}, ${doc.generatedAt}`);
  files[name] = raw;
}

// 3. Index over every file (also re-validates the untouched ones).
const index = buildIndex(files);
for (const [name, raw] of Object.entries(files)) writeFileSync(join(work, name), raw);
writeFileSync(join(work, INDEX_NAME), JSON.stringify(index, null, 2) + '\n');

console.log('changes:\n  ' + rows.join('\n  '));
console.log(`release will contain: ${[...Object.keys(files), INDEX_NAME].join(', ')}`);
console.log(`work folder: ${work}`);
if (dryRun) {
  console.log('dry run: nothing published.');
  process.exit(0);
}

// 4. New release: created as a draft with every file, then published as latest (a failed upload never
//    leaves a half-filled release as "latest").
if (!tag) {
  const day = new Date().toISOString().slice(0, 10);
  const existing = new Set(JSON.parse(gh('release', 'list', '--repo', repo, '--limit', '200', '--json', 'tagName')).map((r) => r.tagName));
  tag = `catalogs-${day}`;
  for (let n = 2; existing.has(tag); n++) tag = `catalogs-${day}-${n}`;
}
const body = (notes ? notes + '\n\n' : '') + rows.join('\n') + `\n\nUnchanged files copied from ${latest.tagName}. Includes ${INDEX_NAME}.`;
gh('release', 'create', tag, '--repo', repo, '--title', tag, '--notes', body, '--draft',
  ...Object.keys(files).map((n) => join(work, n)), join(work, INDEX_NAME));
const draft = JSON.parse(gh('release', 'view', tag, '--repo', repo, '--json', 'assets'));
const uploaded = new Set(draft.assets.map((a) => a.name));
const missing = [...Object.keys(files), INDEX_NAME].filter((n) => !uploaded.has(n));
if (missing.length) fail(`draft ${tag} is missing ${missing.join(', ')}; not published (delete the draft and retry)`);
if (draftOnly) {
  console.log(`draft ${tag} uploaded with all files; not published (--draft-only).`);
  process.exit(0);
}
gh('release', 'edit', tag, '--repo', repo, '--draft=false', '--latest');
console.log(`published ${tag}`);

// 5. Verify what the apps will download.
const expected = { ...files, [INDEX_NAME]: readFileSync(join(work, INDEX_NAME)) };
let ok = true;
for (const [name, raw] of Object.entries(expected)) {
  let same = false;
  for (let attempt = 0; attempt < 5 && !same; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 3000));
    const res = await fetch(`https://github.com/${repo}/releases/latest/download/${name}`);
    same = res.ok && Buffer.from(await res.arrayBuffer()).equals(raw);
  }
  console.log(`${same ? 'OK  ' : 'FAIL'} latest/download/${name}`);
  ok &&= same;
}
if (!ok) fail('latest download does not match; check the release page');
