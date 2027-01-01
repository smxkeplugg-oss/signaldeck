# Signaldeck

A phone-first searchable index of GitHub Signals repo pages. Search by words, filter by guessed category, sort by name, and open the GitHub repo.

## Live site

- Page: https://signaldeck-d4d.pages.dev/
- Repo: https://github.com/smxkeplugg-oss/signaldeck
- API: https://signaldeck-api.smokemixlab.workers.dev
- API example: https://signaldeck-api.smokemixlab.workers.dev/api/search?q=audio%20music&category=audio&sort=name_asc&page=1&limit=50
- Hosting: Cloudflare Pages project `signaldeck`, plus Cloudflare Worker `signaldeck-api`, on the free plan.
- Cost: $0. No paid add-ons, no custom domain, no paid plan.

## Status

- **BUILT**: ingestion script, data index, Node API, phone-first search page, Cloudflare Worker API.
- **TESTED**: live ingestion of all 17,510 sitemap repo pages with 0 failures, local API checks, browser checks at 390px, and live checks on the Cloudflare URLs.
- **VERIFIED**: the live page returns 200, shows 17,510 indexed repos, search and category filter return real results, every displayed GitHub link is valid, and the page has no sideways scroll at 390px.
- **DEPLOYED**: public GitHub repo `smxkeplugg-oss/signaldeck`, Cloudflare Pages project `signaldeck`, Worker `signaldeck-api`.
- **NOT STARTED**: Part B, the top 25 picks, GitHub license checks, installs, smoke tests, and the demo. This was held back on purpose.

## Input note

When the first build turn started, the workspace was empty. It did not contain `desc.jsonl`, `data/slugs.txt`, or a 17,498-row merged list. The index was rebuilt from the live source at `https://githubsignals.io/sitemap.xml`. That sitemap returned **17,510 unique `/repo/` URLs**. All 17,510 were indexed.

The requested 17,498-row merged list could not be checked because the source file was not present. No rows were invented to match that number.

## Data

| File | What it holds |
| --- | --- |
| `data/slugs.txt` | 17,510 slugs, one `owner/repo` per line |
| `data/desc.jsonl` | 17,510 JSON rows, one per repo, 7.0 MB in git |
| `data/signaldeck-390.png` | 390px screenshot from the local browser check |
| `data/signaldeck-live-390.png` | 390px screenshot from the live site check |
| `data/cache/` | 17,510 per-repo fetch cache files, 70 MB, not in git |
| `data/ingest.log` | real ingestion log, not in git |

Each `desc.jsonl` row has: `slug`, `id`, `owner`, `repo`, `title`, `description`, `category`, `site_url`, `github_url`.

### Category counts

Category is guessed from keywords in the slug, title, and description.

| Category | Count |
| --- | ---: |
| audio | 868 |
| video | 1,232 |
| design | 789 |
| agents | 6,571 |
| cli | 373 |
| web | 897 |
| data | 634 |
| 3d | 847 |
| security | 223 |
| other | 5,076 |
| **Total** | **17,510** |

## Run the app

Requires Node.js 24 or newer. There are no npm dependencies, so there is no `node_modules` to install.

```bash
npm start
# or
node server.mjs
```

The server listens on `0.0.0.0:3000` and loads `data/desc.jsonl` at startup.

Check the local API:

```bash
curl -s http://127.0.0.1:3000/api/stats
curl -s 'http://127.0.0.1:3000/api/search?q=audio%20music&category=audio&sort=name_desc&page=1&limit=50'
```

Query parameters for `/api/search`: `q`, `category` (`all`, `audio`, `video`, `design`, `agents`, `cli`, `web`, `data`, `3d`, `security`, `other`), `sort` (`name_asc` or `name_desc`), `page`, `limit` (max 100).

## Rebuild or resume the index

```bash
node scripts/ingest.mjs
```

- Reads `data/slugs.txt`.
- Fetches `https://githubsignals.io/repo/<owner>/<repo>/`.
- Uses 4 workers, a 120 ms pause per request, a 20 s timeout, 3 tries, and a disk cache.
- Skips slugs already in `data/desc.jsonl`.
- Failed rows would go to `data/failed.jsonl`. The real run had 0 failures.

Real ingestion run: **17,510 ok, 0 failed, 827 seconds**. A second run printed `total=17510 done=17510 todo=0`.

To rebuild `slugs.txt` from the sitemap:

```bash
curl -sS https://githubsignals.io/sitemap.xml \
  | grep -o '<loc>https://githubsignals.io/repo/[^<]*</loc>' \
  | sed 's#<loc>https://githubsignals.io/repo/##; s#</loc>##; s#/$##' \
  | sort -u > data/slugs.txt
wc -l data/slugs.txt
```

## 390px local check

Checked in the cloud browser with a 390 x 844 viewport:

- `innerWidth` 390, document width 375, no sideways scroll.
- One card column, 343px wide.
- Search input 48px high with 17px text. Category chip 48px high. Sort select 48px high. GitHub button 48px high. Body text 17px.
- Header showed `17,510 repos indexed`.
- Search `audio music` returned 189 repos, 50 cards on page 1, first link `https://github.com/musictribeopensource/0700-aam`.
- Audio filter returned 868 repos, 4 pages in the local build.
- Sort `name_desc` showed `zyperos` first, 18 pages.
- Next page showed `Showing 51 to 100 of 868 repos` and `Page 2 / 18`.

## Live checks

Run against https://signaldeck-d4d.pages.dev/ and https://signaldeck-api.smokemixlab.workers.dev on 2027-01-01:

- `GET /` returned HTTP 200, 2,302 bytes.
- `GET /styles.css` returned HTTP 200, 6,484 bytes.
- `GET /app.js` returned HTTP 200, 5,808 bytes. Syntax check passed. The SHA-256 matched the local file.
- Live API `GET /api/stats` returned HTTP 200 with total 17,510.
- Live API `GET /api/search?q=audio%20music&category=audio&limit=2` returned HTTP 200 with total 188.
- Browser at 390 x 844 loaded the live page and showed `17,510 repos indexed` and `Showing 1 to 50 of 17,510 repos`.
- Live search `audio music` showed `Showing 1 to 50 of 189 repos`. First result: `0700-aam` at `https://github.com/musictribeopensource/0700-aam`.
- Live Audio filter showed `Showing 1 to 50 of 868 repos`, `Page 1 / 18`, all 5 sampled cards had category `audio`.
- Live page at 390px: `innerWidth` 390, document width 375, no sideways scroll, one card column of 343px, 48px controls, 17px text, 0 bad GitHub links, 0 console errors.

The first Pages upload had one corrupted byte in `app.js`. The fix was to replace the `??` operator with `s == null ? "" : s`, upload the exact file again, and deploy a second time. The live file now matches the local file by SHA-256.

## Deploy details

- Pages project name: `signaldeck`. Public URL: `https://signaldeck-d4d.pages.dev/`.
- Static assets uploaded by direct upload: `/index.html`, `/styles.css`, `/app.js`.
- Worker name: `signaldeck-api`. URL: `https://signaldeck-api.smokemixlab.workers.dev`.
- Worker source: `worker/signaldeck-api.mjs`.
- The Worker reads `data/desc.jsonl` from the public GitHub raw URL, caches it in the Cloudflare Cache API for 1 hour, and keeps the parsed rows in memory for 5 minutes in each warm isolate.
- The page calls the Worker API when served from any host other than localhost or 127.0.0.1. The Worker returns CORS headers for the Pages origin.
- Cloudflare free plan only. No paid features enabled.

## Files

- `server.mjs`: local static server plus `/api/stats` and `/api/search`.
- `public/index.html`, `public/styles.css`, `public/app.js`: search page.
- `scripts/ingest.mjs`: polite, cached, resumable page fetcher.
- `worker/signaldeck-api.mjs`: production search API Worker.
- `data/`: index, slugs, logs, screenshots.
