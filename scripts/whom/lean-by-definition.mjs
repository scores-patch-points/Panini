// lean-by-definition.mjs: HOW PERSON-LIKE A NOUN IS, WHEN THE LESSONS NEVER MET IT, FROM ITS OWN DEFINITION.
// A new source of sense that we own: the dictionary says what kind of thing a noun is by the head of its definition ("caitiff: a base or despicable PERSON";
// "supper-time: the TIME at which supper is eaten"). The lean of a noun the lessons never met is the lean of the first definition head the lessons DID meet,
// following heads up to 2 steps, over its first 3 noun senses (the commonest lean; ties to the lower). No word is named here: the anchor is tables/whom.json's own learned lean.
//   INSTANCE=<an installed instance> node lean-by-definition.mjs <words file, one lemma a line> -> JSON { lemma: { lean, via: [heads], sense } } on stdout. Deterministic; no luck in it.
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL as U } from "node:url";
const E = process.env.INSTANCE; if (!E) { console.error("INSTANCE is not set: the folder of an installed instance (its run/env.json names the reader's priors, the dictionary door and the pinned Wiktionary pack). There is no default."); process.exit(2); }
const env = JSON.parse(fs.readFileSync(path.join(E, "run/env.json"), "utf8")); for (const [k, v] of Object.entries(env)) process.env[k] ??= v; delete process.env.PHAROS_MEMBERS;
const HERE = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../.."); // this checkout
const { Dictionary } = await import(U(`${HERE}/scripts/wiktionary/lookup.mjs`).href), D = new Dictionary({ pack: env.WIKTIONARY_PACK, /* the table in git was made over the pack of 2026-12-23 */ learned: "/dev/null", changed: "/dev/null", delta: "/dev/null" });
const { rowsOfWithPaniniRoles } = await import(U(path.join(env.PANINI_HOME, "reader/reading.js")).href), Pe = await rowsOfWithPaniniRoles("eng");
const LEAN = JSON.parse(fs.readFileSync(HERE + "/tables/whom.json", "utf8")).lessons.lean, low = (s) => String(s ?? "").toLowerCase();
const headC = new Map();
function headsOf(w) { // the heads of the definitions of w's first three noun senses, as lemmas
  if (headC.has(w)) return headC.get(w); const out = []; let r = null; try { r = D.resolve(w, { lang: "en", learn: false }); } catch { r = null; }
  const entries = (r?.entries ?? r ?? []), senses = [];
  for (const e of Array.isArray(entries) ? entries : []) { if (!/^noun$|^name$/.test(e.p ?? e.pos ?? "")) continue; for (const s of e.s ?? e.senses ?? []) { if (s.of) { senses.push({ of: s.of }); } else if (s.g?.[0] ?? s.glosses?.[0]) senses.push({ g: s.g?.[0] ?? s.glosses?.[0] }); } }
  for (const s of senses.slice(0, 3)) { if (s.of) { out.push(low(s.of)); continue; } try { const rows = Pe.rowsOf(s.g), h = rows.find((t) => t.head === 0); if (h && /^(NOUN|PROPN)$/.test(h.upos)) out.push(low(h.lemma ?? h.form)); else { const n = rows.find((t) => t.upos === "NOUN" && (t.head === h?.id)); if (n) out.push(low(n.lemma ?? n.form)); } } catch { /* a gloss the reader cannot read gives no head */ } }
  headC.set(w, out); return out;
}
function leanOf(w) { if (LEAN[w] !== undefined) return { lean: LEAN[w], via: [] }; const votes = [];
  for (const h0 of headsOf(w)) { let h = h0; const via = [h]; for (let d = 0; d < 2 && h && LEAN[h] === undefined; d++) { const nx = headsOf(h)[0]; if (!nx || via.includes(nx)) { h = null; break; } h = nx; via.push(h); } if (h && LEAN[h] !== undefined) votes.push({ lean: LEAN[h], via }); }
  if (!votes.length) return null; const c = {}; for (const v of votes) c[v.lean] = (c[v.lean] ?? 0) + 1; const best = Object.entries(c).sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]))[0][0]; return { lean: best, via: votes.find((v) => v.lean === best).via };
}
const words = fs.readFileSync(process.argv[2], "utf8").split("\n").map((x) => low(x.trim())).filter(Boolean), out = {};
for (const w of words) out[w] = leanOf(w);
console.log(JSON.stringify(out, null, 0));
