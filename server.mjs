import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, "public");
const DATA = path.join(ROOT, "data", "desc.jsonl");
const PORT = Number(process.env.PORT || 3000);
const CATEGORIES = ["audio", "video", "design", "agents", "cli", "web", "data", "3d", "security", "other"];

function loadRows() {
  if (!existsSync(DATA)) return [];
  const rows = [];
  const seen = new Set();
  for (const line of readFileSync(DATA, "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line);
      if (!r || !r.ok || !r.slug || seen.has(r.slug)) continue;
      seen.add(r.slug);
      rows.push({
        slug: r.slug,
        owner: r.owner,
        repo: r.repo,
        title: r.title || r.repo || r.slug,
        description: r.description || "",
        category: CATEGORIES.includes(r.category) ? r.category : "other",
        site_url: r.site_url || `https://githubsignals.io/repo/${r.slug}/`,
        github_url: r.github_url || `https://github.com/${r.slug}`,
        haystack: `${r.slug} ${r.title || ""} ${r.description || ""} ${r.category || ""}`.toLowerCase(),
      });
    } catch {}
  }
  const byName = (a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }) || a.slug.localeCompare(b.slug);
  rows.sort(byName);
  return rows;
}

const rows = loadRows();
const counts = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
for (const r of rows) counts[r.category] = (counts[r.category] || 0) + 1;
const indexedAt = new Date().toISOString();

function search(params) {
  const q = (params.get("q") || "").trim().toLowerCase();
  const category = (params.get("category") || "all").toLowerCase();
  const sort = params.get("sort") === "name_desc" ? "name_desc" : "name_asc";
  const limit = Math.min(100, Math.max(1, Number(params.get("limit")) || 50));
  const page = Math.max(1, Number(params.get("page")) || 1);
  const words = q.split(/\s+/).filter(Boolean);
  let list = rows;
  if (category !== "all") list = list.filter((r) => r.category === category);
  if (words.length) list = list.filter((r) => words.every((w) => r.haystack.includes(w)));
  if (sort === "name_desc") list = list.slice().reverse();
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, pages);
  const start = (safePage - 1) * limit;
  const slice = list.slice(start, start + limit);
  return {
    total,
    page: safePage,
    pages,
    limit,
    items: slice.map(({ haystack, ...rest }) => rest),
  };
}

const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".json": "application/json; charset=utf-8" };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  if (url.pathname === "/api/stats") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify({ total: rows.length, categories: counts, indexedAt }));
    return;
  }
  if (url.pathname === "/api/search") {
    const payload = search(url.searchParams);
    res.writeHead(200, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
    res.end(JSON.stringify(payload));
    return;
  }
  const rel = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
  const file = path.join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC) || !existsSync(file)) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  try {
    const body = readFileSync(file);
    res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(body);
  } catch {
    res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("Server error");
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Signaldeck listening on http://0.0.0.0:${PORT} rows=${rows.length}`);
});
