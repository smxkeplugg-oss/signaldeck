const CATS = [
  ["all", "All"],
  ["audio", "Audio"],
  ["video", "Video"],
  ["design", "Design"],
  ["agents", "Agents"],
  ["cli", "CLI"],
  ["web", "Web"],
  ["data", "Data"],
  ["3d", "3D"],
  ["security", "Security"],
  ["other", "Other"],
];

const API_BASE = (location.hostname === "localhost" || location.hostname === "127.0.0.1")
  ? ""
  : "https://signaldeck-api.smokemixlab.workers.dev";
const state = { q: "", category: "all", sort: "name_asc", page: 1, limit: 50, total: 0, pages: 1 };
const $ = (id) => document.getElementById(id);
const input = $("q");
const list = $("list");
const summary = $("summary");
const totalLine = $("total-line");
const cats = $("cats");
const sort = $("sort");
const prev = $("prev");
const next = $("next");
const pageLabel = $("page-label");
const clearBtn = $("clear");
const topBtn = $("top");
let categoryCounts = {};
let controller = null;
let debounceTimer = null;

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function renderCats() {
  cats.innerHTML = "";
  for (const [key, label] of CATS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.setAttribute("aria-pressed", String(state.category === key));
    b.dataset.cat = key;
    const n = key === "all" ? categoryCounts.all : categoryCounts[key];
    b.innerHTML = `${esc(label)}<span class="n">${Number(n || 0).toLocaleString("en-US")}</span>`;
    b.addEventListener("click", () => {
      state.category = key;
      state.page = 1;
      renderCats();
      load();
    });
    cats.appendChild(b);
  }
}

function renderItems(data) {
  if (!data.items.length) {
    list.innerHTML = `<li class="empty-state"><p>No repos match this search.</p><p>Try fewer words or pick All.</p></li>`;
    return;
  }
  list.innerHTML = data.items
    .map((r) => {
      const desc = r.description
        ? `<p class="desc">${esc(r.description)}</p>`
        : `<p class="desc empty">No description on the repo page.</p>`;
      return `<li class="card">
        <h2>${esc(r.title)}</h2>
        <p class="repo">${esc(r.owner)}/${esc(r.repo)}</p>
        ${desc}
        <div class="meta">
          <span class="badge">${esc(r.category)}</span>
          <a class="go" href="${esc(r.github_url)}" target="_blank" rel="noopener noreferrer">GitHub repo</a>
        </div>
      </li>`;
    })
    .join("");
}

async function load() {
  if (controller) controller.abort();
  controller = new AbortController();
  const params = new URLSearchParams({
    q: state.q,
    category: state.category,
    sort: state.sort,
    page: String(state.page),
    limit: String(state.limit),
  });
  summary.textContent = "Loading...";
  try {
    const res = await fetch(`${API_BASE}/api/search?${params}`, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.total = data.total;
    state.page = data.page;
    state.pages = data.pages;
    const from = data.total ? (data.page - 1) * data.limit + 1 : 0;
    const to = Math.min(data.total, data.page * data.limit);
    summary.textContent = data.total
      ? `Showing ${from.toLocaleString("en-US")} to ${to.toLocaleString("en-US")} of ${data.total.toLocaleString("en-US")} repos`
      : "No results";
    renderItems(data);
    prev.disabled = data.page <= 1;
    next.disabled = data.page >= data.pages;
    pageLabel.textContent = `Page ${data.page} / ${data.pages}`;
    syncUrl();
  } catch (err) {
    if (err.name === "AbortError") return;
    summary.textContent = "Could not load results.";
    list.innerHTML = `<li class="empty-state"><p>The search request failed.</p><p>${esc(err.message)}</p></li>`;
  }
}

function syncUrl() {
  const p = new URLSearchParams();
  if (state.q) p.set("q", state.q);
  if (state.category !== "all") p.set("category", state.category);
  if (state.sort !== "name_asc") p.set("sort", state.sort);
  if (state.page > 1) p.set("page", String(state.page));
  const qs = p.toString();
  history.replaceState(null, "", qs ? `/?${qs}` : "/");
}

function readUrl() {
  const p = new URLSearchParams(location.search);
  state.q = p.get("q") || "";
  const c = (p.get("category") || "all").toLowerCase();
  state.category = CATS.some(([k]) => k === c) ? c : "all";
  state.sort = p.get("sort") === "name_desc" ? "name_desc" : "name_asc";
  state.page = Math.max(1, Number(p.get("page")) || 1);
  input.value = state.q;
  sort.value = state.sort;
}

input.addEventListener("input", () => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    state.q = input.value.trim();
    state.page = 1;
    load();
  }, 180);
});

sort.addEventListener("change", () => {
  state.sort = sort.value;
  state.page = 1;
  load();
});

clearBtn.addEventListener("click", () => {
  input.value = "";
  state.q = "";
  state.page = 1;
  load();
  input.focus();
});

prev.addEventListener("click", () => {
  if (state.page > 1) {
    state.page--;
    load();
    window.scrollTo({ top: 0, behavior: "instant" });
  }
});

next.addEventListener("click", () => {
  if (state.page < state.pages) {
    state.page++;
    load();
    window.scrollTo({ top: 0, behavior: "instant" });
  }
});

topBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "instant" }));

async function boot() {
  readUrl();
  try {
    const res = await fetch(`${API_BASE}/api/stats`);
    const stats = await res.json();
    categoryCounts = { all: stats.total, ...stats.categories };
    totalLine.textContent = `${Number(stats.total).toLocaleString("en-US")} repos indexed`;
  } catch {
    totalLine.textContent = "Index count unavailable";
  }
  renderCats();
  load();
}

boot();
