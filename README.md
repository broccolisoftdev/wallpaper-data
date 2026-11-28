# wallpaper-data

Photo catalogs (`catalog.v2.json`) for the BroccoliSoft wallpaper apps. The apps download them from the **latest release**:

| App | Package | Release asset | URL used by the app |
|---|---|---|---|
| Wallpaper HD/FHD/2K/4K | com.broccolisoft.broccoliwallpaper | `wallpaper.catalog.v2.json` | https://github.com/broccolisoftdev/wallpaper-data/releases/latest/download/wallpaper.catalog.v2.json |
| Color Wallpaper | com.broccolisoft.broccoliwallpapercolor | `color.catalog.v2.json` | https://github.com/broccolisoftdev/wallpaper-data/releases/latest/download/color.catalog.v2.json |
| Four Seasons Wallpaper | com.broccolisoft.wallpaperfourseason | `fourseason.catalog.v2.json` | https://github.com/broccolisoftdev/wallpaper-data/releases/latest/download/fourseason.catalog.v2.json |

Every release also carries **`catalog-index.json`** (a few hundred bytes): each catalog's `dataVersion`, `generatedAt`, `bytes` and `sha256`.

## How the apps use it

- The app starts from its bundled catalog (or the last good download). At most **once a day** it reads `catalog-index.json`
  from the latest release and downloads its catalog only if the `dataVersion` there differs from what it has.
  The download must match the listed size and SHA-256. Network failures don't count, so the next launch retries.
- If `catalog-index.json` is missing, broken or doesn't list the app's file, the app downloads the catalog and compares it itself.
- A download replaces the cached catalog only if it parses and validates, has a different `dataVersion`, and its `generatedAt` is not older than the current one.
  Broken JSON, HTTP errors or older data are ignored and the app keeps what it has.
- Changes go live for users right away (no app review), so check photo URLs and licenses before publishing.

## Publishing a new catalog

> **Owner rule (2026-11-28):** catalog publishing is done only by Claude (the AI assistant) on the owner's request.
> Don't create releases in this repo by hand.

The apps read `releases/latest/download/<file>`, and *latest* is a single release, so **every release must carry every app's
file plus `catalog-index.json`**. A release missing a file cuts that app off from updates (404, it keeps its old data), and
without the index every app falls back to downloading its whole catalog daily. `tools/publish-catalog.mjs` takes care of this:

```bash
# 1. preview: downloads the current latest release, swaps in the new file(s), validates everything, builds the index
node tools/publish-catalog.mjs --dry-run color=E:/VSProjects/flickrApiGetPhotosUrl/manager-build/exports/color/catalog.v2.json
# 2. publish (new release catalogs-YYYY-MM-DD[-N], unchanged files copied from the current latest)
node tools/publish-catalog.mjs --notes "Color: 30 new photos" color=E:/VSProjects/flickrApiGetPhotosUrl/manager-build/exports/color/catalog.v2.json
```

- `<app>` is the asset prefix: `wallpaper`, `color`, `fourseason`. A new prefix adds a new app's file (e.g. `puppy=`).
- The script refuses a file that is invalid, unchanged (same `dataVersion`) or not newer (`generatedAt`), because the apps would ignore it.
- It uploads a **draft** first, checks that every file is attached, then publishes it as latest. Finally it downloads every
  `latest/download/...` URL and compares it byte for byte.
- `--draft-only` stops after the draft (for testing; delete the draft afterwards). It needs the GitHub CLI logged in as `broccolisoftdev`.
- Check new photos' URLs and licenses before publishing: changes reach users within a day, with no app review.
- **Rollback:** deleting the bad release makes the previous one latest again, but devices that already took the bad file keep it
  (its `generatedAt` is newer). To really roll back, re-export the good catalog so it gets a newer `generatedAt`, and publish that.
- `tools/make-catalog-index.mjs` builds `catalog-index.json` alone, for manual checks.

All photos are from Flickr under licenses that allow commercial use (CC BY, BY-SA, BY-ND, CC0, Public Domain Mark); each entry carries its author, license and source page.
