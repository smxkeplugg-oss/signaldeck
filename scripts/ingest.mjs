// Fetch title + description for every GitHub Signals repo page.
// Polite: 4 workers, 120 ms pause, retries, disk cache, resumable.
import { mkdir, readFile, writeFile, appendFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SLUGS = path.join(ROOT, "data", "slugs.txt");
const OUT = path.join(ROOT, "data", "desc.jsonl");
const FAIL = path.join(ROOT, "data", "failed.jsonl");
const CACHE = path.join(ROOT, "data", "cache");
const WORKERS = Number(process.env.WORKERS || 4);
const PAUSE_MS = Number(process.env.PAUSE_MS || 120);
const TIMEOUT_MS = 20000;
const MAX_TRIES = 3;

const CATEGORIES = [
  ["audio", /\b(audio|music|musical|sound|sounds|tts|text-to-speech|speech|voice|voices|whisper|podcast|synth|synthesizer|midi|daw|song|songs|transcribe|transcription|asr|acapella|vocal|vocals|beat|beats|stem|stems|sampler|equalizer|reverb)\b/i],
  ["video", /\b(video|videos|ffmpeg|motion|animation|animated|animate|film|movie|editor|subtitle|subtitles|caption|captions|reel|reels|youtube|tiktok|vfx|clip|clips|keyframe|keyframes|timeline|storyboard|cinematic|transcode|transcoding)\b/i],
  ["3d", /\b(3d|blender|threejs|three\.js|webgl|webgpu|unity|unreal|godot|shader|shaders|mesh|meshes|voxel|gltf|obj|fbx|cad|point.?cloud|sdf|raytrac\w*|renderer|rendering|modeling|sculpt\w*)\b/i],
  ["design", /\b(design|designs|designer|ui|ux|figma|icon|icons|font|fonts|typography|typeface|theme|themes|color|colors|palette|logo|logos|svg|layout|wireframe|prototype|mockup|illustrat\w*|graphic|graphics|brand\w*|css|tailwind|animation library)\b/i],
  ["agents", /\b(agent|agents|agentic|llm|llms|mcp|model context protocol|rag|chatbot|chatbots|prompt|prompts|prompting|assistant|assistants|gpt|claude|openai|anthropic|langchain|llamaindex|skill|skills|workflow|workflows|automation|automate|autonomous|copilot|ai|artificial intelligence|machine learning|deep learning|neural|transformer|embedding|embeddings|vector|fine.?tun\w*|inference)\b/i],
  ["cli", /\b(cli|command.?line|terminal|tui|shell|bash|zsh|shell script|console|npx|npm package|devtool|devtools|dotfiles|makefile)\b/i],
  ["web", /\b(web|website|websites|browser|frontend|front-end|react|next\.?js|vue|svelte|angular|astro|vite|html|javascript|typescript|http|api|rest|graphql|server|framework|chrome extension|extension|pwa|node|nodejs|deno|bun|saas|blog|cms|scrape|scraper|scraping|crawler|fetch)\b/i],
  ["data", /\b(data|database|databases|sql|sqlite|postgres|postgresql|mysql|mongodb|redis|analytics|etl|pipeline|pipelines|csv|dataset|datasets|parquet|duckdb|spark|kafka|dashboard|dashboards|monitoring|metrics|logs|logging|search|index|indexing|knowledge|graph|memory|storage|backup|sync|vector database|timeseries|time-series|bi|report|reports)\b/i],
  ["security", /\b(security|secure|vulnerability|vulnerabilities|cve|cves|exploit|pentest|penetration|auth|authentication|oauth|encryption|encrypt|malware|firewall|scan|scanner|privacy|secret|secrets|password|passwords|sast|zero.?day|cyber|hack\w*|threat|phishing|sandbox|permission|permissions|rbac|jwt|tls|ssl|certificate|cryptograph\w*)\b/i],
];

export function classify(text) {
  for (const [name, re] of CATEGORIES) if (re.test(text)) return name;
  return "other";
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "-", mdash: "-", hellip: "...", rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', copy: "(c)", reg: "(R)", trade: "TM" };

export function decodeEntities(s) {
  if (!s) return "";
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-zA-Z]+);/g, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

function pick(re, html) {
  const m = html.match(re);
  return m ? decodeEntities(m[1]) : "";
}

export function parsePage(html, slug) {
  const [owner, repo] = slug.split("/");
  const h1 = pick(/<h1[^>]*class="[^"]*big-name[^"]*"[^>]*>([\s\S]*?)<\/h1>/i, html);
  const ogTitle = pick(/<meta[^>]*property="og:title"[^>]*content="([^"]*)"/i, html);
  const titleTag = pick(/<title>([\s\S]*?)<\/title>/i, html);
  let title = h1 || ogTitle.replace(/\s+by\s+[^\s—]+.*$/i, "").replace(/\s+—\s+GitHub Signals$/i, "") || titleTag.replace(/\s+by\s+.*$/i, "") || repo;
  title = title.replace(/\s+—\s+GitHub Signals$/i, "").trim();
  const desc = pick(/<meta[^>]*name="description"[^>]*content="([^"]*)"/i, html) || pick(/<meta[^>]*property="og:description"[^>]*content="([^"]*)"/i, html);
  const text = `${slug} ${title} ${desc}`;
  return {
    slug,
    id: `${owner}/${repo}`,
    owner,
    repo,
    title,
    description: desc,
    category: classify(text),
    site_url: `https://githubsignals.io/repo/${owner}/${repo}/`,
    github_url: `https://github.com/${owner}/${repo}`,
  };
}

async function fetchOne(slug) {
  const cacheFile = path.join(CACHE, `${slug.replace(/\//g, "__")}.json`);
  if (existsSync(cacheFile)) {
    try {
      const row = JSON.parse(await readFile(cacheFile, "utf8"));
      if (row && row.ok) return row;
    } catch {}
  }
  const url = `https://githubsignals.io/repo/${slug}/`;
  let lastErr = "";
  for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: { "user-agent": "Signaldeck/1.0 (polite repo index; 4 workers)", "accept": "text/html" },
      });
      clearTimeout(timer);
      if (res.status === 200) {
        const html = await res.text();
        const row = { ok: true, ...parsePage(html, slug) };
        await writeFile(cacheFile, JSON.stringify(row));
        return row;
      }
      lastErr = `HTTP ${res.status}`;
      if (res.status === 404) break;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err.name === "AbortError" ? "timeout" : String(err.message || err);
    }
    await new Promise((r) => setTimeout(r, 500 * attempt));
  }
  const row = { ok: false, slug, error: lastErr };
  await writeFile(cacheFile, JSON.stringify(row));
  return row;
}

async function main() {
  await mkdir(CACHE, { recursive: true });
  const slugs = (await readFile(SLUGS, "utf8")).split(/\r?\n/).map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  const done = new Set();
  if (existsSync(OUT)) {
    const lines = (await readFile(OUT, "utf8")).split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      try {
        const row = JSON.parse(line);
        if (row && row.ok && row.slug) done.add(row.slug);
      } catch {}
    }
  }
  const todo = slugs.filter((s) => !done.has(s));
  console.log(`total=${slugs.length} done=${done.size} todo=${todo.length} workers=${WORKERS}`);
  let next = 0, ok = 0, failed = 0, written = 0;
  const started = Date.now();
  async function worker(id) {
    while (true) {
      const i = next++;
      if (i >= todo.length) return;
      const slug = todo[i];
      const row = await fetchOne(slug);
      if (row.ok) {
        await appendFile(OUT, JSON.stringify(row) + "\n");
        written++; ok++;
      } else {
        await appendFile(FAIL, JSON.stringify(row) + "\n");
        failed++;
      }
      if ((ok + failed) % 100 === 0) {
        const secs = ((Date.now() - started) / 1000).toFixed(0);
        console.log(`progress=${ok + failed}/${todo.length} ok=${ok} failed=${failed} secs=${secs}`);
      }
      await new Promise((r) => setTimeout(r, PAUSE_MS));
    }
  }
  await Promise.all(Array.from({ length: WORKERS }, (_, i) => worker(i + 1)));
  console.log(`DONE ok_added=${ok} failed=${failed} total_ok=${done.size + ok} secs=${((Date.now() - started) / 1000).toFixed(0)}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
