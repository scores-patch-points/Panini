// place-giver.js — a GIVER for places: is this name, in the world, a place? Built like wikidata-name-giver.js; the walk (P31, then P279 to a place root) and its first nine roots are Zenodotus native/adapters/text/kind-hierarchy.js's (isPlaceType asks it of a WORD for a kind, "city"; this asks it of a NAME, "Memphis").
// The reading nominates and this ratifies: it never proposes an answer. Only the name is sent, never a sentence. Every settled answer is cached with its date; one that could not be asked is null and is not cached.
//   makePlaceGiver({ cacheFile, fetchImpl, rps, timeoutMs }) -> { placeOf(name) -> "place" | "no" | null, idsOf(name) -> [id], asked(name) -> boolean }
//   When the service says to slow down (429, 503) it is left alone for as long as it says, 30 seconds when it does not say; patienceMs is how long a caller will wait for that. Past it: null, and not kept.
//   "place": some entity of exactly that name is one. "no": there are entities of that name and none is. null: no entity of that name, or it could not be asked.
// TYPED GAP: "place" is weak for a name with many bearers (Lupus is a constellation, and Wikidata files that as a location); "no" is the strong answer.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const API = "https://www.wikidata.org/w/api.php", SPARQL = "https://query.wikidata.org/sparql", UA = "fold-reader/1.0 (place lookups; no document text is sent)";
/** geographic location, administrative territorial entity, human settlement, … (kind-hierarchy.js PLACE_ROOTS), and geographic entity, geographical feature, architectural structure */
export const PLACE_ROOTS = Object.freeze(["Q2221906", "Q56061", "Q486972", "Q7930989", "Q15284", "Q1645280", "Q6256", "Q7275", "Q1250464", "Q27096213", "Q618123", "Q811979"]);
export const defaultCache = () => path.join(process.env.KHORA_GIVER_CACHE_DIR || path.join(os.homedir(), ".khora", "giver-cache"), "wikidata-places.jsonl");
const fold = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").split("’").join("'").toLowerCase();   // regex-ok: unicode accent marks on a name's letters, not language
export function makePlaceGiver({ cacheFile = defaultCache(), fetchImpl = globalThis.fetch, rps = 2, timeoutMs = 6000, patienceMs = 3000 } = {}) {
  const cache = new Map(), kinds = new Map(), hold = (r) => (r.kind ? kinds.set(r.kind, r.place) : cache.set(r.name, r)), keep = (r) => { hold(r); if (cacheFile) { fs.mkdirSync(path.dirname(cacheFile), { recursive: true }); fs.appendFileSync(cacheFile, JSON.stringify(r) + "\n"); } };
  if (cacheFile && fs.existsSync(cacheFile)) for (const l of fs.readFileSync(cacheFile, "utf8").split("\n")) { if (!l.trim()) continue; try { hold(JSON.parse(l)); } catch { /* a torn last line is dropped */ } }
  let last = 0, shut = 0; const wait = async () => { const left = shut - Date.now(); if (left > patienceMs) throw new Error("wikidata asked us to wait"); if (left > 0) await new Promise((r) => setTimeout(r, left)); const at = Math.max(Date.now(), last + 1000 / rps); last = at; const d = at - Date.now(); if (d > 0) await new Promise((r) => setTimeout(r, d)); };
  const get = async (url, accept) => { await wait(); const r = await fetchImpl(url, { headers: { "user-agent": UA, accept }, signal: AbortSignal.timeout(timeoutMs) }); if (r.status === 429 || r.status === 503) { const s = Number(r.headers?.get?.("retry-after")); shut = Date.now() + 1000 * (s > 0 ? s : 30); if (shut - Date.now() <= patienceMs) return get(url, accept); } if (!r.ok) throw new Error(`wikidata ${r.status}`); return r.json(); };
  async function placeOf(name) {
    const k = fold(name); if (cache.has(k)) return cache.get(k).place;
    try {
      const s = await get(`${API}?${new URLSearchParams({ action: "wbsearchentities", search: name, language: "en", uselang: "en", type: "item", limit: "7", format: "json" })}`, "application/json");
      const ids = (s.search ?? []).filter((x) => fold(x.match?.text) === k || fold(x.label) === k).map((x) => x.id); let place = null, by = null;
      if (ids.length) {
        // what each IS (P31), and whether that kind is a kind of place (P279 up to a root). Kinds recur (city, village, church), so each is asked once and kept
        const g = await get(`${API}?${new URLSearchParams({ action: "wbgetentities", ids: ids.join("|"), props: "claims", format: "json" })}`, "application/json"), kindsOf = (id) => (g.entities?.[id]?.claims?.P31 ?? []).map((c) => c.mainsnak?.datavalue?.value?.id).filter(Boolean);
        const all = [...new Set(ids.flatMap(kindsOf))], ask = all.filter((q) => !kinds.has(q)), held = () => ids.filter((id) => kindsOf(id).some((q) => kinds.get(q)));
        if (!held().length && ask.length) { const j = await get(`${SPARQL}?format=json&query=${encodeURIComponent(`SELECT DISTINCT ?k WHERE { VALUES ?k { ${ask.map((x) => `wd:${x}`).join(" ")} } VALUES ?r { ${PLACE_ROOTS.map((x) => `wd:${x}`).join(" ")} } ?k wdt:P279* ?r . }`)}`, "application/sparql-results+json"), yes = new Set((j.results?.bindings ?? []).map((b) => b.k.value.split("/").at(-1))); for (const q of ask) keep({ kind: q, place: yes.has(q), asked: new Date().toISOString() }); }
        by = held(); place = by.length ? "place" : "no";
      }
      keep({ name: k, place, by, asked: new Date().toISOString() }); return place;
    } catch { return null; }
  }
  /** the entities a name is a place as, from what placeOf already asked: two names that share one are two names of one place ("Salonica", "Thessaloniki"). A nomination between two answers to ONE question, never asked of names met apart */
  const idsOf = (name) => cache.get(fold(name))?.by ?? [];
  /** was the name ever settled? A null from a name nobody could be asked about is not "nobody knows it" */
  const asked = (name) => cache.has(fold(name));
  return { placeOf, idsOf, asked };
}
