# wallpaper-data

Photo catalogs (`catalog.v2.json`) for the BroccoliSoft wallpaper apps. The apps download them from the **latest release**:

| App | Package | Release asset | URL used by the app |
|---|---|---|---|
| Wallpaper HD/FHD/2K/4K | com.broccolisoft.broccoliwallpaper | `wallpaper.catalog.v2.json` | https://github.com/broccolisoftdev/wallpaper-data/releases/latest/download/wallpaper.catalog.v2.json |

## How the apps use it

- The app starts from its bundled catalog (or the last good download), then fetches the file above in the background.
- A download replaces the cached catalog only if it parses and validates, has a different `dataVersion`, and its `generatedAt` is not older than the current one.
  Broken JSON, HTTP errors or older data are ignored and the app keeps what it has.
- Changes go live for users right away (no app review), so check photo URLs and licenses before publishing.

## Publishing a new catalog

1. Export `catalog.v2.json` from the catalog manager (`generatedAt` must be newer).
2. Create a new release and attach **every app's current file** (the apps always read the *latest* release).
3. To roll back, delete the bad release (the previous one becomes latest again) or publish a fixed one.

All photos are from Flickr under licenses that allow commercial use (CC BY, BY-SA, BY-ND, CC0, Public Domain Mark); each entry carries its author, license and source page.
