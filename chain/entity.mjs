#!/usr/bin/env node
// entity.mjs: EVERY MENTION OF A TEXT ON A NAMELESS REFERENT, ON ONE LOG. Each stage is its own process, takes its input from the log, and writes under its own part's name
// with that part's own code; nothing here decides anything.
//   perceive  khora     the sentences' rows (as a UD codec gave them) become records; mentions are admitted from them
//   relate    janus     what follows from structure: the same word again, one being a speaking person; and for every pointing word everything it may be (offers), none chosen
//   hold      penelope  the reader's weights for each offered place and for "nothing" (reader/adapters/text/word-links.js, no name or gender prior) are handed to her;
//                       she forms the referents, lends every mention to one, and holds each pointing word's call with its rivals (her organs/entity.mjs)
//   show                what stands: each referent with the words on loan to it, each pointing word with its shares
//   tell <place> <referent id|none> <who says so>     a named source moves one mention; the call before it stays on the log
// usage: node chain/entity.mjs <logdir> read <source> <rowsfile>      (perceive, relate, hold, show; one process each)
//        node chain/entity.mjs <logdir> perceive <source> <rowsfile> | relate | hold | show | tell ...
// rowsfile: JSON, the sentences in order, each an array of rows { id, form, lemma, upos, feats, head, deprel } or { rows }. A plain text is read by chain/story.mjs perceive
// (the canonical reader) onto the same kind of log; relate and hold here then work on it as it stands.
// env: KHORA_HOME, JANUS_HOME, PENELOPE_HOME, PHAROS_REPO (checkouts handed in; none is looked for). ENTITY_REACH: how many sentences back janus offers (TYPED GAP: 8, typed, not measured).
import { existsSync, readFileSync } from "node:fs"; import { createHash } from "node:crypto"; import { execFileSync } from "node:child_process"; import { join, resolve } from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
const SELF = fileURLToPath(import.meta.url), STAGES = ["read", "perceive", "relate", "hold", "show", "tell"], [dirArg, stage, ...rest] = process.argv.slice(2), refuse = (why) => { console.error(`refused: ${why}`); process.exit(2); };
if (!dirArg || !STAGES.includes(stage)) refuse(`usage: node chain/entity.mjs <logdir> ${STAGES.join("|")} ...`);
for (const k of ["KHORA_HOME", "JANUS_HOME", "PENELOPE_HOME", "PHAROS_REPO"]) if (!process.env[k]) refuse(`set ${k}`);
if (!existsSync(join(process.env.PENELOPE_HOME, "organs/entity.mjs"))) refuse("the Penelope handed in (PENELOPE_HOME) does not hold organs/entity.mjs: it is older than the step that forms referents");
const dir = resolve(dirArg), load = (home, f) => import(pathToFileURL(join(process.env[home], f)).href), P = await load("PHAROS_REPO", "lib/pharos.mjs"), say = (x) => console.log(JSON.stringify(x));
const REACH = Number(process.env.ENTITY_REACH ?? 8), sha = (b) => createHash("sha256").update(b).digest("hex");
const docsOn = (h) => [...new Set(P.entries(h).filter((e) => e.kind === "observation" && e.body.doc).map((e) => e.body.doc))];

if (stage === "read") { for (const [s, ...a] of [["perceive", ...rest], ["relate"], ["hold"], ["show"]]) execFileSync(process.execPath, [...process.execArgv, SELF, dir, s, ...a], { stdio: "inherit" }); process.exit(0); }

if (stage === "perceive") {
  const [source, file] = rest; if (!source || !file) refuse("perceive <source> <rowsfile>");
  const { toEot } = await import("../reader/kernel/eot-rich.js"), { perceive } = await load("KHORA_HOME", "spine/perceive.mjs"), { admitterFor } = await load("KHORA_HOME", "spine/admit.mjs");
  const bytes = readFileSync(file), given = JSON.parse(bytes.toString("utf8")).map((s) => (Array.isArray(s) ? s : s.rows));
  // the sentence as written, from its rows: where a row says its place it is kept, else the words are set a space apart
  const sents = given.map((rows, i) => { let text = ""; const R = rows.map((r) => { if (r.start == null) { const start = text.length ? text.length + 1 : 0; text += (text.length ? " " : "") + r.form; return { ...r, start, end: start + String(r.form).length }; } if (r.start > text.length) text += " ".repeat(r.start - text.length); text += r.form; return { ...r }; }); return { key: `s${i}`, rows: R, text }; });
  const read = async () => ({ eot: sents.map((s) => toEot({ tokens: s.rows.map((r) => ({ ...r })), lines: s.rows.map((r) => [r.id, r.form, r.lemma, r.upos, "_", r.feats ?? "_", r.head, r.deprel, "_", "_"].join("\t")), sentId: s.key, text: s.text }, { language: null, source })), gaps: [] });
  const out = await perceive({ dir, text: sents.map((s) => s.text).join("\n"), source, language: null, read, codec: `rows handed in sha256:${sha(bytes).slice(0, 16)}`, admitter: await admitterFor(null, { habitsDir: null }), pharos: P });
  say({ khora: "perceived", doc: out.doc, sentences: out.sentences, mentions: out.admitted, gaps: [...new Set(out.gaps)] });
} else if (stage === "relate") {
  const { layerOf, linksOf, offersOf, depositLinks, depositPossibilities } = await load("JANUS_HOME", "native/organs/mention-links.mjs");
  const { resolvePronounsByPresence } = await import("../reader/adapters/text/pronouns.js"), { PRONOUN_PRESENCE_DEFAULT: D } = await import("../reader/adapters/text/pronoun-presence-chosen.js");
  const dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin }, h = P.open("reading", { dir, writer: "janus" });
  for (const doc of docsOn(h)) { const layer = layerOf(P, h, doc), full = linksOf(layer, { resolve: resolvePronounsByPresence, dials }), wrote = depositLinks({ P, dir, doc }, { ...full, rung: "resolvePronounsByPresence", dials });
    const offers = offersOf(layer, { reach: REACH, who: "third" }).map((x) => ({ ...x, who: "third" })), made = depositPossibilities({ P, dir, doc }, offers), types = {}; for (const l of full.links) types[l.type] = (types[l.type] ?? 0) + 1;
    say({ janus: "related", doc, links: types, added: wrote.added, pointing: offers.length, offers: made.added, reach: REACH, unbound: full.unbound }); }
} else if (stage === "hold") {
  const { layerIn, holdEntities } = await load("PENELOPE_HOME", "organs/entity.mjs"), { linkWords } = await import("../reader/adapters/text/word-links.js");
  const tableFile = process.env.PANINI_WORD_LINKS && process.env.PANINI_WORD_LINKS !== "off" ? process.env.PANINI_WORD_LINKS : fileURLToPath(new URL("../tables/word-links.json", import.meta.url)), table = process.env.PANINI_WORD_LINKS === "off" ? null : sha(readFileSync(tableFile));
  const h = P.open("reading", { dir, writer: "penelope" });
  for (const doc of docsOn(h)) { const L = layerIn(P, h, doc), S = L.sentences(), standing = new Set(L.mentions.map((m) => m.place)), place = (s, k) => { const p = `sha256:${doc}#s${S[s].order}t${S[s].rows[k].id}:written`; return standing.has(p) ? p : null; };
    // the weights: the reader's, over the rows as the log holds them. No name prior, no gender prior, no outside evidence, nothing ruled out (declared)
    const weights = new Map(); for (const l of linkWords(S.map((s) => s.rows), { paragraphs: null, names: null, evidence: null, firm: [] })) { const p = place(l.s, l.k); if (!p || !L.offers.has(p)) continue; const on = new Set(L.offers.get(p).candidates);
      weights.set(p, { offered: l.possible.map((c) => { const to = place(c.to.s, c.to.k); return { to: to && on.has(to) ? to : null, belief: c.belief }; }), nothing: l.nothing }); }
    say({ penelope: "held", ...holdEntities({ P, dir, doc }, { weights, table, reader: "word-links.js linkWords", seed: process.env.ENTITY_SEED ?? null }) }); }
} else if (stage === "tell") {
  const [place, to, ...who] = rest; if (!place || !to || !who.length) refuse("tell <place> <referent id|none> <who says so>");
  const { tellEntity } = await load("PENELOPE_HOME", "organs/entity.mjs"), doc = place.slice("sha256:".length, place.indexOf("#"));
  say({ penelope: "told", ...tellEntity({ P, dir, doc }, { mention: place, referent: to === "none" ? null : to, by: who.join(" ") }) });
} else if (stage === "show") {
  const { layerIn, entitiesIn, whereOf } = await load("PENELOPE_HOME", "organs/entity.mjs"), h = P.open("reading", { dir, writer: "panini" });
  for (const doc of docsOn(h)) { const S = new Map(layerIn(P, h, doc).sentences().map((s) => [s.order, s.rows])), E = entitiesIn(P, h, doc);
    const word = (p) => { const w = whereOf(p), r = (S.get(w.order) ?? []).find((x) => String(x.id) === w.row); return `${w.kind === "unwritten" ? "(" : ""}${r?.form ?? "?"}${w.kind === "unwritten" ? ")" : ""}@s${w.order}t${w.row}`; }, short = (id) => id.slice(0, 12);
    console.log(`document ${doc}: ${E.referents.length} referents, ${E.loans.size} mentions on loan, ${E.beliefs.size} pointing words`);
    for (const r of E.referents) console.log(`${short(r.id)}${r.open ? " (open)" : ""}: ${r.mentions.map((p) => { const l = E.loans.get(p); return `${word(p)} [${l.basis}${l.weight == null ? "" : ` ${l.weight.toFixed(2)}`}]`; }).join(", ")}`);
    for (const [p, b] of E.beliefs) console.log(`  ${word(p)} -> ${b.standing}${b.by ? ` by ${b.by}` : ""} ${short(b.to)} | ${b.possible.slice(0, 3).map((x) => `${short(x.referent)} ${x.share.toFixed(2)}`).join(", ")}${b.nothing == null ? " | unweighed" : ` | nothing ${b.nothing.toFixed(2)}, unplaced ${b.unplaced.toFixed(2)}`}`); }
}
