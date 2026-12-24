// the-fold/fold-door.mjs: EVERY READ THAT IS WRITTEN INTO THE PHAROS ALSO LEAVES ITS FOLD THERE (2026-11-28).
// The owner: "merge the best version of the pipeline ... so that we're always using all of the things that we've developed ... through the various doors with everything writing to the pharos."
// Both front doors (read-process.mjs readToWeft, reading.js readDocument) end in pharos-gate.mjs recordRead. This module registers one writer with that gate, so whichever door a text enters by, the same log also gets:
//   text-marks      INS·Figure  marks:<sha16(text)>      the codec's rows for the text, packed (reading-pack.mjs), with the blocks its layout declares; not the text
//   text-referents  INS·Figure  referents:<sha16(text)>  who is mentioned where under the canonical fold (pharos-fold.mjs CANONICAL_FOLD), packed, every id scoped to this text
// and the entry the door returns carries `fold` (NOT enumerable: the entry's JSON is what it was): { sha, rows, referents, mentions, body } or a typed gap ({ gap: "no_parser_prior" | "skipped" | "fold_failed" | ... }).
// The canonical read's own cast, bindings and edges are untouched and are still written by the gate as before; this adds the better reading beside them, by kind, and replaces nothing. That is deliberate: making the door's
// ANSWER the fold is a change to the reading, to be measured and recorded as one (eval/reading-baseline), not slipped in here.
// THE WRITES ARE BULK (pharos weaveMany), as the gate's own are, because a chained weave re-reads the whole log; so in the gate's log these two kinds declare latest by "at" (the newest by the entry's own time), not by descent.
// With a pharos that has no blobs or no bulk write, nothing is written and `fold.notWritten` says why. KHORA_NO_FOLD=1 turns the whole of it off.
import { setFoldWriter } from "./pharos-gate.mjs";
import { sha16, grammarForSync, readingRows, cutsOf, REFERENTS_KIND } from "./pharos-reading.mjs";
import { packRows, PACK_SCHEMA } from "./reading-pack.mjs";
import { blocksOfText } from "./fold-episodes.mjs";
import { paniniDocRoles } from "../adapters/text/panini-doc.mjs";
import { foldReferents, packReferents, CANONICAL_FOLD, MARKS_KIND, REFERENTS_PACK } from "./pharos-fold.mjs";

const DECLARED = new Set(), READS = new WeakMap(); // one reading function a grammar: panini-doc.mjs keeps a noun fallback for each it is handed, so a new one for every text was a new dictionary for every text
const readsWith = (g) => { if (!READS.has(g)) READS.set(g, (t) => readingRows(g, t)); return READS.get(g); };
export function foldRead(w, text, { P = null, pharosDir = undefined, door = null } = {}) {
  const set = (value) => { try { Object.defineProperty(w, "fold", { value, enumerable: false, configurable: true }); } catch { /* a frozen entry keeps what it has */ } return value; };
  if (!w || w.skipped || w.error) return set({ gap: "skipped", why: "the read was skipped or refused; nothing to fold" });
  const stem = w.competency?.stem ?? w.language?.stem ?? null; if (!stem) return set({ gap: "no_language", why: "the read settled on no language stem" });
  const g = grammarForSync(stem, CANONICAL_FOLD.codec); if (g.gap) return set({ gap: g.gap, why: g.why });
  // THE PĀṆINI ROLES (2026-11-29, the owner: "wire it in"): English rows leave the door carrying `paniniRoles` (panini-doc.mjs, WordNet + the Wiktionary fallback); another language is a typed gap on `out.paniniRoles`, never English by default. KHORA_NO_PANINI_ROLES=1 turns it off.
  const plain = readingRows(g, text), pd = process.env.KHORA_NO_PANINI_ROLES === "1" ? { rows: plain, gap: { gap: "switched_off" }, summary: null } : paniniDocRoles(plain, { stem, rowsOf: readsWith(g) }), rows = pd.rows, cuts = cutsOf(g, text), sha = sha16(text), blocks = blocksOfText(text);
  const body = foldReferents({ text, rows, cuts, language: stem, kinds: CANONICAL_FOLD.kinds, scope: sha, blocks }).body;
  const out = { sha, rows: rows.length, referents: body.referents.length, mentions: body.referents.reduce((n, r) => n + r.spans.length, 0) + body.guess.length + (body.neuter?.length ?? 0), body, round: CANONICAL_FOLD.round, parser: g.prior, paniniRoles: pd.summary ?? pd.gap };
  if (!P || typeof P.putBlob !== "function" || typeof P.weaveMany !== "function") return set({ ...out, notWritten: "this pharos has no blobs or no bulk write" });
  const h = P.open("khora", { dir: pharosDir, writer: "khora" });
  for (const [kind, why] of [[MARKS_KIND, "the codec's rows for a text, packed with their addresses and without the text"], [REFERENTS_KIND, "who is mentioned where in a text: referents with their mentions, each id scoped to the text"]]) {
    const key = `${h.dir}|${kind}`; if (DECLARED.has(key)) continue;
    if (typeof P.missingKinds !== "function" || P.missingKinds(h, [kind]).length) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell: "INS·Figure", why, schema: { latest: "at" } } });
    DECLARED.add(key); }
  const marks = packRows(rows), refs = packReferents(body), mb = P.putBlob(h, marks), rb = P.putBlob(h, refs), basis = { door, by: "khora.fold", round: CANONICAL_FOLD.round, nominated: g.prior };
  P.weaveMany(h, [
    { cell: "INS·Figure", kind: MARKS_KIND, addr: `marks:${sha}`, body: { source: `sha256-16:${sha}`, language: stem, parser: g.prior, ...(g.lexicon ? { lexicon: g.lexicon } : {}), ...(g.tokenizerSource ? { tokenizer: g.tokenizerSource } : {}), rows: rows.length, cuts, ...(blocks.length ? { blocks } : {}), blob: mb, bytes: marks.length, pack: PACK_SCHEMA }, basis },
    { cell: "INS·Figure", kind: REFERENTS_KIND, addr: `referents:${sha}`, body: { blob: rb, bytes: refs.length, pack: REFERENTS_PACK, referents: out.referents, mentions: out.mentions, held: "not stored: a function of the marks, folded again on ask", scope: sha, ...(body.same?.length ? { same: body.same } : {}), fold: body.fold }, basis },
  ]);
  return set({ ...out, written: { marks: `marks:${sha}`, referents: `referents:${sha}`, bytes: marks.length + refs.length } });
}
setFoldWriter(foldRead);
