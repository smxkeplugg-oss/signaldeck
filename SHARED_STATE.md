# Shared state

Updated: 2027-01-01

## Current scope

This turn was limited to Part A: build the search page over the full index and check it at 390px. Part B was held back on purpose.

## Part A: Signaldeck search app

- **BUILT**: Node server with `/api/stats` and `/api/search`, phone-first page in `public/`, ingestion script in `scripts/ingest.mjs`, full index in `data/desc.jsonl`.
- **TESTED**: live fetch of 17,510 repo pages with 0 failures; rerun skipped all rows; API checked for stats, text search, category filter, name sort, and page 2; page checked in a browser at 390 x 844.
- **VERIFIED**: 17,510 unique rows, 0 empty descriptions, 0 bad GitHub links; page showed 17,510 indexed, 0 sideways scroll at 390px, 48px targets, 17px text; search, filter, sort, and pagination worked in the browser.
- **NOT VERIFIED**: real phone hardware; the 17,498-row merged list because that file was not in the workspace.

## Data counts

- Sitemap repo URLs found: 17,510
- Rows in `data/desc.jsonl`: 17,510
- Unique slugs: 17,510
- Failed fetches: 0
- Pending descriptions: 0 for the live sitemap list
- Category counts: audio 868, video 1232, design 789, agents 6571, cli 373, web 897, data 634, 3d 847, security 223, other 5076

## Source note

The workspace was empty at the start of this turn. The expected `desc.jsonl` and the 17,498-row merged list were not present. The index was rebuilt from `https://githubsignals.io/sitemap.xml`, which currently lists 17,510 unique `/repo/` pages. The count differs from 17,498 by 12. The lost merged list was not available to compare.

## Part B: top 25 picks, installs, smoke tests, demo

- Status: not started.
- Picks: none chosen yet.
- License checks: none.
- Installs: none.
- Smoke tests: none.
- Demo output: none.
- This is the next turn's work.

## Run state

- Server started with `node server.mjs`, port 3000, 17,510 rows loaded.
- Dev preview uses port 3000.
- Screenshot: `data/signaldeck-390.png`.
- No npm dependencies installed. No `node_modules`.
- No keys used. No deploys, live site edits, or posts.

## Next steps

1. Pick 25 repos for audio and music, motion and video, web design, AI agent skills and CLIs, and 3D.
2. Check each on GitHub for license, stars, and last commit.
3. Install what installs in this workspace and run a real smoke test on each.
4. Record INSTALLED and CHECKED with real output, or FAILED with the real error.
5. Build one demo using at least one installed audio tool and one installed motion or design tool.
6. Update this file and README.md with real commands and counts.
