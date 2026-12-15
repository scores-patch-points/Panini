// claims.mjs — what a document SAYS, written to the log, with whose it is. A layer beside the reader, like custody.mjs; nothing in the reader changes.
// The reader cuts clauses (subject, predicate, object, polarity, relation, marker) but a claim does not say who said it (HOW-WE-READ.md, the known gap). This writes each clause
// as a `doc.claim` entry that cites the document's speaker (`doc.speaker`) and the document (`doc.referent`), so a claim is never separated from its source, and a changed document
// takes its claims down with it (custody.verify).
//
// WHOSE, and the limits of it, named and not guessed:
//   - the speaker is the DOCUMENT's: its author, its interviewee, its file-name code, or its archive (custody.speakerOf). A claim made inside a document by someone else
//     (a quoted line, an interviewer's turn in a transcript) is still filed under the document's speaker: scope is "document", and turns are not resolved. That is a gap, carried on every claim.
//   - a claim is ASSERTED only when its clause is a main clause with no subordinating marker. A conditional, a reported or an embedded clause is kept and marked not asserted.
//   - nothing here decides that two claims are the same claim. Cross-document identity is the open question (beings are scoped to a document), so no belief is formed here.
//
// pharos is a parameter, as in custody.mjs. The reader's full output (`reading/read.mjs --full`) is a parameter too; there is no default path to either.
import { sha256 } from "./custody.mjs";

export const CLAIM_CELL = "SEG·Figure"; // the cell of a clause, as the log's other clause entries (janus) use it

/** the clauses of a full read, as plain records; `asserted` from the reader's own marks: a main clause with no marker */
export function claimsOf(full) {
  const out = [];
  for (const s of full.sentences ?? []) for (const c of s.clause ?? []) {
    out.push({ sentence: s.order, offset: s.offset, clause: c.id, relation: c.relation, marker: c.marker ?? null, polarity: c.polarity,
      subject: c.subject ?? null, predicate: c.predicate ?? null, object: c.object ?? null, asserted: c.relation === "root" && !c.marker && !!c.subject && !!c.predicate });
  }
  return out;
}

/**
 * write the claims of every document that has a read. fulls: [{ textSha256, sentences }] (the reader's full outputs). Returns counts.
 * A document with no referent and speaker in the log (custody.link first) is skipped and counted, not guessed at.
 */
export function linkClaims(P, h, fulls) {
  if (!P.hasKind(h, "doc.claim")) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:doc.claim", body: { name: "doc.claim", cell: CLAIM_CELL } });
  const es = P.entries(h), ref = new Map(es.filter((e) => e.kind === "doc.referent").map((e) => [e.body.sha256, e])), spk = new Map(es.filter((e) => e.kind === "doc.speaker").map((e) => [e.addr, e]));
  const counts = { documents: 0, claims: 0, asserted: 0, byScope: {}, documentsWithoutCustody: 0, speakerless: 0 };
  const have = new Set(es.filter((e) => e.kind === "doc.claim").map((e) => e.addr)), inputs = [];
  for (const full of fulls) {
    const sha = String(full.textSha256).replace(/^sha256:/, ""); // regex-ok: the prefix of a hash, an id
    const r = ref.get(sha), s = spk.get(`doc:${sha}/speaker`);
    if (!r || !s) { counts.documentsWithoutCustody++; continue; }
    counts.documents++; if (s.body.kind === "gap") counts.speakerless++;
    for (const c of claimsOf(full)) {
      const addr = `doc:${sha}/claim:${c.sentence}.${c.clause}`;
      if (!have.has(addr)) { have.add(addr); inputs.push({ cell: CLAIM_CELL, kind: "doc.claim", addr, of: [s.id, r.id], body: { ...c, speakerKind: s.body.kind, speakerScope: "document" } }); }
      counts.claims++; if (c.asserted) counts.asserted++;
      counts.byScope[s.body.kind] = (counts.byScope[s.body.kind] ?? 0) + 1;
    }
  }
  // one write for the lot where the log library can: pharos's weave reads every entry on each call, so a claim at a time is quadratic. What is cited was read from this log above
  if (typeof P.weaveMany === "function") P.weaveMany(h, inputs); else for (const input of inputs) P.weave(h, input);
  return counts;
}

export { sha256 };
