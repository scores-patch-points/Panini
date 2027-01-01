// place.mjs — what {{place|…}} says, in words: {{place|en|A <<country>> located primarily in <<r/Western Europe>>}} is "A country located primarily in Western Europe"; {{place|fr|country|cont/Europe|t=Germany}} is
// "Germany (a country in Europe)". The steps are those of Wiktionary's own program (Module:place), and what it knows of kinds of place and of names is in place-tables.json, taken from its own tables (place-tables.mjs).
// Links ([[…]]) are left standing: the reader of the line takes them off afterwards, as it does everywhere.
import fs from "node:fs";
const T = JSON.parse(fs.readFileSync(new URL("./place-tables.json", import.meta.url), "utf8")), has = (o, k) => o != null && Object.hasOwn(o, k), listed = (o, k) => (has(o, k) ? o[k] : []), get = (o, k) => (has(o, k) ? o[k] : undefined);
const THE = new Map(Object.entries(T.the).map(([k, v]) => [k, new Set(v)])), RE = Object.fromEntries(Object.entries(T.re).map(([k, v]) => [k, v.map((x) => new RegExp(x))]));
const flat = (s) => s.replace(/\[\[(?:[^\[\]|]*\|)?([^\[\]]*)\]\]/g, "$1").replace(/<[^<>]*>/g, ""), upper = (s) => s.replace(/^((?:\[\[(?:[^\[\]|]*\|)?)?)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
const many = (s) => s.replace(/(?:([^aeiou])y|(s|x|z|ch|sh))?$/, (_, y, e) => (y ? `${y}ies` : e ? `${e}es` : "s")); // regex-ok: how Wiktionary's own program spells the plural of a kind of place
const ONE = new Map(); for (const [k, d] of Object.entries(T.type)) ONE.set(d.plural ?? many(k), k);
const join = (L, by = "and") => (L.length < 3 ? L.join(` ${by} `) : `${L.slice(0, -1).join(", ")}, ${by} ${L.at(-1)}`), known = (t) => (has(T.type, t) ? t : ONE.get(t)), alias = (t) => get(T.alias, t) ?? t;

/** "former small city" → every way of parting it: ["", "former small city"], ["former", "small city"], ["former small", "city"]; the first is the whole */
function parted(kind) { const out = [["", "", alias(kind)]]; let had = "", rest = kind; for (let i; (i = rest.indexOf(" ")) > 0 && has(T.qual, rest.slice(0, i)); ) { const one = T.qual[rest.slice(0, i)].shown ?? rest.slice(0, i); rest = rest.slice(i + 1); out.push([had, one, alias(rest)]); had = had ? `${had} ${one}` : one; } return out; }
/** the kinds a kind is also looked up as, nearest first: itself, what it falls back on; and a former county as a former part of a country */
function kinds(kind, plain = false) {
  const out = [], put = (t) => { for (let k = known(t); k && !out.includes(k); k = T.type[k].fall) out.push(k); }, first = (t, f) => { for (const k of kinds(t, true)) { const v = f(T.type[k]); if (v != null) return v; } };
  for (const [, one, rest] of parted(kind)) {
    const gone = get(T.former, one) ?? (plain ? null : first(rest, (d) => d.was));
    if (gone) { const type = first(rest, (d) => d.former ?? d.class); if (type && type !== "!") { for (const g of gone) put(`${g} ${rest}`); for (const g of gone) put(`${g} ${type}`); break; } }
    if (one && has(T.as, one)) { out.push(T.as[one]); break; }
    put(rest);
  }
  return out;
}
const KINDS = new Map(), kindsOf = (k) => { let v = KINDS.get(k); if (!v) { if (KINDS.size > 5000) KINDS.clear(); KINDS.set(k, (v = kinds(k))); } return v; };
const of = (kind, f) => { for (const k of kindsOf(kind)) { const v = f(get(T.type, k) ?? {}, k); if (v != null && v !== false) return [v, k]; } return [undefined, undefined]; };
const said = (kind) => { for (const [had, one, rest] of parted(kind)) { const k = known(rest), before = [had, one].filter(Boolean).map((x) => `${x} `).join(""); if (k) { const d = T.type[k]; return before + (k === rest ? d.shown ?? k : d.shownAll ?? (d.shown ? many(d.shown) : rest)); } } const [had, one, rest] = parted(kind).at(-1); return [had, one, rest].filter(Boolean).join(" "); };
function article(kind) {
  const i = kind.indexOf(" "), q = i > 0 ? get(T.qual, kind.slice(0, i))?.art : undefined; if (q !== undefined) return q;
  return of(kind, (d) => d.the)[0] ? "the" : get(T.type, kind)?.art ?? (/^[aeiou]/i.test(flat(kind)) && !/^(?:uni(?!n)|u[bkrst][aeiou]|eu|one)/i.test(flat(kind)) ? "an" : "a"); // regex-ok: a and an, as its program writes them
}
/** does this name take "the": the United States, the Rhine, the Isle of Man */
function takesThe(shown, kind, name, affixed) {
  const s = flat(shown); if (s.startsWith("the ")) return false; const K = kindsOf(kind);
  return K.some((k) => THE.get(k)?.has(name)) || (!affixed && K.some((k) => T.type[k]?.held)) || RE["*"].some((r) => r.test(s)) || K.some((k) => (RE[k] ?? []).some((r) => r.test(s)));
}
/** parts a text at a mark, but not inside [[…]], {{…}} or <…> */
function cut(s, mark, spaced = true) { const out = []; let deep = 0, cur = ""; for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "[" || c === "<" || c === "{") deep++; else if (c === "]" || c === ">" || c === "}") deep = Math.max(0, deep - 1); if (c === "\\" && s[i + 1] === mark) { cur += mark; i++; continue; } if (c === mark && !deep && (spaced || !/\s/.test(s[i + 1] ?? ""))) { out.push(cur); cur = ""; } else cur += c; } out.push(cur); return out; }
const ofLang = (s) => /^(?:[^\[\]]*?):(?!\s)([\s\S]*)$/.exec(s)?.[1] ?? s; // regex-ok: "fr:Paris", a name with its language

/** "c/USA" → [{ kind: "country", name: "United States" }]; words without a kind stand as they are: [{ words: "in the southern" }] */
function larger(raw) {
  const [, hid, quiet, rest] = /^(!?)(\**)([\s\S]*)$/.exec(raw), [head, ...more] = cut(rest, "/"); if (!more.length) return [{ words: rest, hid: !!hid, quiet: !!quiet }];
  const [short, ...mods] = head.split(":"), kind = alias(short) || " " /* "/Cyprus": in something, and of what kind is not said */, names = cut(more.join("/"), ",", false), aff = mods.find((m) => /^(?:pref|suf|noaff)$/i.test(m)), at = /^pref$/i.test(aff ?? "") ? 0 : aff === "noaff" ? -1 : names.length - 1;
  return names.map((n, i) => { let name = ofLang(n); const bare = flat(name); if (!/\[\[[^\]]*\]\]./.test(name)) for (const k of kindsOf(kind)) if (has(T.name[k], bare)) { name = T.name[k][bare]; break; }
    return { kind, name, aff: i === at ? aff : null, plural: i === at && names.length > 1, bare: i !== at, the: i === 0 && mods.includes("the"), hid: !!hid, quiet: !!quiet }; });
}
function named(h, first) {
  if (h.hid) return ""; if (!h.kind) return h.words; let out = h.name, affix, before = false, seen = false, cap = false; const want = first || h.needs || h.the;
  const by = of(h.kind, (d, k) => (has(T.shows, k) ? k : null))[0]; if (by) { const b = flat(out), s = T.shown[by]?.[b], rule = T.shows[by], end = rule.replace("Zzz", "").trim(); if (s) out = s; else if (end && !b.toLowerCase().includes(end.toLowerCase())) out = `${out} ${end}`; }
  if (!h.bare) {
    const [typed, tk] = of(h.kind, (d) => (d.at ? d : null)), [d] = of(h.kind, (x) => ((x.at ?? x.affix ?? x.prefix ?? x.suffix) != null ? x : null)), at = h.aff ?? typed?.at ?? (d ? "suf" : undefined);
    if (h.aff ? h.aff !== "noaff" : at) { before = /^pref$/i.test(at); cap = /^[PS]/.test(at); affix = (before ? d?.prefix : d?.suffix) ?? d?.affix ?? (h.aff ? h.kind : tk);
      const no = [d?.no ?? typed?.no ?? affix.toLowerCase()].flat(); if (h.plural) affix = has(T.type, affix) ? T.type[affix].plural ?? many(affix) : many(affix); seen = no.some((x) => flat(out).toLowerCase().includes(x.toLowerCase())); if (cap) affix = affix.replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase()); }
  }
  if (affix && !before && !seen) /* an empty one is said to be none: Hong Kong, not "Hong Kong region" */ out = `${out} ${affix}`;
  if (want && (h.the || takesThe(out, h.kind, flat(h.name), !!h.aff))) out = `the ${out}`;
  if (affix && before && !seen) out = `${first ? "the " : ""}${affix} of ${out}`;
  return out;
}
const QUIET = new Set(["and", "in", "and the", "in the"]); // its own list of joining words that no comma stands before
function inPlace(L, i, kind, noPrefix) {
  const h = L[i]; if (noPrefix) return ` ${named(h, false)}`; if (h.hid) return ""; let out = "";
  if (i === 0) out = h.kind ? ` ${of(kind, (d) => d.prep)[0] ?? "in"} ` : h.words.startsWith(",") ? "" : " ";
  else { if (L[i - 1].kind && !h.quiet && !(h.words != null && QUIET.has(h.words))) out += ","; if (h.kind || !h.words.startsWith(",")) out += " "; if (h.words?.startsWith(",")) out = ""; }
  return out + named(h, i === 0);
}
const withAnd = (L) => L.flatMap((h, i) => (i ? [...(i === L.length - 1 ? [{ words: "and", hid: h.hid }] : []), { ...h, needs: true }] : [h]));

/** {{place|en|city/county seat|co/Davidson County|s/Tennessee}}: the kinds first, then what it lies in */
function inOrder(d, art) {
  const K = d.kinds, at = Math.max(K.lastIndexOf("and"), K.lastIndexOf("or")); let out = "", last = null, from = 0;
  if (at > 0 && at < K.length - 1) { const items = []; K.slice(0, at + 2).forEach((k, i) => { if (k === "and" || k === "or") return; if (i && k.startsWith("(")) items[items.length - 1] += ` ${k}`; else { last = k; items.push(said(k)); } }); out = join(items, K[at]); from = at + 2; }
  for (let i = from; i < K.length; i++) { const k = K[i]; if (k === "and" || k === "or" || k.startsWith("(")) { out += `${out ? " " : ""}${k}`; continue; } last = k; if (i) { const a = article(k); out += `, ${a ? `${a} ` : ""}`; } out += said(k); }
  d.in.forEach((_, i) => { out += inPlace(d.in, i, last ?? "", false); });
  if (art === null) return out; const a = art ?? article(K[0]); return a ? `${a} ${out}` : out;
}
/** "A <<neighborhood>> within <<dist/Fatih>>": words, with the kinds and the larger places marked among them */
function marked(text) { const L = [], K = []; let out = ""; text.split(/<<([\s\S]*?)>>/).forEach((x, i) => { if (i % 2 === 0) { out += x; return; } if (x.includes("/")) { const H = larger(x); H.forEach((h, j) => { if (j && !h.hid) out += j === H.length - 1 ? " and " : ", "; if (j) h.needs = true; L.push(h); out += named(h, false); }); } else { const m = /^([^:]+):(.+)$/.exec(x); K.push(m ? m[1] : x); out += said(m ? m[2] : x); } }); return { out, in: L, kinds: K }; }

const MODS = /(?<!<)<(?:[a-z]+:)(?:[^<>]|<[^<>]*>)*>/gi; // regex-ok: "Paris<id:city>", what is said beside a name in Wiktionary's notation
const terms = (raw) => { const by = /<conj:([^<>]*)>/.exec(raw)?.[1]; return { L: cut(raw, ",", false).map((x) => { const alt = /<alt:([^<>]*)>/.exec(x)?.[1], t = /<t:([^<>]*)>/.exec(x)?.[1], eq = /<eq:([^<>]*)>/.exec(x)?.[1]; const q = /<q:([^<>]*)>/.exec(x)?.[1], qq = /<qq:([^<>]*)>/.exec(x)?.[1]; return { name: (q ? `(${q}) ` : "") + (alt ?? ofLang(x.replace(MODS, ""))), t, eq, qq: qq ? ` (${qq})` : "" }; }), by }; };
// what may follow, in the order it is shown: [what the template calls it, the words, "or" between two, a sentence of its own in English]
const MORE = [["modern", "modern", "or"], ["now", "now,", "or"], ["full", "in full,", "or"], ["short", "short form", "or"], ["abbr", "abbreviation", "or"], ["former", "formerly,", "and"], ["official", "official name", "and", 1], ["capital", "capital", "and", 1], ["largest city", "largest city", "and", 1], ["caplc", "capital and largest city", "and", 2],
  ["seat", "seat", "and", 1], ["shire town", "shire town", "and", 1], ["headquarters", "headquarters", "and", 2], ["center", "administrative center", "and", 2], ["centre", "administrative centre", "and", 2]];
const SAME = { "fmr of": "former name of", "syn of": "synonym of", "abbr of": "abbreviation of", "abbrev of": "abbreviation of", "init of": "initialism of", "sylabbr of": "syllabic abbreviation of", "sylabbrev of": "syllabic abbreviation of", "ellip of": "ellipsis of", "clip of": "clipping of", "alt form": "alternative form of", "alt spell": "alternative spelling of", "alt sp": "alternative spelling of",
  "dated form": "dated form of", "dated spell": "dated spelling of", "dated sp": "dated spelling of", "arch form": "archaic form of", "arch spell": "archaic spelling of", "arch sp": "archaic spelling of", "obs form": "obsolete form of", "obs spell": "obsolete spelling of", "obs sp": "obsolete spelling of" };

/** the parts of {{place|…}} after its name, as they stand → what the page shows */
export function placeSaid(parts) {
  const a = [], o = {}; for (const x of parts) { const m = /^\s*([\w][\w -]*?)\s*=([\s\S]*)$/.exec(x); if (m && /^\d+$/.test(m[1])) a[+m[1] - 1] = m[2].trim(); else if (m) o[m[1]] = m[2].trim(); else a.push(x); }
  const en = a[0]?.trim() === "en", all = (k) => [o[k], ...Array.from({ length: 9 }, (_, i) => o[`${k}${i + 1}`])].filter(Boolean), t = all("t").flatMap((x) => cut(x, ",", false)).map((x) => ofLang(x.replace(MODS, ""))), alone = en && !t.length, big = alone && !o.nocap, D = [], form = [];
  let d = null; for (const raw of a.slice(1)) { const x = raw ?? "", bit = x.trim(); if (!bit) continue;
    if (/^@[a-z -]+:/.test(bit) && !d) { form.push(bit); continue; }
    if (/^;(?:\S|$)/.test(bit)) { if (d) { d.join = bit === ";" ? "; " : bit === ";;" ? " " : /^;[a-z]/i.test(bit) ? ` ${bit.slice(1)} ` : `${bit.slice(1)} `; d.art = bit === ";"; } d = null; continue; }
    if (!d && x.includes("<<")) { const S = x.split(/;(;[^ ]*)/); S.forEach((s, i) => { if (i % 2) { const j = S[i]; d.join = j === ";" ? "; " : j === ";;" ? " " : /^;[a-z]/i.test(j) ? ` ${j.slice(1)} ` : `${j.slice(1)} `; return; } const f = /^([\s\S]*?)<<(@[^>]*(?:<[^<>]*>[^>]*)*)>>/.exec(s); if (f && !form.length) { form.push(f[2]); form.pre = f[1]; s = s.slice(f[0].length); } D.push((d = { ...marked(s), new: true, more: [] })); }); continue; }
    if (!d) { D.push((d = { kinds: cut(bit, "/").map((k) => k.trim()), in: [] })); continue; }
    if (d.new) d.more.push(...withAnd(larger(bit))); else d.in.push(...withAnd(larger(bit))); }
  let out = "";
  form.forEach((f, i) => { const [, how, what] = /^@([a-z -]+):([\s\S]*)$/.exec(f), { L, by } = terms(what), K = D.flatMap((x) => x.kinds ?? []); let w = SAME[how] ?? how; if (big && !i && !form.pre) w = upper(w);
    out += `${i ? ", " : form.pre ?? ""}${w} ${join(L.map(({ name, t: g, eq, qq }) => `${!/\[\[/.test(name) && K.some((k) => takesThe(name, k, name, false)) ? "the " : ""}${name}${qq}${g ? ` (“${g}”)` : ""}${eq ? ` (= ${eq})` : ""}`), by)}`; });
  if (form.length && form.pre == null && (o.def ? o.def !== "-" : D.length)) out += ": ";
  if (o.def === "-") return out; const started = form.length > 0;
  if (o.def) out += o.def.includes("<<") ? marked(o.def).out : o.def;
  else D.forEach((x, i) => { let s; if (x.new) { s = (i === 0 && o.a ? `${o.a} ` : "") + x.out; const L = [...x.in, ...x.more]; x.more.forEach((_, j) => { s += inPlace(L, x.in.length + j, "", j === 0); }); }
    else { const art = i === 0 ? o.a : D[i - 1].art && x.in.some((h) => h.kind) ? undefined : null; s = inOrder(x, art); if (big && !i && !started) s = upper(s); } out += s + (x.join && i < D.length - 1 ? x.join : ""); });
  if (o.addl) out += /^[;:]/.test(o.addl) ? o.addl : o.addl.startsWith("_") ? ` ${o.addl.slice(1)}` : `, ${o.addl}`;
  for (const [k, w, by, own] of MORE) { const T2 = all(k).map(terms); if (!T2.length) continue; const L = T2.flatMap((x) => x.L).map(({ name, t: g, qq }) => name + qq + (g ? ` (“${g}”)` : "")); const seat = k === "seat" ? { county: "county seat", counties: "county seat", parish: "parish seat", parishes: "parish seat", borough: "borough seat", boroughs: "borough seat" }[D[0]?.kinds?.[0]] : null;
    let word = seat ?? w; if (own === 1 && L.length > 1) word = many(word); if (own) word += ":"; out += `${alone && own ? `. ${upper(word)}` : `; ${word}`} ${join(L, T2.find((x) => x.by)?.by ?? by)}`; }
  return t.length ? `${t.join(", ")}${out ? ` (${out})` : ""}` : out;
}

/** {{demonym-noun|es|the <<dept:pref/Valle del Cauca>>, <<c/Colombia>>|t=…|g=f}}: one who lives there, or what is of there */
export function fromPlace(someone, parts) {
  const a = parts.filter((x) => !/^\w+=/.test(x)), o = Object.fromEntries(parts.filter((x) => /^\w+=/.test(x)).map((x) => [x.slice(0, x.indexOf("=")), x.slice(x.indexOf("=") + 1).trim()])), where = a.slice(1).filter(Boolean).map((x) => ofLang(marked(x.replace(/(?<!<)<(?:qq|t):((?:[^<>]|<[^<>]*>)*)>/g, " ($1)").replace(MODS, "")).out)).join(" and "), she = o.g === "f" ? "female " : "";
  const what = someone ? `${she}native or inhabitant of ${where}` : `of, from or relating to ${where}`, t = [o.t, o.t1, o.t2, o.t3, o.t4].filter(Boolean).map((x) => she + x.replace(MODS, "")).join(", "); const he = o.g === "m" && a[0] !== "en" ? " (usually male)" : ""; return (t ? `${t} (${what})` : a[0] === "en" ? upper(someone ? `a ${what}` : what) : what) + he;
}
