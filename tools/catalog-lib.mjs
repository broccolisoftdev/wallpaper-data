// Shared helpers for the catalog tools (validation + catalog-index.json).
import { createHash } from 'node:crypto';

export const CATALOG_SUFFIX = '.catalog.v2.json';
export const INDEX_NAME = 'catalog-index.json';
const MAX_BYTES = 20 * 1024 * 1024; // same limit as the apps

/** Parses and checks a catalog the way the apps would reject it. Returns the parsed document. */
export function validateCatalog(raw, label) {
  if (raw.length === 0 || raw.length > MAX_BYTES) throw new Error(`${label}: size ${raw.length} bytes is out of range`);
  let doc;
  try {
    doc = JSON.parse(raw.toString('utf8'));
  } catch (e) {
    throw new Error(`${label}: invalid JSON (${e.message})`);
  }
  if (doc.schemaVersion !== 2) throw new Error(`${label}: schemaVersion ${doc.schemaVersion} (expected 2)`);
  if (!/^[a-f0-9]{64}$/.test(doc.dataVersion ?? '')) throw new Error(`${label}: bad dataVersion`);
  if (Number.isNaN(Date.parse(doc.generatedAt))) throw new Error(`${label}: bad generatedAt`);
  if (!Array.isArray(doc.categories) || doc.categories.length === 0) throw new Error(`${label}: no categories`);
  if (!Array.isArray(doc.photos) || doc.photos.length === 0) throw new Error(`${label}: no photos`);
  const ids = new Set(doc.categories.map((c) => c.id));
  const orphan = doc.photos.filter((p) => !Array.isArray(p.categoryIds) || !p.categoryIds.some((id) => ids.has(id)));
  if (orphan.length > doc.photos.length * 0.2) throw new Error(`${label}: ${orphan.length} photos without a known category`);
  return doc;
}

/** Builds the catalog-index.json object from { assetName: Buffer }. */
export function buildIndex(files) {
  const catalogs = {};
  for (const [name, raw] of Object.entries(files)) {
    const doc = validateCatalog(raw, name);
    catalogs[name] = {
      dataVersion: doc.dataVersion,
      generatedAt: doc.generatedAt,
      bytes: raw.length,
      sha256: createHash('sha256').update(raw).digest('hex'),
    };
  }
  return { schemaVersion: 1, generatedAt: new Date().toISOString(), catalogs };
}
