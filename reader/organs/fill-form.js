// fill-form.js — A FORM FILLED FROM WHAT A READ SAYS, REFERENT BY REFERENT (opt-in: readFull(text, { fill: { form } }); off, nothing here runs).
//
// A form is { id, fields: [{ id, question, type, enum? }] }, type one of string, integer, number, boolean, enum; the question is written by the form's author, in the language of the text (a question the
// reader cannot read is a typed gap before any text is read; "What is <description>?" derived from a field's description gave no usable hole in 25 of 31 test fields, so none is derived).
//
// Each field is answered by the reader's own marks, through adapters/text/eot-clauses.js: the question is read as who-did-what-to-what with a hole; a clause of the text that says the same thing, with the same
// participants, fills it. PARTICIPANTS ARE REFERENTS, NOT STRINGS: a participant of a clause is the being of the read's cast its word lies in, or the being the read's own pronoun binding gave a pronoun
// (entry.pronouns, entry.pronounsPresence; the contested guess is not used); a participant of the question is the being its name is a written form of. Two participants are the same when they are the same
// referent, so "Mara Quillfeather" in a question and "Quillfeather" in the text meet in one being (with castNameParts on); only a participant that is no being is compared by the lemmas of its words, and it
// says so (`by: "word"`). A pronoun nothing bound is a typed gap (`unresolved_pronoun`), never a guess. A value that is a being is that REFERENT (`referent`, with its surface); a literal (a year, a number,
// a common noun) is a literal with an address (`at`: character span in the document, `bytes`: its UTF-8 byte span), the address being what finds it, not what it is.
//
// A boolean field is answered by the polarity of the clause that says it (affirmed = true, denied = false); no such clause is NO ANSWER, never false; a clause only reported (held) or contradicted is a gap.
// Every field that is not filled carries one typed reason: unreadable_question, negated_question, no_clause, unresolved_pronoun, ambiguous, several_answers, held, denied, contradiction, number_word,
// not_integer, not_in_enum, crlf_unmapped (the document has CRLF: the parse's offsets are in normalised space, so no cast referent is found by position).
//
// Typed limits: English, one language; the text and number-word fillers ("thirty") are not converted; a common noun is not a being unless the read admitted nominals; links (named giver equivalences between
// predicates) are an input, empty by default. Pure; the parse is the read's own (`entry.parse`).
import { eot } from "../adapters/text/eot-clauses.js";

const enc = new TextEncoder();
const bytesAt = (text, a, b) => [enc.encode(text.slice(0, a)).length, enc.encode(text.slice(0, b)).length];
// regex-ok: a number's own written form (digits, thousands commas, one decimal point), not a pattern over language
const NUMBER = /^[+-]?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/;

/** fillForm({ form, text, parse, cast, pronouns, rowsOfQuestion, links }) -> { form, fields, summary } */
export function fillForm({ form, text, parse, cast = [], pronouns = [], rowsOfQuestion, links = [] }) {
  const crlf = text.includes("\r");
  const bySurface = new Map(); for (const c of cast) for (const x of c.allSurfaces ?? [c.surface]) if (x) bySurface.set(String(x).toLowerCase(), c);
  const castOf = new Map(cast.map((c) => [c.ref, c]));
  const bound = new Map(); for (const b of pronouns) if (b?.ref && Array.isArray(b.at)) bound.set(b.at[0], b.ref);
  const sentenceRows = new Map(); (parse ?? []).forEach((p) => { if (p.rows && !sentenceRows.has(p.text)) sentenceRows.set(p.text, p); });
  // the referent of a participant of the TEXT: the being whose mention its head word lies in, or the being a pronoun was bound to
  const refInText = (p) => (row) => {
    if (crlf || !Number.isFinite(row.start)) return null;
    const s = p.offset + row.start, e = p.offset + row.end;
    if (row.upos === "PRON") return bound.get(s) ?? null;
    let best = null;
    for (const c of cast) for (const [a, b] of c.mentionSpans ?? []) if (s >= a && e <= b && (!best || b - a < best.w)) best = { ref: c.ref, w: b - a };
    return best?.ref ?? null;
  };
  // the referent of a participant of the QUESTION: the being its written name is a form of
  const refInQuestion = (row, names) => (row.upos === "PRON" ? null : bySurface.get(names.map((x) => x.form).join(" ").toLowerCase())?.ref ?? null);
  const asked = new Map();
  const read = (t) => {
    if (t === text) return (parse ?? []).map((p) => ({ sentence: p.text, rows: p.rows ?? [], refOf: refInText(p) }));
    if (sentenceRows.has(t)) { const p = sentenceRows.get(t); return [{ sentence: t, rows: p.rows, refOf: refInText(p) }]; }
    if (!asked.has(t)) asked.set(t, [{ sentence: t, rows: rowsOfQuestion(t), refOf: refInQuestion }]);
    return asked.get(t);
  };
  const E = eot(read);
  const gapped = (f, reason, detail, about) => ({ id: f.id, question: f.question, type: f.type, status: "gap", reason, ...(detail ? { detail } : {}), ...(about ? { about } : {}) });
  const aboutOf = (v) => Object.entries(v.roles).filter(([role]) => role !== (v.slot ?? v.hole)).map(([role, x]) => ({ role, referent: x?.ref ?? null, said: x?.said ?? null, by: x?.ref ? "referent" : "word" }));
  const where = (order, at) => {
    if (!Number.isFinite(order) || !at || crlf) return null;
    const a = parse[order].offset + at[0], b = parse[order].offset + at[1];
    return { order, at: [a, b], bytes: bytesAt(text, a, b) };
  };
  // where the clause is: the sentence's own address (character and byte span), so the text is found at its address and never copied into the log; `clause` (the sentence's words) rides the RESULT for the caller only
  const sentenceAddress = (order) => { if (!Number.isFinite(order) || crlf || !parse?.[order]) return null; const a = parse[order].offset, b = a + parse[order].text.length; return { order, at: [a, b], bytes: bytesAt(text, a, b) }; };
  const evidence = (c, fill, v) => ({ sentence: c.order, sentenceAt: sentenceAddress(c.order), clause: c.text, pred: c.pred, slot: v?.slot ?? null, ...(fill?.filler?.at ? { address: where(c.order, fill.filler.at) } : {}) });

  const fields = (form.fields ?? []).map((f) => {
    if (crlf && f.type !== "boolean") { /* still readable by word; referents are not found by position */ }
    // ---- boolean: the polarity of the clause that says it
    if (f.type === "boolean") {
      const v = E.askedOf(f.question); if (v.gap) return gapped(f, "unreadable_question", v.gap);
      if (v.denied) return gapped(f, "negated_question", "a negated question is not answered by inverting the answer");
      const c = E.check(v, text, links), about = aboutOf(v);
      if (c.yes.length && c.no.length) return gapped(f, "contradiction", "a clause affirms it and another denies it", about);
      if (c.yes.length) return { id: f.id, question: f.question, type: f.type, status: "filled", value: true, about, evidence: evidence(c.yes[0], null, v) };
      if (c.no.length) return { id: f.id, question: f.question, type: f.type, status: "filled", value: false, about, evidence: evidence(c.no[0], null, v) };
      if (c.held.length) return gapped(f, "held", "only a reported clause says it", about);
      return gapped(f, E.why(v, text, links), null, about);
    }
    // ---- the rest: a hole filled by a clause
    const v = E.voidOf(f.question); if (v.gap) return gapped(f, "unreadable_question", v.gap);
    const about = aboutOf(v), found = E.fill(v, text, links);
    if (!found.length) return gapped(f, E.why(v, text, links), null, about);
    const distinct = [...new Map(found.map((x) => [x.filler.ref ?? `w:${x.filler.said.toLowerCase()}`, x])).values()];
    if (distinct.length > 1) return gapped(f, "several_answers", distinct.map((x) => x.filler.said).join(" | "), about);
    const hit = distinct[0], filler = hit.filler, being = filler.ref ? castOf.get(filler.ref) : null;
    const base = { id: f.id, question: f.question, type: f.type, status: "filled", about, referent: filler.ref ?? null, said: filler.said, evidence: evidence({ order: hit.order, text: hit.text, pred: v.pred }, hit, v) };
    const surface = being?.surface ?? filler.said;
    if (f.type === "string") return { ...base, value: surface };
    if (f.type === "enum") { const ok = (f.enum ?? []).find((x) => String(x).toLowerCase() === surface.toLowerCase() || String(x).toLowerCase() === filler.said.toLowerCase()); return ok != null ? { ...base, value: ok } : gapped(f, "not_in_enum", filler.said, about); }
    if (f.type === "integer" || f.type === "number") {
      if (!NUMBER.test(filler.said)) return gapped(f, "number_word", filler.said, about);
      const n = Number(filler.said.replace(/,/g, "")); if (f.type === "integer" && !Number.isInteger(n)) return gapped(f, "not_integer", filler.said, about);
      return { ...base, value: n };
    }
    return gapped(f, "unreadable_question", `unknown field type ${f.type}`, about);
  });
  const reasons = {}; for (const x of fields) if (x.status === "gap") reasons[x.reason] = (reasons[x.reason] ?? 0) + 1;
  return { form: form.id ?? null, fields, summary: { fields: fields.length, filled: fields.filter((x) => x.status === "filled").length, gaps: reasons } };
}
