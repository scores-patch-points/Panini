// the-fold/pharos-gate.mjs — KHORA WORKS ONLY IF IT FLOWS THROUGH PHAROS (2026-11-18).
// The rules every repo works under are held ONCE, in pharos (pharos/rules/rules.json, checked by pharos/lib/gate.mjs). khora carries only a pointer: its holon.json (its one door, what the door needs, the hash of the rules it
// acknowledged). `assertPharos()` runs that gate at the door and REFUSES when it fails: no pharos found, a missing need, a stale acknowledgement. A refusal also leaves a chatter line in pharos (SAY-WHEN-REFUSED).
//   Where pharos is: PHAROS_HOME, handed in with no default.
//   Off (for a test or a one-off run that knows what it is doing): KHORA_NO_PHAROS_GATE=1. A page has no pharos and no gate: it is not a door.
import { IS_NODE, onNeedRefused, homesReport, libraryFile } from "./prior-source.mjs";
import { giversSummary } from "../organs/givers-summary.js";
import { loadNamePrior } from "../adapters/text/name-prior.js";
import { genderPriorChainFor } from "../adapters/text/gender-chain.js";
import { nestFromRead, containmentFromKarakas } from "../adapters/text/nest-from-read.js";
import { proformOf, rowsCarryFeats } from "../adapters/text/gender-from-corpus.js";
import { competencyOf } from "../adapters/text/language-competency.js";

const N = IS_NODE ? { crypto: (await import("node:crypto")).default, fs: (await import("node:fs")).default, os: (await import("node:os")).default, path: (await import("node:path")).default, url: await import("node:url") } : null;
// THE HOLON THAT ANSWERS FOR A READ: pharos takes its rules from that folder's holon.json and files the log under its name. The library's, as before the reader
// moved here, so one person's history is not split between two folders; this repository's own where no library stands. One log setting replaces this (plan step 7).
const ROOT = IS_NODE ? (N.fs.existsSync(libraryFile("holon.json")) ? libraryFile() : N.path.resolve(N.path.dirname(N.url.fileURLToPath(import.meta.url)), "..", "..")) : null;

// pharos is handed in as PHAROS_HOME, with no default: this repository looks for no other (nexus rule 15)
function candidates() {
  return process.env.PHAROS_HOME ? [N.path.resolve(process.env.PHAROS_HOME)] : [];
}
const tried = IS_NODE ? candidates() : [];
let GATE = null, loadError = null;
if (IS_NODE) {
  for (const p of tried) {
    const f = N.path.join(p, "lib", "gate.mjs");
    if (!N.fs.existsSync(f)) continue;
    try { GATE = await import(N.url.pathToFileURL(f).href); break; } catch (e) { loadError = `${f} did not load: ${String(e?.message ?? e).slice(0, 160)}`; }
  }
}
// A REFUSED NEED IS IN THE LOG (owner 2026-12-01: everything's work goes straight to the pharos log). The priors door (prior-source.mjs) knows nothing of pharos; it calls this sink, which leaves the refusal as a chatter line.
let CHATTER = null;
if (IS_NODE) {
  for (const p of tried) { const f = N.path.join(p, "lib", "chatter.mjs"); if (!N.fs.existsSync(f)) continue; try { CHATTER = await import(N.url.pathToFileURL(f).href); break; } catch { /* no chatter: the refusal still throws */ } }
  onNeedRefused((r) => { try { CHATTER?.chatter({ level: "error", where: "khora", what: "need_missing", detail: r }, { writer: "khora", dir: dirs().chatterDir }); } catch { /* a failed note must not hide the refusal */ } });
}
// the pharos lib itself, for weaving the FULL READ (the parse, not just the summary) — khora writes its own entries.
let P = null;
if (IS_NODE) {
  for (const p of tried) {
    const f = N.path.join(p, "lib", "pharos.mjs");
    if (!N.fs.existsSync(f)) continue;
    try { P = await import(N.url.pathToFileURL(f).href); break; } catch { /* the gate's loadError already names the path */ }
  }
}

// janus's link-gate (Structure link entries: karaka, identity, binding). The owner rule: khora computes these transiently for its own
// read but does NOT write them; janus owns the entries. Loaded from KHORA_JANUS_HOME when that is given. WITHOUT IT THOSE ENTRIES ARE
// NOT WRITTEN, AND THAT IS SAID (2026-12-03): it was a silent skip, and public janus main had no link-gate from 2026-11-29 on. The read still returns; it carries the typed
// gap `no_link_writer` (so its pharos entry names it) and the log gets one chatter line per process. A writer that throws is the gap `link_weave_failed`.
let JANUS_LINKS = null, linkLoadError = null;
const linkTried = IS_NODE && process.env.KHORA_JANUS_HOME ? [N.path.resolve(process.env.KHORA_JANUS_HOME)] : [];
if (IS_NODE) {
  for (const p of linkTried) {
    const f = N.path.join(p, "native", "organs", "link-gate.mjs");
    if (!N.fs.existsSync(f)) continue;
    try { JANUS_LINKS = await import(N.url.pathToFileURL(f).href); break; } catch (e) { linkLoadError = `${f} did not load: ${String(e?.message ?? e).slice(0, 160)}`; }
  }
}
const noLinkWriter = () => ({ gap: "no_link_writer", detail: `karaka, binding and identity entries are not written: no janus native/organs/link-gate.mjs. Looked in: ${linkTried.join(", ") || "(nowhere: KHORA_JANUS_HOME is not set)"}${linkLoadError ? `. ${linkLoadError}` : ""}. Set KHORA_JANUS_HOME to a janus checkout` });
const linkWeaveFailed = (what, e) => ({ gap: "link_weave_failed", detail: `janus link-gate ${what}: ${String(e?.message ?? e).slice(0, 160)}` });
const NOTED = new Set();
function noteLinkGap(g) {
  const k = `${g.gap}|${dirs().chatterDir ?? ""}`; if (g.gap === "no_link_writer") { if (NOTED.has(k)) return; NOTED.add(k); }
  try { CHATTER?.chatter({ level: "error", where: "khora", what: g.gap, detail: g.detail }, { writer: "khora", dir: dirs().chatterDir }); } catch { /* a failed note must not fail the read */ }
}

// where the log and the chatter go: PHAROS / PHAROS_CHATTER when set; under `node --test` a temp directory (tests never write to the real ~/.pharos); otherwise pharos' own default.
const dirs = () => { const test = !!process.env.NODE_TEST_CONTEXT; return { pharosDir: process.env.PHAROS ? undefined : test ? N.path.join(N.os.tmpdir(), "khora-test-pharos") : undefined, chatterDir: process.env.PHAROS_CHATTER ? undefined : test ? N.path.join(N.os.tmpdir(), "khora-test-chatter") : undefined }; };
let verdict = null;
export function assertPharos({ fresh = false } = {}) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1") return { ok: true, skipped: true };
  if (verdict && !fresh) { if (!verdict.ok) throw verdict.error; return verdict; }
  if (!GATE) {
    const err = new Error(`khora refused: pharos was not found, and khora works only through pharos (it holds the rules). Looked for lib/gate.mjs in: ${tried.join(" | ") || "(nowhere: PHAROS_HOME is not set)"}${loadError ? `. ${loadError}` : ""}. Set PHAROS_HOME to a pharos checkout with the gate (lib/gate.mjs).`);
    verdict = { ok: false, error: err }; throw err;
  }
  const r = GATE.gate(ROOT, { writer: "khora", ...dirs() });
  if (!r.ok) {
    const err = new Error(`khora refused by pharos' gate (${r.failures.map((f) => f.rule).join(", ")}):\n${r.failures.map((f) => `  - ${f.rule}: ${f.why}`).join("\n")}\nThe rules are held in pharos (${tried.find((p) => N.fs.existsSync(N.path.join(p, "lib", "gate.mjs"))) ?? "?"}/rules/rules.json). A refusal leaves a chatter line: pharos chatter --tail 5.`);
    verdict = { ok: false, error: err }; throw err;
  }
  verdict = r; return r;
}

// THE CAPACITIES of a read: each is something the canonical read HAS for the language (available) and something this read did or did not use (used). A read that left an available capacity out is refused by pharos (rule FULL-CAPACITY).
// Available is what the language's competency profile says exists (entry.competency.pieces / .pronouns, the priors on disk) plus the English name ruling; used is read off the entry (grammarPrior, the gaps it filed, pronounsPresence, presenceInputs).
export function capacitiesOf(w) {
  const c = w?.competency; if (!c || w.skipped) return { available: [], used: [] };
  const gaps = new Set((w.gaps ?? []).map((g) => g?.gap ?? g)); const eng = c.stem === "eng";
  const caps = [
    ["pos", !!c.pieces?.pos, w.vocabulary?.grammarPrior === true],
    ["morphology", !!c.pieces?.morphology, !gaps.has("no_morphology")],
    ["punctuation", !!c.pieces?.punctuation, !gaps.has("no_punctuation_prior")],
    ["dotted", !!c.pieces?.dotted, !gaps.has("no_dotted_prior")],
    ["clause-reader", eng || String(c.clauseReader ?? "").startsWith("case-marked"), w.clauses != null],   // only where a clause reader exists for the language (English parser; the case-marked seam): the positional reader is unvalidated elsewhere, so it is not claimed as a capacity there
    ["pronoun-binding", c.pronouns?.status === "bound", Array.isArray(w.pronounsPresence)],
    ["name-ruling", eng && !!loadNamePrior(), w.presenceInputs?.nameRuling === true],
    ["non-personal-ruling", eng, !gaps.has("pronoun_presence_no_nonpersonal_ruling")],
    ["proform-agreement", rowsCarryFeats(w.parse), w.proforms != null],   // a name's pro-form from the reflexives and possessives its own clause binds to it (the rows' FEATS), wherever the parser emits FEATS
  ];
  return { available: caps.filter((x) => x[1]).map((x) => x[0]), used: caps.filter((x) => x[1] && x[2]).map((x) => x[0]) };
}

// A READER BESIDE THE DOOR (reading-in-order.mjs) acts under the same two rules: the capacities the LANGUAGE has (the competency
// profile, as capacitiesOf reads it) against the ones this act uses. capacitiesFor is the up-front half (refuse before reading,
// not after); recordAct writes the one entry, by content hash, never the text.
export function capacitiesFor(stem, parse = null) { return capacitiesOf({ competency: competencyOf(stem), parse }).available; }
export function refuseUnlessFull({ door, stem, used, allowDegraded = false }) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1") return;
  assertPharos();
  const missing = capacitiesFor(stem).filter((c) => !used.includes(c));
  if (missing.length && !allowDegraded) { const { chatterDir } = dirs(); GATE.record(ROOT, { door, addr: "refused", degraded: false, chatterDir, writer: "khora", capacities: { available: capacitiesFor(stem), used } }); }
}
/** recordWork({ writer, what, body }) -> the entry, or null when there is no pharos to write to (gate off, or a page). The one function every repo's little log of work calls (pharos lib/gate.mjs `work`); a caller
 *  that must not lose the line (an audit trail) says so itself when this returns null. A write that fails throws, as every write at this gate does. */
export function recordWork({ writer, what, body = {} }) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1") return null;
  assertPharos();
  if (typeof GATE.work !== "function") return null;   // an older pharos without work(): the caller keeps its own record and says so
  const { pharosDir, chatterDir } = dirs();
  return GATE.work(ROOT, { writer, what, body, pharosDir, chatterDir });
}
export function recordAct({ door, text, stem, parse = null, used, body = {}, allowDegraded = false }) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1") return null;
  assertPharos();
  const { pharosDir, chatterDir } = dirs(); const str = String(text ?? "");
  return GATE.record(ROOT, { door, addr: `sha256:${N.crypto.createHash("sha256").update(str).digest("hex")}`, degraded: allowDegraded, pharosDir, chatterDir, writer: "khora", capacities: { available: capacitiesFor(stem, parse), used }, body: { chars: str.length, language: stem, ...body } });
}

// THE CAST OF AN ORDERED READ, WOVEN (kind `referent`, INS·Figure): each being by the text's hash and its ref, with every written form,
// the pro-forms its own clauses bind to it and its decided pro-form, so a later surface reads the referent off the pharos the
// same way instead of re-deriving it. Returns how many were woven.
export function weaveReferents({ text, referents, edges = [] }) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1" || !P || !referents?.length) return 0;
  const { pharosDir } = dirs(); const h = P.open("khora", { dir: pharosDir, writer: "khora" });
  for (const [kind, cell] of [["referent", "INS·Figure"]]) if (!P.entries(h).some((e) => e.kind === "kind" && e.addr === `kind:${kind}`)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell } });
  const doc = N.crypto.createHash("sha256").update(String(text ?? "")).digest("hex").slice(0, 16);
  // every name; a description only when the text returns to it (a one-off "a chair" is a mention, not yet a referent worth a line)
  const kept = referents.filter((b) => b.kind !== "nominal" || b.mentions > 1);
  // ONE bulk write per read (pharos weaveMany, the path for a giver that writes many unrelated entries): one entry at a time took minutes.
  const batch = [];
  for (const b of kept) batch.push({ cell: "INS·Figure", kind: "referent", addr: `${doc}:${b.ref}`, body: {
    kind: b.kind ?? "name", head: b.head ?? null, forms: (b.forms ?? []).slice(0, 24), mentions: b.mentions ?? 0, contested: b.contested ?? 0, first: b.first ?? null, last: b.last ?? null,
    proformForms: b.proformForms ?? [], pronouns: (b.pronouns ?? []).slice(0, 12), proform: b.proform ? { cls: b.proform.cls, contested: !!b.proform.contested, p: b.proform.p ?? null } : null, source: "reading-in-order.mjs (rows)" } });
  // identity edges are janus's (Structure, SYN·Pattern — never merges): khora hands the edges to janus's link-gate, which declares + weaves them as janus.
  let nLinks = 0;
  if (!JANUS_LINKS) { if (edges.length) noteLinkGap(noLinkWriter()); }
  else { try { nLinks = JANUS_LINKS.weaveIdentityLinks({ P, pharosDir, log: "khora", doc, edges }); } catch (e) { noteLinkGap(linkWeaveFailed("weaveIdentityLinks", e)); } }
  if (typeof P.weaveMany === "function") P.weaveMany(h, batch); else for (const x of batch) P.weave(h, x);
  return batch.length + nLinks;
}

// THE FILLS OF A FORM, WOVEN (kind `fill`; opt-in stage readFull(text, { fill }), organs/fill-form.js): one entry per field, by the text's hash, the form and the field, in ONE bulk write after the read's own
// record, and one record of the work done (`form.fill`). A fill is a link from a question to what the read says: its `referent` is the id of a being the read already wove (kind `being`, addr = the ref), so a later
// surface finds the answer by the being, not by words or a span; a literal (a year, a number) carries its address (character and byte span) as what finds it. An empty field is written too, with its typed reason:
// no silent empties. The document's own sentence is NEVER written (the gate's rule: by address and hash, never the text): the entry carries the sentence's address and the field's value, not the clause. The cell is PROVISIONAL (INS·Figure, as a referent's): the owner or pharos chooses the fill's cell. Returns how many entries were woven.
const FILL_CELL = "INS·Figure";
// A kind is declared once, by a raw scan of the log (P.missingKinds), never by building the whole view; `latest: "at"` says a later entry at the same address supersedes the earlier (a re-read, a re-fill).
const PROVISIONAL = "the cell is provisional: INS·Figure is a placeholder until the owner or pharos chooses the cell of this kind (reader/organs/fill-form.js)";
const declareKinds = (h, kinds) => { const missing = typeof P.missingKinds === "function" ? new Set(P.missingKinds(h, kinds.map(([k]) => k))) : null;
  for (const [kind, cell, schema] of kinds) if (missing ? missing.has(kind) : !P.entries(h).some((e) => e.kind === "kind" && e.addr === `kind:${kind}`)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell, schema, why: PROVISIONAL } }); };
const docOf = (text, doc) => doc ?? N.crypto.createHash("sha256").update(String(text ?? "")).digest("hex").slice(0, 16);
export function weaveFills({ text, doc: docGiven = null, fills }) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1" || !P || !fills?.fields?.length) return 0;
  assertPharos();   // the gate is asked before anything is written, as every act here
  const { pharosDir } = dirs(); const h = P.open("khora", { dir: pharosDir, writer: "khora" });
  declareKinds(h, [["fill", FILL_CELL, { latest: "at" }]]);
  const doc = docOf(text, docGiven), enc = encodeURIComponent;
  // one entry per address: ids and form names are escaped (a ":" in one cannot make two forms collide), and a repeated address keeps the last
  const byAddr = new Map(fills.fields.map((f) => [`${doc}:${enc(fills.form ?? "form")}:${enc(f.id)}`, f]));
  const batch = [...byAddr].map(([addr, f]) => ({ cell: FILL_CELL, kind: "fill", addr, body: {
    form: fills.form ?? null, author: fills.author ?? null, field: f.id, question: f.question, type: f.type, status: f.status, value: f.value ?? null, referent: f.referent ?? null, said: f.said ?? null,
    reason: f.reason ?? null, detail: f.detail ?? null, about: f.about ?? [], evidence: f.evidence ? (({ clause, ...rest }) => rest)(f.evidence) : null, source: "fill-form.js (eot-clauses.js over the read's own parse)" } }));
  if (typeof P.weaveMany === "function") P.weaveMany(h, batch); else for (const x of batch) P.weave(h, x);
  // `addr` is the read's own address (the act is written at sha256:<hash>), so this record joins the read's record exactly, not by a prefix. The work record goes where every repo's work goes (pharos work());
  // the fill entries go with the beings they point to (log "khora"): by default those are two logs (the holon's and khora's), as the read's own act and its beings already are.
  recordWork({ writer: "khora", what: "form.fill", body: { doc, addr: `sha256:${N.crypto.createHash("sha256").update(String(text ?? "")).digest("hex")}`, form: fills.form ?? null, fields: fills.summary?.fields ?? batch.length, filled: fills.summary?.filled ?? null, gaps: fills.summary?.gaps ?? {} } });
  return batch.length;
}

// THE CLAUSE FRAMES OF A READ, WOVEN (kind `clauses`; fill-form.js framesOfRead): ONE entry per document, addr = the text's hash, holding every sentence's frames (predicate, polarity, reported, from-a-question, its
// participants as REFERENTS with their addresses), the sentences' addresses and a small cast (ref, surface, written forms). No sentence of the document is in it. It is what lets a later question about the SAME
// document be answered by reading this entry and parsing only the question: no read, no parse of the document (the fold's principle: the surfaces read the log, they do not call the reader). `latest: "at"`: a re-read
// supersedes. The cell is PROVISIONAL (INS·Figure), as the fill's. A document whose frames pass MAX_FRAMES_BYTES is not woven: a typed gap, no chunking.
const MAX_FRAMES_BYTES = 3_000_000;
export function weaveClauses({ text, base }) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1" || !P || !base?.frames) return { woven: 0 };
  assertPharos();
  const body = { doc: docOf(text), ...base, source: "fill-form.js framesOfRead (eot-clauses.js over the read's own parse, cast and pronoun bindings)" };
  const size = JSON.stringify(body).length; if (size > MAX_FRAMES_BYTES) return { woven: 0, gap: "frames_too_large", bytes: size };
  const { pharosDir } = dirs(); const h = P.open("khora", { dir: pharosDir, writer: "khora" });
  declareKinds(h, [["clauses", FILL_CELL, { latest: "at" }]]);
  P.weave(h, { cell: FILL_CELL, kind: "clauses", addr: body.doc, body });
  return { woven: 1, bytes: size, doc: body.doc };
}
/** framesFromLog({ text | doc }) -> { base, doc, at } | { gap }: the latest clause frames woven for this document, by a raw scan of the log (P.latestOf), not by reading the document. */
export function framesFromLog({ text, doc: docGiven = null }) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1" || !P) return { gap: "no_log" };
  const { pharosDir } = dirs(); const h = P.open("khora", { dir: pharosDir, writer: "khora" }), doc = docOf(text, docGiven);
  const got = P.latestOf(h, { kind: "clauses", addr: doc });
  if (got.gap) return { gap: got.gap === "kind_undeclared" || got.gap === "no_latest_rule" ? "not_in_log" : got.gap };
  const e = got.entries[0]; if (!e?.body?.frames) return { gap: "not_in_log" };
  const { doc: _d, source: _s, ...base } = e.body; return { base, doc, at: e.at };
}

// THE LANGUAGE LOOP OF EVERY READ (2026-12-03, owner "Yes, wire it"; the-fold/language-loop.mjs). GROUND: the expectation the last read left in the log (kind `activation`, the channel Panini
// reading/codec-activation.mjs declared, at the cell it declared). FIGURE and PATTERN: each word's surprisal and how far it moved the expectation. The read carries it as `languageLoop` (off
// the wire), a sentence heard as another language than the one it was read as is the typed gap `language_not_as_read`, and the moved expectation is left for the next read. It switches no codec.
// KHORA_NO_LANGUAGE_LOOP=1 turns it off (the control).
const LOOP = IS_NODE ? await import("./language-loop.mjs") : null;
let LOOP_LOG = null;
const holonName = () => { try { return JSON.parse(N.fs.readFileSync(N.path.join(ROOT, "holon.json"), "utf8")).name || N.path.basename(ROOT); } catch { return N.path.basename(ROOT); } };
function hearRead(w, str, pharosDir) {
  if (!LOOP || !P || process.env.KHORA_NO_LANGUAGE_LOOP === "1") return null;
  try {
    const key = pharosDir || process.env.PHAROS || "";
    // read from the log leaveExpectation WRITES to (GATE.record names it after holon.json); with no PHAROS set, another name is another folder, and the loop forgot every read
    if (LOOP_LOG?.key !== key) LOOP_LOG = { key, h: P.open(holonName(), { dir: pharosDir, writer: "khora" }) };
    const last = P.recent(LOOP_LOG.h, { kinds: ["activation"], limit: 1 })[0] ?? null;
    const from = last?.body?.shares ? { shares: last.body.shares, switches: last.body.switches ?? 0, seen: last.body.seen ?? 0, at: Date.parse(last.at), id: last.id } : null;
    const sentences = w?.sentences?.length ? w.sentences.map((x) => x.text) : [str];
    const r = LOOP.languageLoop(sentences, { assumed: w?.language?.stem ?? "eng", from });
    Object.defineProperty(w, "languageLoop", { value: r, enumerable: false, configurable: true });
    const read = new Set(w?.language?.composed?.roots ?? [r.assumed]);
    if (r.away) r.away = r.away.filter((a) => !read.has(a.heard));
    const gap = r.gap ?? (r.away.length ? { gap: "language_not_as_read", detail: `read as ${r.assumed}; heard otherwise: ${r.away.slice(0, 12).map((a) => `sentence ${a.order} ${a.heard}`).join(", ")}${r.away.length > 12 ? ` and ${r.away.length - 12} more` : ""}` } : null);
    if (gap) (w.gaps ??= []).push(gap);
    return r;
  } catch (e) { (w.gaps ??= []).push({ gap: "language_loop_failed", detail: String(e?.message ?? e).slice(0, 160) }); return null; }
}
function leaveExpectation(r, addr, { door, pharosDir, chatterDir }) {
  if (!r || r.gap || !r.words) return;
  GATE.record(ROOT, { door, addr, cell: "NUL·Pattern", kind: "language.loop", writer: "khora", pharosDir, chatterDir,
    body: { assumed: r.assumed, words: r.words, expected: r.expected, surpriseBits: r.surpriseBits, movedBits: r.movedBits, startles: r.startles, away: r.away.slice(0, 50), awayCount: r.away.length, typed: r.typed } });
  GATE.record(ROOT, { door, addr: "activation:codec", cell: "SIG·Figure", kind: "activation", writer: "khora", pharosDir, chatterDir,
    body: { shares: r.state.shares, switches: r.state.switches, seen: r.state.seen, words: r.words, at_ms: Date.now() } });
}

// WRITES-TO-PHAROS + FULL-CAPACITY at the moment of acting: write ONE entry for this read into pharos (what was read by content hash, never the text; the capacities; the competency tier) and refuse when a capacity was left out.
// A throw here means the caller does not get the read. Under `node --test` the log and chatter go to the temp directory unless PHAROS / PHAROS_CHATTER say otherwise, so tests never write to the real ~/.pharos.
// THE FOLD IS WRITTEN WITH EVERY READ (2026-11-28). A read that passes this gate also leaves, in the same log, the encoding of its text (the codec's rows, packed) and what is folded from it (the-fold/fold-door.mjs registers the
// writer here; the gate imports nothing of it). So whichever door a text entered by, the pharos holds the best reading khora has of it, by kind, for whoever comes next. KHORA_NO_FOLD=1 turns it off (the control).
let FOLD_WRITER = null;
export const setFoldWriter = (fn) => { FOLD_WRITER = typeof fn === "function" ? fn : null; };
// which homes this read was made from, as the log keeps them (where, how chosen, whether held), so "it read worse" is findable in the entry that did it
const compactHomes = () => { try { const h = homesReport(); return h.kind === "fs" ? { priors: { dir: h.priors.dir, chose: h.priors.chose, held: h.priors.held }, tables: { held: h.tables.held, from: h.tables.dirs.find((d) => d.held)?.dir ?? null } } : null; } catch { return null; } };
export function recordRead(w, text, { door, allowDegraded = false } = {}) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1") return w;
  assertPharos();
  const { pharosDir, chatterDir } = dirs();
  const str = String(text ?? ""); const c = w?.competency;
  const sha = `sha256:${N.crypto.createHash("sha256").update(str).digest("hex")}`;
  const heard = hearRead(w, str, pharosDir);   // before the read's own entry, so that entry names its language gap
  if (P && !JANUS_LINKS) { const g = noLinkWriter(); if (!(w.gaps ??= []).some((x) => x?.gap === g.gap)) w.gaps.push(g); noteLinkGap(g); }   // likewise
  GATE.record(ROOT, {
    door, addr: sha, degraded: allowDegraded, pharosDir, chatterDir, writer: "khora",
    capacities: capacitiesOf(w),
    body: { chars: str.length, language: c?.stem ?? w?.language?.stem ?? null, tier: c?.tier ?? null, skipped: w?.skipped ?? null, homes: compactHomes(), gaps: [...new Set((w?.gaps ?? []).map((g) => g?.gap ?? g))].slice(0, 20), pronounsBound: Array.isArray(w?.pronounsPresence) ? w.pronounsPresence.length : null, ...(Array.isArray(w?.givers) ? { givers: giversSummary(w) } : {}) },
  });
  leaveExpectation(heard, sha, { door, pharosDir, chatterDir });
  weaveFullRead(w, str, { door, pharosDir });
  if (FOLD_WRITER && process.env.KHORA_NO_FOLD !== "1") { try { FOLD_WRITER(w, str, { P, pharosDir, door }); } catch (e) { try { Object.defineProperty(w, "fold", { value: { gap: "fold_failed", why: String(e?.message ?? e).slice(0, 200) }, enumerable: false, configurable: true }); } catch { /* a frozen entry keeps what it has */ } } }
  return w;
}

// THE FULL READ, WOVEN AS ENTRIES (the parse, not the summary). The fold and the surfaces read THIS off the pharos;
// they do not call the reader. Khora writes its own entries: beings (INS·Figure), the gender prior (DEF·Figure), and the speaker/addressee beings — each addressed,
// each the read's own claim, none special to the fold. The Structure link entries — kāraka edges (SYN·Pattern), pronoun bindings (CON·Figure), identity edges
// (SYN·Pattern) — are janus's writer (the owner rule): khora computes them transiently for its own read and hands the values to janus's link-gate.
const WOVEN_GLOBAL = new Set();
export function weaveFullRead(w, text, { door, pharosDir } = {}) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1" || !P) return;
  const h = P.open("khora", { dir: pharosDir, writer: "khora" });
  // ONE bulk write per read (pharos weaveMany), as weaveReferents already does: weave() builds the whole log's view for every entry, so writing a read
  // entry by entry grew with the log (measured: 2 documents in 10 minutes on a growing shard). The entries are the same; their `seen` is empty (unchained).
  const batch = [];
  const doc = N.crypto.createHash("sha256").update(String(text ?? "")).digest("hex").slice(0, 16);   // the read's text, as weaveReferents addresses it
  const KINDS = [["being", "INS·Figure"], ["gender", "DEF·Figure"], ["proform", "DEF·Figure"], ["part_of", "SYN·Pattern"], ["reading", "INS·Figure"]];
  const missing = typeof P.missingKinds === "function" ? new Set(P.missingKinds(h, KINDS.map(([k]) => k))) : null;   // the schema by a raw scan, not the whole view per kind
  for (const [kind, cell] of KINDS) {
    if (missing ? missing.has(kind) : !P.entries(h).some((e) => e.kind === "kind" && e.addr === `kind:${kind}`)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell } });
  }
  // rival readings of a sentence (composed-codec.mjs): ONE OF THESE, never two witnesses. `of` names the sentence they are rivals for; `guess` is this read's, and decides nothing.
  for (const rec of w.eot ?? []) for (const x of rec.readings ?? []) batch.push({ cell: "INS·Figure", kind: "reading", addr: `reading:${doc}:${rec.order}:${x.codec}`, body: { of: `${doc}:${rec.order}`, codec: x.codec, weight: x.weight, own: x.own, ownWords: x.ownWords, guess: x.guess, text: rec.surface?.text ?? "", arcs: x.arcs } });
  // beings: each cast referent is one node of the fold
  for (const c of w.cast ?? []) batch.push({ cell: "INS·Figure", kind: "being", addr: String(c.ref), body: { surface: c.surface, surfaces: c.allSurfaces ?? [], spans: c.mentionSpans ?? [] } });
  // the speaker/addressee referents (I/you) — beings too, one per document
  const spk = new Map();
  for (const sb of w.speakerBindings ?? []) if (sb && typeof sb === "object" && sb.cl) spk.set(String(sb.cl), sb.kind ?? "speaker");
  for (const [cl, kind] of spk) batch.push({ cell: "INS·Figure", kind: "being", addr: cl, body: { surface: kind === "addressee" ? "you" : "I", surfaces: [kind === "addressee" ? "you" : "I"], spans: [], kind } });
  // the gender prior: each being's attested class from the ingested-material chain (the corpus/Wikidata)
  try {
    const giver = genderPriorChainFor(w?.competency?.stem ?? w?.language?.stem ?? "en");
    if (giver) { const prior = giver({ text: String(text ?? ""), cast: w.cast ?? [] }); for (const [ref, cls] of prior ?? []) batch.push({ cell: "DEF·Figure", kind: "gender", addr: String(ref), body: { gender: cls } }); }
  } catch { /* a giver that throws on this cast is a gap, never a crash */ }
  // the pro-form the TEXT'S OWN GRAMMAR binds to each being (its reflexives and possessives, entry.proforms): above the
  // givers in the chain (the text's own evidence, recurring), contested when the sign test does not decide, absent without evidence
  for (const c of w.cast ?? []) {
    const classes = {}; let reflexive = 0, possessive = 0;
    const keys = new Set(); for (const s of [c.surface, ...(c.allSurfaces ?? [])]) for (const k of String(s ?? "").normalize("NFC").toLowerCase().split(" ")) if (k) keys.add(k);
    for (const k of keys) { const e = w.proforms?.[k]; if (!e) continue; reflexive += e.reflexive; possessive += e.possessive; for (const [cl, n] of Object.entries(e.classes)) classes[cl] = (classes[cl] ?? 0) + n; }
    const d = proformOf({ classes }); if (d) batch.push({ cell: "DEF·Figure", kind: "proform", addr: String(c.ref), body: { proform: d.cls, contested: d.contested, p: d.p, evidence: classes, reflexive, possessive, source: "grammar" } });
  }
  // the containment relations (a referent inside another) — the holarchy's part_of edges, from the
  // kāraka roles (subject kartṛ inside the locus adhikaraṇa, both proper nouns), not surface labels
  try {
    for (const { child, parent } of containmentFromKarakas(w)) batch.push({ cell: "SYN·Pattern", kind: "part_of", addr: `part_of:${child}:${parent}`, body: { child, parent } });
  } catch { /* containmentFromKarakas throwing on this read is a gap, never a crash */ }
  // kāraka edges: the read's own relations, deduped (head|role|arg). The ARG is a REFERENT, not a
  // string: a token inside a cast mention span is that referent, so "Mina?" and "the book" resolve to
  // their beings — the edge is between referents, the "everything is a referent" rule made literal.
  const refAt = new Map();
  for (const c of w.cast ?? []) for (const [a, b] of c.mentionSpans ?? []) for (let i = a; i < b; i++) if (!refAt.has(i)) refAt.set(i, c.ref);
  // kāraka edges FROM THE CLAIM RECORDS (EOT): the roles the labeller already wrote on each arc (karaka-total.mjs, one place that decides roles),
  // whichever parser read the text. (Until 2026-12-04 they were rebuilt here from the reader's own parse, with rules of their own on "to"/"from"
  // and re-attachment: a second role decision after the labeller, and nothing at all when the caller handed in its own rows.)
  const edges = new Map();
  for (const rec of w.eot ?? []) {
    const m = rec.meaning; if (!m?.arcs) continue;
    const node = new Map(m.nodes.map((n) => [n.key, n])), idOf = new Map(Object.entries(rec.surface?.keyOfId ?? {}).map(([id, k]) => [k, +id]));
    // each token's character start in the text, so an argument resolves to its referent (the cast's mention spans), not to a word
    const startOf = new Map(); { let at = 0; const text = String(rec.surface?.text ?? ""); for (const line of rec.surface?.lines ?? []) { const c = String(line).split("\t"); const i = text.indexOf(c[1], at); if (i >= 0) { startOf.set(+c[0], (rec.offset ?? 0) + i); at = i + c[1].length; } } }
    for (const arc of m.arcs) {
      if (!arc.from || !arc.karaka) continue;
      const head = node.get(arc.from)?.lemma, argNode = node.get(arc.to); if (!head || !argNode) continue;
      const argRef = refAt.get(startOf.get(idOf.get(arc.to))) ?? argNode.lemma, k = `${head}|${arc.karaka}|${argRef}`;
      if (!edges.has(k)) edges.set(k, { head, role: arc.karaka, arg: argRef, via: arc.karakaVia ?? null });
    }
  }
  if (!edges.size && (w.eot ?? []).length) (w.gaps ??= []).push({ gap: "no_karaka_in_records", detail: "the claim records carry no kāraka on any arc, so no kāraka edges were written" });
  // pronoun bindings: janus's (Structure, CON·Figure) — handed to janus's link-gate below, not woven by khora.
  const bindings = [...(w.pronounsPresence ?? []), ...(w.pronounsGuess ?? [])];
  // Structure link entries (karaka, binding) are janus's writer: khora computed them transiently above for its own read and hands the
  // values to janus's link-gate, which declares + weaves them as janus (same cell/kind/addr/body khora wove, only the writer changes).
  if (JANUS_LINKS) {
    const failed = (what, e) => { const g = linkWeaveFailed(what, e); (w.gaps ??= []).push(g); noteLinkGap(g); };
    try { JANUS_LINKS.weaveKarakaEdges({ P, pharosDir, log: "khora", doc, edges: [...edges.values()] }); } catch (e) { failed("weaveKarakaEdges", e); }
    try { JANUS_LINKS.weaveBindings({ P, pharosDir, log: "khora", doc, bindings }); } catch (e) { failed("weaveBindings", e); }
  }
  // weave() wrote an identical entry once (a re-weave of the same content is a no-op); the bulk path keeps that: an entry repeated within this read
  // (a confident binding is also in the guesses; a gender the chain gives twice) is written once. Measured on 8 documents: the same 6,120 distinct entries.
  // Across reads, weave() also wrote an address-global entry once (a gender, a proform, a part_of or a kāraka edge is keyed by its ref or edge, not by
  // the document); WOVEN_GLOBAL remembers those this process wrote, by hash, bounded by the vocabulary, not the corpus. A binding is scoped by the text's
  // hash and a being carries its spans, so neither repeats across documents.
  const once = new Map(); for (const x of batch) { const k = typeof P.canonical === "function" ? P.canonical([x.cell, x.kind, x.addr, x.body]) : JSON.stringify([x.cell, x.kind, x.addr, x.body]); if (!once.has(k)) once.set(k, x); }
  const unique = [];
  for (const [k, x] of once) {
    const global = x.kind !== "binding" && !(x.kind === "being" && (x.body?.spans ?? []).length);
    if (global) { const g = `${pharosDir ?? ""}|${N.crypto.createHash("sha256").update(k).digest("hex").slice(0, 24)}`; if (WOVEN_GLOBAL.has(g)) continue; WOVEN_GLOBAL.add(g); }
    unique.push(x);
  }
  if (unique.length) { if (typeof P.weaveMany === "function") P.weaveMany(h, unique); else for (const x of unique) P.weave(h, x); }
}

// THE READER'S RE-GROUNDING NOTES (Panini reading/layered-reader.mjs, loops 2 and 5): each outcome (how long a sentence was, and whether ours read it
// wrong there) and each correction (a sentence and the neural parse that beat ours) is woven as its own kind, so a later reader re-derives the escalation
// line from the outcomes and the trainer reads the corrections. The reader itself stays pure (no pharos); these are the write side only, and a miss never
// fails the read (the reader still returns its rows; the deposit is additive, as every note in the log is).
export function weaveReaderOutcome({ words, oursWrong, parser = null }) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1" || !P) return false;
  const { pharosDir } = dirs(); const h = P.open("khora", { dir: pharosDir, writer: "khora" });
  const kind = "parse_outcome", cell = "EVA·Figure";
  if (!P.entries(h).some((e) => e.kind === "kind" && e.addr === `kind:${kind}`)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell } });
  P.weave(h, { cell, kind, addr: `parse_outcome:${Date.now().toString(36)}:${Math.floor(Math.random() * 46656).toString(36)}`, body: { words, oursWrong: !!oursWrong, parser } });
  return true;
}
export function weaveReaderCorrection({ text, rows, parser = null }) {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1" || !P) return false;
  const { pharosDir } = dirs(); const h = P.open("khora", { dir: pharosDir, writer: "khora" });
  const kind = "parse_correction", cell = "INS·Figure";
  if (!P.entries(h).some((e) => e.kind === "kind" && e.addr === `kind:${kind}`)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell } });
  P.weave(h, { cell, kind, addr: `parse_correction:${N.crypto.createHash("sha256").update(String(text ?? "")).digest("hex").slice(0, 16)}`, body: { text: String(text ?? ""), rows, parser } });
  return true;
}
/** the outcomes logged so far, in log order, for re-deriving the line (loop 5). No gate or no pharos: empty, and the declared default line stands. */
export function readerOutcomes() {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1" || !P) return [];
  const { pharosDir } = dirs(); const h = P.open("khora", { dir: pharosDir, writer: "khora" });
  return (P.recent?.(h, { kinds: ["parse_outcome"], limit: 10000 }) ?? []).map((e) => e?.body ?? {}).filter((b) => Number.isInteger(b.words));
}
/** the corrections logged so far (loop 2), one a sentence, for the trainer: { text, rows, parser }. THEY CARRY THE TEXT THAT WAS READ, which may be private. */
export function readerCorrections() {
  if (!IS_NODE || process.env.KHORA_NO_PHAROS_GATE === "1" || !P) return [];
  const { pharosDir } = dirs(); const h = P.open("khora", { dir: pharosDir, writer: "khora" });
  const once = new Map();
  for (const e of P.recent?.(h, { kinds: ["parse_correction"], limit: 10000 }) ?? []) { const b = e?.body; if (b?.text && b.rows?.length && !once.has(b.text)) once.set(b.text, b); }
  return [...once.values()];
}
