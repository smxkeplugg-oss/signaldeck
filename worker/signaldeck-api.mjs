// Signaldeck search API Worker.
// Reads the public desc.jsonl from the GitHub repo, caches it in the Cache API,
// and serves /api/stats and /api/search with CORS for the Pages site.

const DATA_URL = "https://raw.githubusercontent.com/smxkeplugg-oss/signaldeck/main/data/desc.jsonl";
const CACHE_KEY = "https://signaldeck-api.internal/desc.jsonl";
const CACHE_TTL = 3600;
const CATEGORIES = ["audio", "video", "design", "agents", "cli", "web", "data", "3d", "security", "other"];

let memRows = null;
let memAt = 0;

async function loadRows() {
  if (memRows && Date.now() - memAt < 5 * 60 * 1000) return memRows;
  const cache = caches.default;
  let res = await cache.match(CACHE_KEY);
  if (!res) {
    res = await fetch(DATA_URL, { headers: { "user-agent": "SignaldeckWorker/1.0" } });
    if (!res.ok) throw new Error(`data fetch failed: HTTP ${res.status}`);
    const body = await res.text();
    const cached = new Response(body, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": `public, max-age=${CACHE_TTL}` },
    });
    await cache.put(CACHE_KEY, cached.clone());
    res = cached;
  }
  const text = await res.text();
  const rows = [];
  const seen = new Set();
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line);
      if (!r || !r.ok || !r.slug || seen.has(r.slug)) continue;
      seen.add(r.slug);
      const category = CATEGORIES.includes(r.category) ? r.category : "other";
      rows.push({
        slug: r.slug,
        owner: r.owner,
        repo: r.repo,
        title: r.title || r.repo || r.slug,
        description: r.description || "",
        category,
        site_url: r.site_url || `https://githubsignals.io/repo/${r.slug}/`,
        github_url: r.github_url || `https://github.com/${r.slug}`,
        haystack: `${r.slug} ${r.title || ""} ${r.description || ""} ${category}`.toLowerCase(),
      });
    } catch {}
  }
  rows.sort((a, b) => a.title.localeCompare(b.title, "en", { sensitivity: "base" }) || a.slug.localeCompare(b.slug));
  memRows = rows;
  memAt = Date.now();
  return rows;
}

function json(data, status = 200, origin = "*") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-headers": "content-type",
    },
  });
}

function search(rows, params) {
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
  return {
    total,
    page: safePage,
    pages,
    limit,
    items: list.slice(start, start + limit).map(({ haystack, ...rest }) => rest),
  };
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin") || "*";
    if (request.method === "OPTIONS") return json({}, 204, origin);
    if (url.pathname === "/") {
      return json({ name: "Signaldeck API", endpoints: ["/api/stats", "/api/search?q=audio&category=audio&sort=name_asc&page=1&limit=50"] }, 200, origin);
    }
    if (url.pathname !== "/api/stats" && url.pathname !== "/api/search") return json({ error: "not found" }, 404, origin);
    try {
      const rows = await loadRows();
      if (url.pathname === "/api/stats") {
        const categories = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
        for (const r of rows) categories[r.category] = (categories[r.category] || 0) + 1;
        return json({ total: rows.length, categories, indexedAt: new Date().toISOString() }, 200, origin);
      }
      return json(search(rows, url.searchParams), 200, origin);
    } catch (err) {
      return json({ error: String(err.message || err) }, 500, origin);
    }
  },
};
