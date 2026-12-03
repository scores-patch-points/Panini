// diagnose.mjs <corefud-data-dir> <split> — WHERE IS A PRONOUN LOST? Over the anaphors a CorefUD gold marks: does anything earlier name the same being;
// did khora see it; what kind of mention is the nearest one; did janus offer it; and what do very plain rules get when they may point at ANY earlier
// mention (not only nouns). By kind of anaphor. Reads the log, writes one measure. env: READER_HOME, PENELOPE_HOME, JANUS_HOME, PHAROS_REPO, KHORA_READING_LOG.
import path from "node:path"; import { pathToFileURL } from "node:url";
import { goldLayers } from "./gold-layer.mjs";
const [DIR, split] = process.argv.slice(2);
const need = (n) => { const v = process.env[n]; if (!v) throw new Error(`set ${n}`); return v; };
const load = (home, f) => import(pathToFileURL(path.join(need(home), f)).href);
const { mentionsOf, differenceOf } = await load("PENELOPE_HOME", "organs/identity-beliefs.mjs");
const { linksOf } = await load("JANUS_HOME", "native/organs/mention-links.mjs");
const { resolvePronounsByPresence } = await load("READER_HOME", "native/adapters/text/pronouns.js");
const { PRONOUN_PRESENCE_DEFAULT: D } = await load("READER_HOME", "native/adapters/text/pronoun-presence-chosen.js");
const dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin };
const P = await load("PHAROS_REPO", "lib/pharos.mjs"), dir = need("KHORA_READING_LOG");
const { docs, source } = goldLayers({ P, dir, corpus: DIR, split });
const featsOf = (f) => Object.fromEntries(String(f ?? "").split("|").filter((x) => x.includes("=")).map((x) => x.split("=")));
const tally = new Map(), bump = (group, k, ok = true) => { for (const g of ["ALL", group]) { const t = tally.get(g) ?? tally.set(g, {}).get(g); t[k] = (t[k] ?? 0) + (ok ? 1 : 0); } };
const examples = [];
const before = (a, b) => { const [s, i] = a.split("."), [t, j] = b.split(/\.(.*)/); return +s < +t || (+s === +t && parseFloat(a.slice(s.length + 1)) < parseFloat(j)); };
for (const { L, ent, gold, tokenOf, gsents } of docs) {
  const ms = mentionsOf(L), rows = new Map(); for (const s of L.sentences) for (const r of s.rows) rows.set(`${s.order}.${r.id}`, r);
  const { possible } = linksOf(L, { resolve: resolvePronounsByPresence, dials, possibilities: true });
  const index = new Map(ms.map((m, i) => [m.entry, i])), raw = new Map(L.mentions.map((m) => [m.entry, m]));
  const info = (m) => { const r = rows.get(`${m.order}.${m.row}`) ?? {}, F = featsOf(r.feats), person = m.written ? F.Person : raw.get(m.entry).person; return { r, F, person }; };
  for (const x of possible) {
    const me = ent.get(x.from); if (!me || !x.candidates.length) continue;
    const i = index.get(x.from), a = ms[i], { r, F } = info(a);
    const kind = !a.written ? "unwritten subject" : F.Reflex === "Yes" ? "reflexive" : /Rel/.test(F.PronType ?? "") ? "relative" : /Int|Ind|Neg|Tot/.test(F.PronType ?? "") ? "question/indefinite" : F.PronType === "Dem" ? "demonstrative" : F.Poss === "Yes" ? "possessive" : F.PronType === "Prs" ? "personal" : "other"; // regex-ok: UD PronType values
    const earlier = ms.slice(0, i), same = earlier.filter((b) => ent.get(b.entry) === me);
    const mineAt = tokenOf.get(x.from), goldEarlier = [...gold].some(([at, e]) => e === me && at !== mineAt && before(at, mineAt));
    bump(kind, "n"); bump(kind, "goldEarlier", goldEarlier); bump(kind, "khoraEarlier", same.length > 0);
    const nouns = same.filter((b) => b.written && (b.upos === "NOUN" || b.upos === "PROPN"));
    bump(kind, "nounEarlier", nouns.length > 0);
    const offered = x.candidates.some((c) => ent.get(c.to) === me); bump(kind, "offered", offered);
    const top = x.candidates.filter((c) => c.agrees).sort((p, q) => q.activation - p.activation)[0];
    bump(kind, "janus", top && ent.get(top.to) === me);
    if (same.length) { const n = same[same.length - 1], ni = info(n); bump(kind, `nearest_${!n.written ? "unwritten" : n.upos === "NOUN" || n.upos === "PROPN" ? "noun" : ni.person === "1" || ni.person === "2" ? "1st/2nd" : "pronoun"}`); const d = a.order - n.order; bump(kind, `dist_${d === 0 ? "0" : d === 1 ? "1" : d <= 3 ? "2-3" : "4+"}`); }
    // plain rules over ANY earlier mention
    const person = info(a).person ?? "3";
    const ok = earlier.slice().reverse().filter((b) => !differenceOf(a, b, null) && (info(b).person ?? "3") === person);
    const pick = (name, b) => bump(kind, name, !!b && ent.get(b.entry) === me);
    pick("nearestAny", ok[0]);
    pick("nearestSubject", ok.find((b) => b.relation === "nsubj") ?? ok[0]);
    pick("prevSubject", ok.find((b) => b.relation === "nsubj" && b.order < a.order) ?? ok[0]);
    // what the sentence's own grammar says: a relative pronoun is the noun its clause hangs on; a reflexive is its clause's subject
    let syn = null;
    if (kind === "relative" && a.written) { let c = r; while (c && !String(c.deprel).startsWith("acl")) c = rows.get(`${a.order}.${c.head}`); if (c) syn = ms.find((b) => b.order === a.order && b.row === +c.head && b.written); }
    if (kind === "reflexive") syn = ms.find((b) => b.order === a.order && b.entry !== a.entry && b.relation === "nsubj" && b.predicateAt === a.predicateAt) ?? ok.find((b) => b.relation === "nsubj");
    if (syn !== null || kind === "relative" || kind === "reflexive") { pick("grammar", syn); bump(kind, "grammarAsked"); }
    if (!(top && ent.get(top.to) === me) && examples.length < 400 && same.length) examples.push({ kind, order: a.order, text: gsents[a.order].text, form: a.written ? r.form : `(unwritten with ${r.form})`, truth: same.slice(-1).map((b) => rows.get(`${b.order}.${b.row}`)?.form)[0], dist: a.order - same.at(-1).order, picked: top ? rows.get(`${ms[index.get(top.to)].order}.${ms[index.get(top.to)].row}`)?.form : "-" });
  }
}
const kinds = [...tally.keys()].sort((a, b) => tally.get(b).n - tally.get(a).n);
const cols = ["n", "goldEarlier", "khoraEarlier", "nounEarlier", "offered", "janus", "nearestAny", "nearestSubject", "prevSubject", "grammarAsked", "grammar"];
console.log(["kind".padEnd(20), ...cols].join(" "));
for (const k of kinds) console.log([k.padEnd(20), ...cols.map((c) => String(tally.get(k)[c] ?? 0).padStart(c.length))].join(" "));
const A = tally.get("ALL"); console.log("nearest earlier mention of the right being:", Object.entries(A).filter(([k]) => /^(nearest_|dist_)/.test(k)).map(([k, v]) => `${k} ${v}`).join(", "));
for (const e of examples.filter((_, i) => i % Math.max(1, Math.floor(examples.length / 6)) === 0).slice(0, 6)) console.log(JSON.stringify(e).slice(0, 420));
const ev = P.open("reading", { dir, writer: "panini.eval" });
P.weave(ev, { cell: "EVA·Figure", kind: "panini.measure", addr: `measure:diagnose:${source}`, body: { at: new Date().toISOString(), layer: "coreference", arm: "where-lost", split, exploratory: true, tally: Object.fromEntries(tally) } });
process.exit(0);
