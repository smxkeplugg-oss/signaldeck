# Signaldeck

A phone-first searchable index of GitHub Signals repo pages. Search by words, filter by guessed category, sort by name, and open the GitHub repo.

## Status

- **BUILT**: ingestion script, data index, Node API, phone-first search page.
- **TESTED**: live ingestion of all 17,510 sitemap repo pages with 0 failures, API search checks, and browser checks at 390px.
- **VERIFIED**: the page loads at 390px with no sideways scroll, shows 17,510 indexed repos, filters and pages work, and every row has a valid GitHub URL.
- **NOT STARTED**: Part B, the top 25 picks, GitHub license checks, installs, smoke tests, and the demo. This was held back on purpose for this turn.

## Input note

When this turn started, the workspace was empty. It did not contain `desc.jsonl`, `data/slugs.txt`, or a 17,498-row merged list. The index was rebuilt from the live source at `https://githubsignals.io/sitemap.xml`. That sitemap returned **17,510 unique `/repo/` URLs**. All 17,510 were indexed.

The requested 17,498-row merged list could not be checked because the source file was not present. No rows were invented to match that number.

## Data

| File | What it holds |
| --- | --- |
| `data/slugs.txt` | 17,510 slugs, one `owner/repo` per line |
| `data/desc.jsonl` | 17,510 JSON rows, one per repo |
| `data/cache/` | 17,510 per-repo cache files, one JSON per slug |
| `data/ingest.log` | real ingestion log |
| `data/signaldeck-390.png` | 390px screenshot from the browser check |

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

Check the API:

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

## 390px check

Checked in the cloud browser with a 390 x 844 viewport:

- `innerWidth` 390, document width 375, no sideways scroll.
- One card column, 343px wide.
- Search input 48px high with 17px text. Category chip 48px high. Sort select 48px high. GitHub button 48px high. Body text 17px.
- Header showed `17,510 repos indexed`.
- Search `audio music` returned 189 repos, 50 cards on page 1, first link `https://github.com/musictribeopensource/0700-aam`.
- Audio filter returned 868 repos, 4 pages.
- Sort `name_desc` showed `zyperos` first, 18 pages.
- Next page showed `Showing 51 to 100 of 868 repos` and `Page 2 / 18`.
- All checks reported no sideways scroll.

## Files

- `server.mjs`: static server plus `/api/stats` and `/api/search`.
- `public/index.html`, `public/styles.css`, `public/app.js`: search page.
- `scripts/ingest.mjs`: polite, cached, resumable page fetcher.
- `data/`: index, slugs, cache, logs, screenshot.
