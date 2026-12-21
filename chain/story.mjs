// story.mjs — PLAIN TEXT TO BELIEFS THROUGH ONE FRESH LOG. Each stage is its own process and takes its input from the log; nothing here reads a file of answers.
//   perceive  khora    the text is read once by the canonical reader into EOT; mentions are admitted from those records
//   relate    janus    same-word links, and for every mention what it may be (offers)
//   hold      penelope who is who, weighed with the language's kept habit; she may hold none
//   clauses   janus    claims marked off in EOT, with who written in from what she holds
//   believe   penelope claims proposed, tested, landed
//   correct <source> <word@s> <word@s|none>   one "who is who" is told otherwise by a named source: Penelope judges again only what read a changed
//                      being and keeps the overturn as a difference mark; janus cuts again only the sentences of those beings; claims are tested again
//   show               what stands on the log, in words
//   add <source> <textfile>   one more text onto a log that holds others: every stage works on that text alone, and reads the log through its index
//                      where the pharos checkout has one (LOG_WHOLE=1 reads it whole)
// usage: node chain/story.mjs <rundir> run <source> <textfile>        (a fresh rundir: all stages, one process each, then show)
//        node chain/story.mjs <rundir> correct <source> <word@sentence> <word@sentence|none>     (env CHECK=1: also weigh all afresh and compare)
//        node chain/story.mjs <rundir> perceive <source> <textfile> | relate | hold | clauses | believe | show
// env: ZENODOTUS, KHORA_HOME, JANUS_HOME, PENELOPE_HOME, PANINI_HOME, PANINI_HABITS_DIR, PHAROS_REPO, KHORA_PRIORS_DIR,
//      PHAROS_HOME (the pharos whose rules gate the reader), FOLD_UD_CODECS or ENG_PRIORS (the folder of our own GUM codec)
//      STANZA_PYTHON, STANZA_MODELS (the neural English parser, the DEFAULT since 2026-12-04; PARSER=ours asks for our own codec instead)
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { penelopeKit } from "./penelope-kit.mjs";

const SELF = fileURLToPath(import.meta.url), LANG = "eng";
const NEED = ["ZENODOTUS", "KHORA_HOME", "JANUS_HOME", "PENELOPE_HOME", "PANINI_HOME", "PANINI_HABITS_DIR", "PHAROS_REPO", "KHORA_PRIORS_DIR", "PHAROS_HOME"];
const missing = NEED.filter((k) => !process.env[k]); if (missing.length) { console.error(`refused: set ${missing.join(", ")}`); process.exit(2); }
const [dirArg, stage, ...rest] = process.argv.slice(2); if (!dirArg || !stage) { console.error("usage: node chain/story.mjs <rundir> run|add|correct|perceive|relate|hold|clauses|believe|show"); process.exit(2); }
const run = resolve(dirArg), dir = join(run, "log");
const env = { ...process.env, PHAROS: join(run, "reader"), PHAROS_CHATTER: join(run, "chatter"), PHAROS_LIB: process.env.STORY_LIB ?? pathToFileURL(join(process.env.PHAROS_REPO, "lib/pharos.mjs")).href,
  FOLD_SUPPORT_AUX: process.env.FOLD_SUPPORT_AUX ?? join(process.env.PANINI_HOME, "tables/support-aux.json"),
  PENELOPE_KIT: penelopeKit(), JANUS_ALIASES: process.env.JANUS_ALIASES ?? join(process.env.JANUS_HOME, "native/organs/aliases.mjs") };
Object.assign(process.env, env);
const say = (x) => console.log(JSON.stringify(x));

if (stage === "run") {
  if (existsSync(dir) && readdirSync(dir).length) { console.error(`refused: ${dir} already holds a log; a run starts from an empty one`); process.exit(2); }
  for (const [s, ...a] of [["perceive", ...rest], ["relate"], ["hold"], ["clauses"], ["believe"], ["show"]]) execFileSync(process.execPath, [...process.execArgv, SELF, run, s, ...a], { stdio: "inherit", env });
  const scoped = join(env.PHAROS_REPO, "lib/scoped.mjs"); if (existsSync(scoped)) (await import(pathToFileURL(scoped).href)).refresh(dir); // so a later correction need not build it
  process.exit(0);
}

if (stage === "correct") {
  // the three working stages read the log through its index where the pharos checkout has one (lib/scoped.mjs), scoped to the one document; LOG_WHOLE=1 asks
  // for the whole log. STORY_DOC names which document, by its source (otherwise the newest).
  const scoped = join(env.PHAROS_REPO, "lib/scoped.mjs");
  let work = env;
  if (process.env.LOG_WHOLE !== "1" && existsSync(scoped)) { const S = await import(pathToFileURL(scoped).href), doc = S.newestObservation(dir, process.env.STORY_DOC || null); if (!doc) throw new Error("no such document on the log"); work = { ...env, STORY_LIB: pathToFileURL(scoped).href, PHAROS_SCOPE: doc }; }
  for (const [s, ...a] of [["tell", ...rest], ["recut"], ["believe"], ["show"]]) execFileSync(process.execPath, [...process.execArgv, SELF, run, s, ...a], { stdio: "inherit", env: s === "show" ? env : work });
  process.exit(0);
}

if (stage === "add") {
  const scoped = join(env.PHAROS_REPO, "lib/scoped.mjs"), indexed = process.env.LOG_WHOLE !== "1" && existsSync(scoped), [source] = rest;
  const lib = pathToFileURL(indexed ? scoped : join(env.PHAROS_REPO, "lib/pharos.mjs")).href, first = { ...env, STORY_LIB: lib };
  const child = (e, s, ...a) => execFileSync(process.execPath, [...process.execArgv, SELF, run, s, ...a], { stdio: "inherit", env: e });
  child(first, "perceive", ...rest);
  const L = await import(lib), doc = indexed ? L.newestObservation(dir, source) : L.entries(L.open("reading", { dir, writer: "panini" })).filter((e) => e.kind === "observation" && e.body.source === source).sort((a, b) => (a.at < b.at ? -1 : 1)).at(-1)?.body.doc;
  if (!doc) throw new Error("the text just perceived is not on the log");
  // believing reads only what bears on what changed since she last believed, found by referent through the pharos index (penelope salient.mjs)
  for (const s of ["relate", "hold", "clauses", "believe"]) child({ ...first, STORY_ONLY: doc, ...(indexed ? { PHAROS_SCOPE: doc } : {}) }, s);
  process.exit(0);
}

const load = (home, f) => import(pathToFileURL(join(process.env[home], f)).href);
const P = await import(env.PHAROS_LIB);
const open = (writer) => P.open("reading", { dir, writer });
const declare = (h, name, cell) => { if (!P.hasKind(h, name)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${name}`, body: { name, cell } }); };
const sha = (f) => createHash("sha256").update(readFileSync(f)).digest("hex").slice(0, 16);
const observations = (h) => P.entries(h).filter((e) => e.kind === "observation" && e.body.doc && (!process.env.STORY_ONLY || e.body.doc === process.env.STORY_ONLY));
const admissionOf = (h, doc) => P.entries(h).filter((e) => e.kind === "khora.admission_run" && e.addr === `sha256:${doc}`).sort((a, b) => (a.at > b.at ? 1 : -1)).at(-1)?.body.habit ?? null;
const newestBy = (h, kind, doc) => { const m = new Map(); for (const e of P.entries(h)) if (e.kind === kind && e.body.doc === doc && !(m.get(e.addr)?.at > e.at)) m.set(e.addr, e); return [...m.values()]; };
const weigher = async (admission, offersOf) => {
  const { karakaRows } = await import("../reader/adapters/text/karaka-total.mjs"), { weigherFor } = await load("PENELOPE_HOME", "organs/who-held.mjs");
  const W = await weigherFor(LANG, { admission, karakaRows, offersOf }); if (!W.weigh) throw new Error(`${W.gap.gap}: ${W.gap.detail}`); return W;
};

if (stage === "perceive") {
  const [source, file] = rest;
  const { readDocument } = await import("../reader/reading.js"), { loadGrammar } = await import("../reader/adapters/text/grammar-ud.js"), { karakaRows } = await import("../reader/adapters/text/karaka-total.mjs");
  const { denyingRows, closedWords } = await import("../reader/adapters/text/negators.mjs"), { localLexicon } = await import("../reader/adapters/text/wiktionary-pack.js"), { splitSentences: cut } = await import("../reader/adapters/text/spans.js"), { PACKS } = await import("../reader/adapters/text/grammar-packs.js");
  const { admitterFor } = await load("KHORA_HOME", "spine/admit.mjs"), { perceive } = await load("KHORA_HOME", "spine/perceive.mjs");
  // the codec the who-is-who habits were learned over, handed to the one reader and named on the record
  const G = await loadGrammar(LANG, { priors: process.env.ENG_PRIORS ?? join(process.env.FOLD_UD_CODECS ?? join(homedir(), ".fold/ud-codecs"), "eng-gum") }); if (!G) throw new Error("no codec for " + LANG);
  // THE ENGLISH PARSER: Stanza's English GUM models where they are named (STANZA_PYTHON, STANZA_MODELS: local files, nothing fetched); otherwise the GUM codec
  // of our own, said so on the record. PARSER=ours asks for ours. Either way the one reader reads, and the model file's hash is on the log.
  const text = readFileSync(file, "utf8");
  let parser = { name: `${G.parser.file.split("/").at(-1)}:${sha(G.parser.file)}`, parse: (t) => G.rowsOf(t) };
  // Stanza is the English reader by default (measured 2026-12-04, UP English EWT dev, roles right through the parse: ours 64.3%, Stanza 74.9%;
  // Panini REGISTER). Not configured is a refusal that says how, never a silent fall back to the weaker parser.
  if (process.env.PARSER !== "ours" && !(process.env.STANZA_PYTHON && process.env.STANZA_MODELS))
    throw new Error("the English reader is Stanza: set STANZA_PYTHON (a Python with stanza installed) and STANZA_MODELS (its English GUM models, local), or PARSER=ours to read with our own GUM codec");
  if (process.env.PARSER !== "ours") {
    const { stanzaRows, parseMemory } = await load("PANINI_HOME", "scripts/rows-from.mjs"), { splitSentences } = await import("../reader/adapters/text/spans.js");
    const memory = await parseMemory({ pharosRepo: env.PHAROS_REPO, dir: process.env.READER_MEMORY ?? dir });
    // the parser's working files hold the text in the plain: in a sealed log they go to the system's temporary folder and are removed when this stage ends
    const sealed = await load("PHAROS_REPO", "lib/disk.mjs").then((d) => !!d.sealedRoot(dir), () => false);
    const work = sealed ? (await import("node:fs")).mkdtempSync(join((await import("node:os")).tmpdir(), "parse-")) : join(run, "parse");
    if (sealed) { const { rmSync } = await import("node:fs"); process.on("exit", () => rmSync(work, { recursive: true, force: true })); }
    parser = stanzaRows({ python: process.env.STANZA_PYTHON, models: process.env.STANZA_MODELS, work, memory });
    parser.prefetch(splitSentences(text).map((x) => x.text));
  }
  // which words deny: the codec's treebank, then the dictionary (its closed-class words are asked for before the read)
  const words = closedWords({ codec: G, lexicon: localLexicon("en") }); await words.want(cut(text).flatMap((x) => parser.parse(x.text)));
  const codec = parser.name, rowsOf = (t) => karakaRows(denyingRows(parser.parse(t), { codec: G, words, helped: PACKS.en.helped }), { stem: LANG }); // every word with its kāraka label, so the roles travel on the EOT arcs
  const admitter = await admitterFor(LANG);
  const out = await perceive({ dir, text, source, language: LANG, codec, admitter, read: (text, language) => readDocument(text, { language, eotRowsOf: rowsOf }) });
  const h = open("panini"), head = (k) => { try { return execFileSync("git", ["-C", process.env[k], "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim(); } catch { return null; } };
  declare(h, "panini.story_run", "NUL·Pattern");
  P.weave(h, { cell: "NUL·Pattern", kind: "panini.story_run", addr: `story:${out.doc}`, of: [out.observation], body: { at: new Date().toISOString(), source, exploratory: true, codec, admission: admitter.habit?.sha256 ?? null,
    heads: Object.fromEntries(["ZENODOTUS", "KHORA_HOME", "JANUS_HOME", "PENELOPE_HOME", "PANINI_HOME"].map((k) => [k, head(k)])),
    files: Object.fromEntries([["KHORA_HOME", "spine/perceive.mjs"], ["KHORA_HOME", "spine/beings.mjs"], ["JANUS_HOME", "native/organs/mention-links.mjs"], ["JANUS_HOME", "native/organs/referents.mjs"], ["PENELOPE_HOME", "organs/who-held.mjs"], ["PENELOPE_HOME", "organs/beliefs.mjs"], ["JANUS_HOME", "native/organs/clauses.mjs"], ["PANINI_HOME", "chain/story.mjs"], ["PANINI_HOME", "scripts/rows-from.mjs"], ["PANINI_HOME", "scripts/stanza-parse.py"]].map(([k, f]) => [f, sha(join(process.env[k], f))])),
    note: "heads are the checkouts' commits; the files named are partly uncommitted, so their hashes are what ran" } });
  say({ khora: "perceived", source, sentences: out.sentences, mentions: out.admitted, gaps: [...new Set(out.gaps)] });
} else if (stage === "relate") {
  const { layerOf, linksOf, offersOf, depositLinks, depositPossibilities } = await load("JANUS_HOME", "native/organs/mention-links.mjs");
  const { resolvePronounsByPresence } = await import("../reader/adapters/text/pronouns.js"), { PRONOUN_PRESENCE_DEFAULT: D } = await import("../reader/adapters/text/pronoun-presence-chosen.js");
  const dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin };
  const h = open("janus");
  for (const o of observations(h)) {
    const doc = o.body.doc, layer = layerOf(P, h, doc), full = linksOf(layer, { resolve: resolvePronounsByPresence, dials });
    const wrote = depositLinks({ P, dir, doc }, { ...full, rung: "resolvePronounsByPresence", dials });
    const { reach } = await weigher(admissionOf(h, doc), offersOf);
    const offers = ["third", "speech", "noun"].flatMap((who) => offersOf(layer, { reach, who }).filter((x) => x.candidates.length).map((x) => ({ ...x, who })));
    const made = depositPossibilities({ P, dir, doc }, offers);
    say({ janus: "related", links: wrote.added, offers: made.added, reach });
  }
} else if (stage === "hold") {
  const { layerOf } = await load("JANUS_HOME", "native/organs/mention-links.mjs"), { depositHeld } = await load("PENELOPE_HOME", "organs/who-held.mjs"), { depositShares } = await load("PENELOPE_HOME", "organs/identity-beliefs.mjs");
  const h = open("penelope");
  for (const o of observations(h)) {
    const doc = o.body.doc, layer = layerOf(P, h, doc), possible = newestBy(h, "janus.possibilities", doc);
    // what she may choose among, and the links janus gives, are read from janus's entries; she does not work them out again
    const offersFromLog = (_, { who }) => possible.filter((e) => e.body.who === who).map((e) => ({ from: e.addr.slice("possible:".length), candidates: e.body.candidates }));
    const links = newestBy(h, "janus.mention_link", doc).filter((e) => e.body.standing === "proposed").map((e) => e.body);
    const told = new Map(newestBy(h, "penelope.join", doc).filter((e) => e.body.basis === "told").map((e) => [e.body.from, e.body.to]));
    const W = await weigher(admissionOf(h, doc), offersFromLog), out = W.weigh(layer, links, { told });
    const restOn = new Map(possible.map((e) => [e.addr.slice("possible:".length), e.id])), have = new Map(newestBy(h, "belief_share", doc).map((e) => [e.addr, e]));
    const shape = (s) => new Map([...s].map(([k, v]) => [k, v.map((c) => ({ to: c.to, p: c.p, difference: null }))]));
    depositShares({ P, dir, doc }, [["habit_first", shape(out.first.shares)], ["habit_revised", shape(out.revised.shares)]], restOn, have);
    const held = depositHeld({ P, dir, doc }, out, { habit: W.habit, restOn });
    say({ penelope: "who is who", judged: held.added, joined: out.revised.pointer.size, habit: `${W.habit.name} ${W.habit.sha256.slice(0, 12)}` });
  }
} else if (stage === "clauses") {
  const { layerOf } = await load("JANUS_HOME", "native/organs/mention-links.mjs"), { referentsOf } = await load("JANUS_HOME", "native/organs/referents.mjs");
  const { segment, openJanus } = await load("JANUS_HOME", "native/organs/clauses.mjs"), h = openJanus(dir, "reading");
  const refer = (o) => {
    if (!o.body.doc) return null;
    const joins = new Map(newestBy(h, "penelope.join", o.body.doc).filter((e) => e.body.standing === "held").map((e) => [e.body.from, { to: e.body.to, entry: e.id }]));
    return referentsOf(o.body.records, layerOf(P, h, o.body.doc).mentions, joins);
  };
  const wrote = segment(h, { refer, only: process.env.STORY_ONLY ?? null });
  say({ janus: "clauses", wrote: wrote.length, asserted: wrote.filter((e) => e.body.asserted).length });
} else if (stage === "tell") {
  const [source, what, as] = rest, { layerOf } = await load("JANUS_HOME", "native/organs/mention-links.mjs"), { depositCorrection } = await load("PENELOPE_HOME", "organs/who-held.mjs");
  const h = open("penelope"), o = observations(h).filter((x) => !process.env.STORY_DOC || x.body.source === process.env.STORY_DOC).at(-1), doc = o.body.doc, layer = layerOf(P, h, doc);
  const find = (spec) => { // regex-ok: the command's own address form word@sentence
    const [w, s] = String(spec).split("@"), hit = layer.mentions.filter((m) => m.kind === "written" && m.order === +s - 1 && layer.sentences.find((x) => x.order === m.order).rows.find((x) => String(x.id) === String(m.row)).form === w);
    if (hit.length !== 1) throw new Error(`${spec}: ${hit.length} mentions; name one as word@sentence`); return hit[0].entry;
  };
  const possible = newestBy(h, "janus.possibilities", doc), offersFromLog = (_, { who }) => possible.filter((e) => e.body.who === who).map((e) => ({ from: e.addr.slice("possible:".length), candidates: e.body.candidates }));
  const links = newestBy(h, "janus.mention_link", doc).filter((e) => e.body.standing === "proposed").map((e) => e.body);
  const W = await weigher(admissionOf(h, doc), offersFromLog), out = depositCorrection({ P, dir, doc }, { layer, links, from: find(what), to: as === "none" ? null : find(as), by: source, check: process.env.CHECK === "1" }, W);
  say({ penelope: "told", by: source, what, is: as, judgedAgain: `${out.rejudged.size} of ${out.judgements}`, moved: out.moved.size, joinsWritten: out.joinsWritten, habit: W.habit.loaded, cluesLookedUp: `${out.cluesLooked} of ${out.cluesHeld} learned`,
    ...(out.agrees ? { weighedAfresh: `${out.agrees.differ} mentions differ (${out.agrees.judgedAfresh} judged)` } : {}), ...(out.gap ? { gap: out.gap } : {}) });
  if (out.clues) console.log(`  carried the old call (score ${out.clues.score.old.toFixed(2)}): ${out.clues.old.slice(0, 4).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(" | ")}`);
} else if (stage === "recut") {
  const { layerOf } = await load("JANUS_HOME", "native/organs/mention-links.mjs"), { referentsOf } = await load("JANUS_HOME", "native/organs/referents.mjs");
  const { resegment, openJanus } = await load("JANUS_HOME", "native/organs/clauses.mjs"), h = openJanus(dir, "reading"), o = observations(h).filter((x) => !process.env.STORY_DOC || x.body.source === process.env.STORY_DOC).at(-1), doc = o.body.doc;
  const mark = P.entries(h).filter((e) => e.kind === "reading.difference" && e.body.doc === doc).at(-1), layer = layerOf(P, h, doc);
  const order = new Map(layer.mentions.map((m) => [m.entry, m.order])), records = new Set(mark.body.touched.map((id) => order.get(id)));
  const all = new Map(P.entries(h).filter((e) => e.kind === "penelope.join").map((e) => [e.id, e]));
  const stands = (a, b) => a === b || (all.has(a) && all.has(b) && all.get(a).addr === all.get(b).addr && all.get(a).body.to === all.get(b).body.to);
  const refer = (obs, only) => referentsOf(obs.body.records, layer.mentions, new Map(newestBy(h, "penelope.join", doc).filter((e) => e.body.standing === "held").map((e) => [e.body.from, { to: e.body.to, entry: e.id }])), { only });
  const r = resegment(h, o, { records, refer, stands });
  say({ janus: "cut again", sentences: `${records.size} of ${o.body.records.length}`, clausesCut: r.cut, superseded: r.wrote.length, leftAsTheyWere: r.held, logEntriesRead: P.entries(h).length, ...(P.size ? { ofLogEntries: P.size(dir).entries } : {}) });
} else if (stage === "believe") {
  const { openPenelope } = await load("PENELOPE_HOME", "organs/beliefs.mjs"), { considerWhatChanged } = await load("PENELOPE_HOME", "organs/salient.mjs");
  const r = considerWhatChanged(openPenelope(dir, "reading"));
  say({ penelope: "beliefs", wrote: r.wrote.length, read: r.mode, entriesRead: r.entriesRead });
} else if (stage === "show") {
  const { layerOf } = await load("JANUS_HOME", "native/organs/mention-links.mjs"), { clausesOf, currentClauses } = await load("JANUS_HOME", "native/organs/clauses.mjs"), { belief } = await load("PENELOPE_HOME", "organs/beliefs.mjs");
  const h = open("penelope"), all = P.entries(h), clauses = currentClauses(all).sort((a, b) => a.body.record - b.body.record);
  const letter = new Map(), called = new Map(); // the referents as they appear in the claims, lettered in order of appearance; what each was called
  const tag = (id) => { let l = letter.get(id); if (!l) { const i = letter.size; l = (i >= 26 ? String(Math.floor(i / 26)) : "") + String.fromCharCode(65 + (i % 26)); letter.set(id, l); } return l; };
  const inWords = (m) => {
    const node = new Map(m.nodes.map((n) => [n.key, n])), mark = new Map(m.markers.map((x) => [x.key, x]));
    const of = (k) => { const n = node.get(k), kids = m.arcs.filter((a) => a.from === k).map((a) => `${a.panini ?? a.rel}: ${of(a.to)}`), ms = n.markers.map((x) => mark.get(x)?.lemma).filter(Boolean); const id = n.referent ?? null; if (id) { const t = tag(id); (called.get(t) ?? called.set(t, new Set()).get(t)).add(n.lemma); } const hid = n.unwritten ? ` (unwritten #${tag(n.unwritten)})` : ""; return `${[...ms, n.lemma].join(" ")}${id ? ` #${tag(id)}` : ""}${hid}${kids.length ? ` [${kids.join("; ")}]` : ""}`; };
    return of(m.arcs.find((a) => !a.from).to);
  };
  for (const o of observations(h)) {
    const layer = layerOf(P, h, o.body.doc), at = new Map(layer.mentions.map((m) => [m.entry, m]));
    const word = (id) => { const m = at.get(id); if (!m) return "?"; const r = layer.sentences.find((s) => s.order === m.order).rows.find((x) => String(x.id) === String(m.row)); return `${m.kind === "written" ? r.form : `(subject of ${r.form})`} s${m.order + 1}`; };
    console.log(`\nsaid by ${o.body.source}:`); o.body.records.forEach((r, i) => console.log(`  s${i + 1}  ${r.surface.text}`));
    console.log("who is who, as Penelope holds it:");
    for (const e of newestBy(h, "penelope.join", o.body.doc).filter((x) => x.body.standing === "held")) console.log(`  ${word(e.body.from)} = ${word(e.body.to)}${e.body.basis === "given" ? "  (same word, given by janus)" : e.body.basis === "told" ? "  (told)" : e.body.basis === "sieve" ? "  (a safe pass)" : ""}`);
    for (const e of all.filter((x) => x.kind === "reading.difference" && x.body.doc === o.body.doc)) console.log(`  overturned: ${word(e.body.mention)} was ${e.body.was.to ? `= ${word(e.body.was.to)}` : "none"}, ${e.body.now.by} told ${e.body.now.to ? `= ${word(e.body.now.to)}` : "none"}`);
    console.log("claims:");
    for (const c of clauses.filter((e) => e.body.observation === o.id)) {
      const state = c.body.asserted ? belief(h, c.body.key).state : "not asserted";
      console.log(`  s${c.body.record + 1} ${c.body.polarity === "deny" ? "NOT " : ""}${inWords(c.body.meaning)}  → ${state}`);
    }
    console.log("referents, and what the claims call each:");
    for (const [t, words] of called) console.log(`  #${t}  ${[...words].join(" · ")}`);
    called.clear();
    const repeats = (keys) => keys.length - new Set(keys).size;
    const plain = o.body.records.flatMap((r) => clausesOf(r.meaning, r.language)).filter((c) => c.asserted).map((c) => c.key);
    const named = clauses.filter((e) => e.body.observation === o.id && e.body.asserted).map((e) => e.body.key);
    console.log(`claims said again: ${repeats(plain)} of ${plain.length} on the words alone, ${repeats(named)} of ${named.length} with who written in`);
  }
  const by = {}; for (const e of all) if (!["frame", "kind"].includes(e.kind)) by[`${e.by} ${e.kind}`] = (by[`${e.by} ${e.kind}`] ?? 0) + 1;
  console.log("\nwritten to the log:"); for (const [k, n] of Object.entries(by).sort()) console.log(`  ${String(n).padStart(4)}  ${k}`);
} else { console.error(`unknown stage ${stage}`); process.exit(2); }
process.exit(0);
