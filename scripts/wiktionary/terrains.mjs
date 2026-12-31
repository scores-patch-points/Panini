// terrains.mjs: WHERE EACH THING A DICTIONARY SAYS OF A WORD STANDS (the owner: "we've never ingested the dictionary properly with all the terrains"). A terrain is one of three questions asked at one of three sizes (reader/kernel/cube.js TERRAIN_BY_DOMAIN,
// hypercube/THEORY-GRAMMAR-36.md). An entry as fast-read.mjs gives it is laid out as facts: [terrain, what it is, the fact, which meaning (or null), who says so, when].
//   is it there?         Void        what is not here: a meaning sent elsewhere for, an explanation this reader could not read, a word nobody is quoted using
//                        Entity      the word itself, met: its spelling, its sound, its other spellings, and each time somebody is quoted using it
//                        Kind        the sort of word it is: its part of speech, its grammar, the broader word its thing is one of
//   how is it joined?    Field       the setting it lives in: what it is about, and where it is said
//                        Link        a tie to one other word: the same meaning, the opposite, the word it is a form of, the word it came from, a word of another language for it
//                        Network     the family it stands in: made from it, come of it elsewhere, its cousins, its sisters, what it takes in
//   what does it mean?   Atmosphere  how it feels to say: slang, old, rude, solemn
//                        Lens        one meaning as one giver words it, and a sentence it is shown in
//                        Paradigm    the rules people hold about using it
// WHO SAYS SO is its own column beside the terrain and never folded into it: "" is the dictionary's own writers, else the one quoted. WHEN is the quotation's year as it stands.
// Which terrain each PART of an entry goes to is DECLARED here, by hand, from the definitions above (2026-12-31); it is not measured, and evolve-able like any reading. A LABEL is not sorted here: the dictionary sorts its own (Module:labels/data: headed
// "Grammatical labels" and "Usage labels", and tables of topics and of regions), and a label it does not sort is given with no terrain, never guessed.
export const TERRAINS = ["Void", "Entity", "Kind", "Field", "Link", "Network", "Atmosphere", "Lens", "Paradigm"];
const PART = { form: "Entity", sound: "Entity", spelling: "Entity", "known since": "Entity", used: "Entity", "part of speech": "Kind", "kind of word": "Kind", broader: "Kind", about: "Field", "form of": "Link", "which form": "Kind", "head line": "Kind", endings: "Kind", same: "Link", opposite: "Link", translation: "Link", inherited: "Link", borrowed: "Link", derived: "Link", calqued: "Link", "made of": "Link", root: "Link", "clipped from": "Link", "formed back from": "Link", "named in its origin": "Link",
  cognate: "Network", twin: "Network", "made from it": "Network", "came of it": "Network", sister: "Network", kin: "Network", "see also": "Network", narrower: "Network", "part of": "Network", "has as part": "Network", meaning: "Lens", shown: "Lens", rule: "Paradigm", "not read": "Void", "no meaning given": "Void", "nobody quoted": "Void" };
const REL = { syn: "same", ant: "opposite", hyper: "broader", hypo: "narrower", holo: "part of", mero: "has as part", derived: "made from it", coord: "sister", kin: "kin", see: "see also" }, CAME = { inh: "inherited", bor: "borrowed", der: "derived", cal: "calqued", cog: "cognate", of: "made of", root: "root", clip: "clipped from", back: "formed back from", dbl: "twin", men: "named in its origin", date: "known since" };
const SORT = { grammatical: "Kind", usage: "Atmosphere", topical: "Field", regional: "Field" };

/** the dictionary's own label tables ({ module name: its text }) → Map label → { sort, is: its first name }; a label with two sorts keeps the first table's */
export function sortLabels(modules) {
  const out = new Map(), order = (n) => (n === "Module:labels/data" ? 0 : n.includes("/lang/") ? 2 : 1);
  for (const [name, text] of Object.entries(modules).filter(([n]) => n.startsWith("Module:labels/data")).sort((a, b) => order(a[0]) - order(b[0]) || (a[0] < b[0] ? -1 : 1))) {
    let head = null; const lang = /\/lang\/([^/]+)/.exec(name)?.[1] ?? "", parts = text.split(/^(?=labels\["|-- [A-Z][a-z]+(?: and similar)? labels)/m); // a table's text is a list of labels[…] = { … } under headings
    for (const p of parts) { const h = /^-- ([A-Z][a-z]+)(?: and similar)? labels/.exec(p); if (h) head = h[1].toLowerCase(); const m = /^labels\["([^"]+)"\]\s*=\s*\{([\s\S]*?)^\}/m.exec(p); if (!m) continue; const body = m[2], cat = /^\s*(topical|regional)_categories/m.exec(body)?.[1];
      const sort = name.endsWith("/qualifiers") ? "helper" : cat ?? (name.endsWith("/topical") ? "topical" : name.endsWith("/regional") ? "regional" : head in SORT ? head : /^\s*region\s*=|^\s*parent\s*=/m.test(body) || lang ? "regional" : null); if (!sort) continue;
      const names = [m[1], ...[...(/^\s*aliases\s*=\s*\{([^}]*)\}/m.exec(body)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((x) => x[1])]; for (const n of names) { const k = lang ? `${lang}|${n}` : n; if (!out.has(k)) out.set(k, { sort, is: m[1] }); } }
  }
  return out;
}

/** an entry → its facts, in the entry's own order; labels: sortLabels() of the same dump */
export function terrainsOf(e, labels = new Map()) {
  const out = [], put = (what, fact, at = null, by = "", when = "") => out.push([PART[what], what, fact, at, by, when]), one = (x) => (Array.isArray(x) ? x : [x]);
  put("form", e.w); for (const i of e.i ?? []) put("sound", i); for (const a of e.a ?? []) put("spelling", a);
  put("part of speech", e.p); for (const h of e.h ?? []) put("head line", h); for (const f of e.f ?? []) put("endings", f); for (const o of e.o ?? []) o.startsWith("=") ? put("kind of word", o.slice(1)) : put("about", o);
  for (const [how, ...x] of e.e ?? []) put(CAME[how], how === "date" ? x[1] : x); for (const d of e.d ?? []) put("came of it", d); for (const u of e.u ?? []) put("rule", u);
  const rel = (R, at) => { for (const [k, name] of Object.entries(REL)) for (const x of R?.[k] ?? []) put(name, one(x), at); }; rel(e.rel, null);
  for (const [i, s] of (e.s ?? []).entries()) {
    if (s.of) { put("form of", s.of, i); if (s.as) put("which form", s.as, i); } else if (s.g?.length) put("meaning", s.g, i); else put("no meaning given", s.tpl ?? [], i); if (s.gaps) put("not read", s.gaps, i);
    let far = []; /* "chiefly", "also": how far the next label holds */ for (const t of s.tags ?? []) { const l = labels.get(`${e.c}|${t}`) ?? labels.get(t); if (l?.sort === "helper") { far.push(l.is); continue; } out.push([l ? SORT[l.sort] : null, "label", far.length ? [l?.is ?? t, ...far] : l?.is ?? t, i, "", ""]); far = []; } for (const f of far) out.push([null, "label", f, i, "", ""]);
    rel(s, i); for (const x of s.x ?? []) put("shown", x, i); for (const [year, who, what, words, inEnglish, tpl] of s.q ?? []) put("used", [words ?? "", what ?? "", ...(inEnglish ? [inEnglish] : [])], i, who || tpl || "", year ?? "");
  }
  if (!(e.s ?? []).some((s) => s.q?.length)) put("nobody quoted", 0);
  for (const [k, ...W] of e.tv ?? []) for (const w of W) put("see also", [w], { said: e.ts?.[k] ?? "" });
  for (const [c, w, k, g, note] of e.t ?? []) put("translation", [c, w, ...(note ? [g ?? "", note] : g ? [g] : [])], typeof k === "number" ? { said: e.ts?.[k] ?? "" } : null); // the page words the meaning again above its translations; which of the numbered meanings that is, is not said, so it is kept in its own words
  return out;
}

/* node terrains.mjs --modules lang-modules.json: the sorted labels as the pack keeps them (build-slim.mjs --labels), label → [sort, its first name when it is another] */
if (process.argv[1]?.endsWith("terrains.mjs") && process.argv[2] === "--modules") { const { readFileSync } = await import("node:fs"); console.log(JSON.stringify(Object.fromEntries([...sortLabels(JSON.parse(readFileSync(process.argv[3], "utf8")))].map(([k, { sort, is }]) => [k, is === k ? [sort] : [sort, is]])))); }
