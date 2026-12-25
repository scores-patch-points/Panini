// words.mjs: WHERE DID EACH WORD OF A TABLE COME FROM (2026-12-25). Three questions, asked of the entry a maker wrote. No list of words and no pattern over language is used: a word is a form the trees hold.
//   shape()     does the entry hold only the fields the table's stated shape has (SHAPES.json), each made of what it may be made of: a word field of forms in the trees the maker was given, a label
//               field of the trees' own tags, the codec's classes and the dictionary's sorts?
//   rename()    the same trees with every word swapped, one for one by seed, for a made-up one of the same letters' kind. A maker that counts gives the same counts under the made-up names.
//               A word typed into the maker is not in those trees, whatever the maker does with it: writes it down, leans a count on it, or hides when it sees none of its own.
//   differs()   the first entry with its words swapped, beside the entry made from the swapped trees: where they part.
const LETTER = /\p{L}/u, WORDISH = /[\p{L}\p{M}]/u, ATOM = /[\p{L}\p{N}_]+/gu;   // regex-ok (all three): kinds of character by Unicode's own classes; nothing about any language
const low = (s) => String(s).toLowerCase(), atoms = (s) => String(s).match(ATOM) ?? [];
export const blocksOf = (text) => text.split("\n\n").map((b) => b.split("\n").filter(Boolean)).filter((b) => b.some((l) => l[0] !== "#"));
const cells = (line) => line.split("\t"), isRow = (line) => line[0] !== "#";

// what the trees a maker is given hold: every form, lowered (its own lemma too), and every atom of their tags
export function given(texts) { const forms = new Set(), labels = new Set(), tags = new Map(), letters = new Set();
  for (const text of texts) for (const b of blocksOf(text)) for (const l of b) { if (!isRow(l)) continue; const c = cells(l), f = low(c[1]); forms.add(f); (tags.get(f) ?? tags.set(f, new Set()).get(f)).add(c[3]); for (const k of [3, 5, 7]) for (const a of atoms(c[k])) labels.add(a); for (const e of String(c[8] ?? "").split("|")) for (const a of atoms(e.split(":").slice(1, 2))) labels.add(a);
    for (const ch of f) if (LETTER.test(ch)) letters.add(ch); }
  return { forms, labels, tags, letters }; }

// ---- the made-up names ----
function rng(seed) { let x = seed >>> 0; return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296; }
export function nameMap(texts, seed) { const G = given(texts), lemmas = new Set(); for (const t of texts) for (const b of blocksOf(t)) for (const l of b) if (isRow(l)) lemmas.add(low(cells(l)[2])); const all = [...new Set([...G.forms, ...lemmas])].filter((w) => LETTER.test(w)).sort(), have = new Set([...G.forms, ...lemmas]), rnd = rng(seed);
  const pool = [...G.letters].filter((c) => { const u = c.toUpperCase(); return c.length === 1 && u.length === 1 && u.toLowerCase() === c && c.normalize("NFC") === c; }).sort(), two = (c) => c.toUpperCase() !== c, kinds = new Map([[true, pool.filter(two)], [false, pool.filter((c) => !two(c))]]), letter = (like) => { const P = kinds.get(two(like)).length ? kinds.get(two(like)) : pool; return P[Math.floor(rnd() * P.length)]; }, map = new Map(), used = new Set();   // a letter with a capital form stands for one that has it, and one without for one without: a word keeps as many written forms as it had
  for (const w of all) { let g, extra = 0; do { let n = 0; const o = []; for (const ch of w) { if (WORDISH.test(ch)) { o.push(letter(ch)); n++; } else o.push(ch); } while (n < 5 + (extra >> 3)) { o.push(letter([...w].find((c) => LETTER.test(c)))); n++; } g = o.join("").normalize("NFC"); extra++; } while (have.has(g) || used.has(g) || low(g) !== g); used.add(g); map.set(w, g); }
  return map; }
// the trees under the made-up names: forms, lemmas, tags and links only. The text line, notes and glosses go (they hold the real words), and sentence ids go with them.
export function rename(text, map) { const w = (s) => map.get(low(s)) ?? s;
  return blocksOf(text).map((b) => b.filter((l) => isRow(l) || l.startsWith("# newdoc")).map((l) => { if (!isRow(l)) return "# newdoc"; const c = cells(l); return [c[0], w(c[1]), w(c[2]), c[3], "_", c[5], c[6], c[7], String(c[8] ?? "_").split("|").map((e) => e.split(":").slice(0, 2).join(":")).join("|"), "_"].join("\t"); }).join("\n")).join("\n\n") + "\n\n"; }

// ---- the shape ----
const isNumber = (v) => typeof v === "number" && Number.isFinite(v);
// a key of a word field: the form it is or begins with (the longest one, up to a "|"), and the rest
function headOf(key, forms) { if (forms.has(key)) return [key, ""]; for (let i = key.lastIndexOf("|"); i >= 0; i = i ? key.lastIndexOf("|", i - 1) : -1) if (forms.has(key.slice(0, i))) return [key.slice(0, i), key.slice(i + 1)]; return null; }
export function shape(entry, spec, { G, signs = [], labels = [], trees, parts, licence, giver }) { const bad = [], ok = new Set([...G.labels, ...signs, ...labels]), label = (k) => atoms(k).every((a) => ok.has(a)), marks = (k) => k === "" || G.forms.has(k) || label(k), say = (at, why) => bad.push(`${at || "the entry"}: ${why}`), short = (k) => JSON.stringify(String(k)).slice(0, 40);
  const text = (v, forms_) => forms_.some((t) => { let rest = String(v); const pieces = t.split(/(\{[a-z]+\})/).filter(Boolean);   // regex-ok: a place in SHAPES.json's own sentences
    const go = (s, i) => { if (i === pieces.length) return s === ""; const p = pieces[i]; if (p === "{trees}") return s.startsWith(trees) && go(s.slice(trees.length), i + 1); if (p === "{part}") return parts.some((x) => s.startsWith(x) && go(s.slice(x.length), i + 1)); if (p === "{n}") { let k = 0; while (k < s.length && s[k] >= "0" && s[k] <= "9") k++; return k > 0 && go(s.slice(k), i + 1); } return s.startsWith(p) && go(s.slice(p.length), i + 1); }; return go(rest, 0); });
  const walk = (v, s, at) => { if (s === "number") { if (!isNumber(v)) say(at, "not a number"); return; } if (s === "licence") { if (v !== licence) say(at, "not the licence of the trees"); return; } if (s === "giver") { if ((v ?? null) !== (giver ?? null)) say(at, "not the codec's own giver"); return; }
    if (s.n) { if (!Array.isArray(v) || v.length !== s.n || !v.every(isNumber)) say(at, `not a list of ${s.n} numbers`); return; } if (s.text) { if (typeof v !== "string" || !text(v, s.text)) say(at, "not the sentence the table's shape states"); return; }
    if (s.list) { if (!Array.isArray(v) || !v.every((x) => typeof x === "string" && label(x))) say(at, "holds something that is not a tag"); return; }
    if (!v || typeof v !== "object" || Array.isArray(v)) return say(at, "not a map"); const kind = s.labels ? "labels" : s.words ? "words" : s.marks ? "marks" : null;
    if (!kind) { for (const k of Object.keys(v)) if (!Object.hasOwn(s, k)) say(at, `holds ${short(k)}, which the table's shape does not have`); for (const k of Object.keys(s)) { if (!Object.hasOwn(v, k)) say(at, `lacks ${short(k)}`); else walk(v[k], s[k], at ? `${at}.${k}` : k); } return; }
    for (const [k, x] of Object.entries(v)) { if (kind === "labels" && !label(k)) say(at, `${short(k)} is no tag of the trees, the codec or the dictionary`); if (kind === "marks" && !(label(k.slice(0, k.indexOf("|"))) && marks(k.slice(k.indexOf("|") + 1)))) say(at, `${short(k)} is not in the trees the maker was given`);
      if (kind === "words" && !label(k)) { const h = headOf(k, G.forms); if (!h) say(at, `${short(k)} is not in the trees the maker was given`); else if (!marks(h[1])) say(at, `${short(k)} holds something not in the trees the maker was given`); } walk(x, s[kind], at ? `${at}[]` : "[]"); } };
  walk(entry, spec, ""); return bad; }

// ---- the two entries side by side ----
const flat = (v, s, at, out, swap) => { if (v && typeof v === "object" && !Array.isArray(v)) { const kind = s?.labels ? "labels" : s?.words ? "words" : s?.marks ? "marks" : null; if (!Object.keys(v).length) out.set(`${at}{}`, ""); for (const [k, x] of Object.entries(v)) flat(x, kind ? s[kind] : s?.[k], `${at}\u0001${kind === "words" ? swap(k) : kind === "marks" ? `${k.slice(0, k.indexOf("|") + 1)}${swap(k.slice(k.indexOf("|") + 1))}` : k}`, out, swap); } else out.set(at, JSON.stringify(v)); return out; };
export function differs(entry, renamed, spec, { G, map, free = [] }) { const swapKey = (k) => { const h = headOf(k, G.forms); if (!h) return k; const m = (x) => map.get(x) ?? x; return h[1] === "" && !k.endsWith("|") ? m(h[0]) : `${m(h[0])}|${m(h[1])}`; };
  const A = flat(entry, spec, "", new Map(), swapKey), B = flat(renamed, spec, "", new Map(), (k) => k), out = [], isFree = (p) => free.includes(p.split("\u0001")[1]); let same = 0, freed = 0;
  for (const p of new Set([...A.keys(), ...B.keys()])) { if (isFree(p)) { freed++; continue; } if (A.get(p) === B.get(p)) same++; else out.push({ field: p.split("\u0001")[1] ?? "", only: !B.has(p) ? "first" : !A.has(p) ? "renamed" : "both" }); }
  return { same, freed, parted: out.length, where: [...new Set(out.map((o) => `${o.field}${o.only === "first" ? " (words the renamed trees do not give)" : o.only === "renamed" ? " (words only the renamed trees give)" : " (another count)"}`))].sort() }; }
// from nothing, nothing: every key but "*" gone and every number that is not free nought. A map of tags that all carry one and the same number says nothing either (a share dealt evenly before anything is counted)
export function holdsSomething(entry, spec, free = []) { const out = []; const walk = (v, s, at) => { if (typeof v === "number") { if (v !== 0) out.push(at); return; } if (Array.isArray(v)) { v.forEach((x) => (typeof x === "number" ? x !== 0 && out.push(at) : out.push(at))); return; } if (!v || typeof v !== "object") return; const kind = s?.labels || s?.words || s?.marks, V = Object.values(v); if (s?.labels === "number" && V.every((x) => x === V[0])) return; for (const [k, x] of Object.entries(v)) { if (!at && free.includes(k)) continue; if (kind && k !== "*") { out.push(at); continue; } walk(x, kind ? kind : s?.[k], at || k); } }; walk(entry, spec, ""); return [...new Set(out)]; }
