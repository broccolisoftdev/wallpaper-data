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

1. Export `catalog.v2.json` from the catalog manager (`generatedAt` must be newer).
2. Put every app's current file in one folder (e.g. `dist/`) and build the index:
   `node tools/make-catalog-index.mjs dist dist/*.catalog.v2.json`
3. Create a new release and attach **every app's current file plus `catalog-index.json`** (the apps always read the *latest* release).
   Users pick up the change within a day.
4. To roll back, delete the bad release (the previous one becomes latest again) or publish a fixed one.

All photos are from Flickr under licenses that allow commercial use (CC BY, BY-SA, BY-ND, CC0, Public Domain Mark); each entry carries its author, license and source page.
