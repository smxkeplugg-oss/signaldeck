# Shared state

Updated: 2027-01-01

## Current scope

Part A is built, tested, verified, and deployed. Part B was not started on purpose.

## Part A: Signaldeck search app

- **BUILT**: Node server with `/api/stats` and `/api/search`, phone-first page in `public/`, ingestion script in `scripts/ingest.mjs`, full index in `data/desc.jsonl`, production Worker in `worker/signaldeck-api.mjs`.
- **TESTED**: live fetch of 17,510 repo pages with 0 failures; rerun skipped all rows; local API checks; local browser checks at 390 x 844; live page and API checks after deploy.
- **VERIFIED**: 17,510 unique rows, 0 empty descriptions, 0 bad GitHub links; live page returns 200, shows 17,510 indexed, search returns 189 repos for `audio music`, Audio filter returns 868 repos, 0 sideways scroll at 390px, 48px controls, 17px text, 0 console errors.
- **NOT VERIFIED**: real phone hardware; the 17,498-row merged list because that file was not in the workspace.

## Deployment

- GitHub repo: https://github.com/smxkeplugg-oss/signaldeck
- Live page: https://signaldeck-d4d.pages.dev/
- API Worker: https://signaldeck-api.smokemixlab.workers.dev
- Cloudflare Pages project: `signaldeck`
- Cloudflare Worker: `signaldeck-api`
- Worker source: `worker/signaldeck-api.mjs`
- Plan and cost: Cloudflare free plan, $0. No paid features, no custom domain.
- Git: `data/desc.jsonl` is 7.0 MB and is committed. `data/cache/` is 70 MB and is excluded by `.gitignore`. No `node_modules`.
- Auth: GitHub deploy key `signaldeck-deploy` on the repo, with write access. Cloudflare integration access. No keys in repo, chat, or commands.
- Deploy history: first Pages upload had one corrupted byte in `app.js`. Replaced the `??` operator with `s == null ? "" : s`, uploaded the exact file, and deployed again. Live `app.js` SHA-256 now matches local: `f79dd338d541ecd78e32f49d4137bdaa07a0a261b3f7a3f9f07e6d162f348bc6`.

## Live check results

- Page `GET /`: HTTP 200, 2,302 bytes.
- `GET /styles.css`: HTTP 200, 6,484 bytes.
- `GET /app.js`: HTTP 200, 5,808 bytes, syntax check passed, SHA-256 match.
- API `/api/stats`: HTTP 200, total 17,510.
- API search `q=audio music` and category `audio`: HTTP 200, total 188 for limit 2 query.
- Browser at 390 x 844: `17,510 repos indexed`, `Showing 1 to 50 of 17,510 repos`, 50 cards, document width 375, no sideways scroll.
- Live search `audio music`: 189 repos, first result `0700-aam`, link `https://github.com/musictribeopensource/0700-aam`.
- Live Audio filter: 868 repos, page 1 of 18, sampled badges all `audio`.
- Live console errors: 0.

## Data counts

- Sitemap repo URLs found: 17,510
- Rows in `data/desc.jsonl`: 17,510
- Unique slugs: 17,510
- Failed fetches: 0
- Pending descriptions: 0 for the live sitemap list
- Category counts: audio 868, video 1232, design 789, agents 6571, cli 373, web 897, data 634, 3d 847, security 223, other 5076

## Source note

The workspace was empty at the start of the build turn. The expected `desc.jsonl` and the 17,498-row merged list were not present. The index was rebuilt from `https://githubsignals.io/sitemap.xml`, which currently lists 17,510 unique `/repo/` pages. The count differs from 17,498 by 12. The lost merged list was not available to compare.

## Part B: top 25 picks, installs, smoke tests, demo

- Status: not started.
- Picks: none chosen yet.
- License checks: none.
- Installs: none.
- Smoke tests: none.
- Demo output: none.
- This is the next work.

## Run state

- Local server: `node server.mjs`, port 3000, 17,510 rows loaded.
- Screenshots: `data/signaldeck-390.png` and `data/signaldeck-live-390.png`.
- No npm dependencies installed in the workspace. Helper package for BLAKE3 asset hashes was installed in `/tmp/cfhash`, not in the project.
- No deploys other than `signaldeck` Pages project and `signaldeck-api` Worker. No posts. No live site edits outside this project.

## Next steps

1. Pick 25 repos for audio and music, motion and video, web design, AI agent skills and CLIs, and 3D.
2. Check each on GitHub for license, stars, and last commit.
3. Install what installs in this workspace and run a real smoke test on each.
4. Record INSTALLED and CHECKED with real output, or FAILED with the real error.
5. Build one demo using at least one installed audio tool and one installed motion or design tool.
6. Update this file and README.md with real commands and counts.
