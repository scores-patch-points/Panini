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
// not_integer, number_ambiguous, not_a_number, denied_scope, not_in_enum, phrase_too_long, duplicate_field_id, question_failed (the parser threw on that one question). A document with CRLF is handled: the parse is in newline-normalised space and every offset is mapped back to the raw text.
//
// Typed limits: English, one language; the text and number-word fillers ("thirty") are not converted; a common noun is not a being unless the read admitted nominals; links (named giver equivalences between
// predicates) are an input, empty by default. Pure; the parse is the read's own (`entry.parse`).
import { eot, DOC } from "../adapters/text/eot-clauses.js";

// regex-ok: a number's own written form (digits, thousands commas, one decimal point, no leading zero, no sign but "-"), not a pattern over language
const NUMBER = /^-?(0|[1-9]\d*|[1-9]\d{0,2}(,\d{3})+)(\.\d+)?$/;
// regex-ok: the same: "1.000" is a thousand in one convention and one in another, so it is never read as either
const POINT_THOUSANDS = /^-?[1-9]\d{0,2}(\.\d{3})+$/;
/** a written number: { n } | { reason }: number_word (letters and no digit: "thirty"), number_ambiguous ("1.000"), not_a_number (anything else: "0012", "+7", "10 000", "1931-1935", "1.5e3") */
export // regex-ok: a number's own written form again: does it have a digit, does it have a letter
const parseNumber = (said) => { if (!/\d/.test(said) && /\p{L}/u.test(said)) return { reason: "number_word" }; if (POINT_THOUSANDS.test(said)) return { reason: "number_ambiguous" }; if (!NUMBER.test(said)) return { reason: "not_a_number" }; return { n: Number(said.split(",").join("")) }; };
/** a phrase longer than this is not written into a frame: its ADDRESS is kept, the words are found at it */
export const SAID_MAX = 80;

/** UTF-8 byte offset of every character offset, once (a surrogate pair is 4 bytes, counted at its high half). */
const byteIndex = (text) => { const a = new Uint32Array(text.length + 1); let b = 0; for (let i = 0; i < text.length; i++) { a[i] = b; const c = text.charCodeAt(i); b += c < 0x80 ? 1 : c < 0x800 ? 2 : c >= 0xd800 && c <= 0xdbff ? 4 : c >= 0xdc00 && c <= 0xdfff ? 0 : 3; } a[text.length] = b; return a; };

/**
 * framesOfRead({ text, parse, cast, pronouns }) -> { chars, crlf, sentences, cast, frames }
 * THE CLAUSE FRAMES OF A READ, computed once, from the read's own parse rows, cast and pronoun bindings, and kept as plain JSON (a pharos entry): every verb clause of every sentence with its predicate, polarity,
 * whether it is only reported (`held`) or comes from a question (`asked`), and its participants as REFERENTS ({ key, ref, said, address, pron, ambiguous, candidates }). No sentence of the document is in it: a
 * participant carries its words only when short (SAID_MAX), and always its address (character and UTF-8 byte span in the document), by which the words are found. `cast` is the beings' ref and written forms
 * (what a question's names are resolved against); `sentences` are the sentences' own addresses. Offsets are raw document offsets; a document with CRLF has none (the parse is in normalised space): referents
 * are then not found by position (typed in `crlf`).
 */
export function framesOfRead({ text, parse: parseIn, cast = [], pronouns = [], usePronouns = false }) {
  const parse = (parseIn ?? []).map((p, order) => ({ ...p, order }));
  const crlf = text.includes("\r"), idx = byteIndex(text);
  // the parse reads each sentence in newline-normalised text ("\r\n" and a lone "\r" are one "\n"); `rawAt(order, rel)` is the RAW document offset of a position in that sentence (exact without any CR)
  const maps = new Map();
  const rawAt = (order, rel) => {
    const p = parse[order]; if (!crlf) return p.offset + rel;
    let m = maps.get(order);
    if (!m) { m = new Uint32Array(p.text.length + 1); let i = p.offset; for (let n = 0; n <= p.text.length; n++) { m[n] = i; if (n === p.text.length) break; if (text[i] === "\r") i += text[i + 1] === "\n" ? 2 : 1; else i++; } maps.set(order, m); }
    return m[Math.max(0, Math.min(rel, m.length - 1))];
  };
  // PRONOUN BINDINGS ARE NOT USED BY DEFAULT: the presence rung binds about 0.69 right on GUM and about 0.5 on fiction (read-process.mjs), so a value that rests on one is wrong about as often as that. With usePronouns the
  // bound pronouns of entry.pronouns / entry.pronounsPresence (not the contested guess) are used, and a field that rests on one says so (restsOn: ["pronoun"]).
  const bound = new Map(); if (usePronouns) for (const b of pronouns) if (b?.ref && Array.isArray(b.at)) bound.set(b.at[0], b.ref);
  const refAt = (order, row) => { const s = rawAt(order, row.start), e = rawAt(order, row.end); let best = null; for (const c of cast) for (const [a, b] of c.mentionSpans ?? []) if (s >= a && e <= b && (!best || b - a < best.w)) best = { ref: c.ref, w: b - a }; return best?.ref ?? null; };
  // the referent of a participant of the TEXT: the being ANY of the words of its name lies in (a first name that opens a sentence is outside the cast's span; the surname after it is inside), if they agree; a pronoun's is its binding
  const refInText = (p) => (row, names) => {
    if (!Number.isFinite(row.start)) return null;
    if (row.upos === "PRON") return bound.get(rawAt(p.order, row.start)) ?? null;
    const refs = new Set(); for (const r of names?.length ? names : [row]) { if (!Number.isFinite(r.start)) continue; const x = refAt(p.order, r); if (x) refs.add(x); }
    return refs.size === 1 ? [...refs][0] : null;
  };
  const E = eot((t) => (t === text ? (parse ?? []).map((p) => ({ sentence: p.text, rows: p.rows ?? [], refOf: refInText(p) })) : []));
  const addr = (order, at) => { if (!at || !parse?.[order]) return null; const a = rawAt(order, at[0]), b = rawAt(order, at[1]); return { order, at: [a, b], bytes: [idx[a], idx[b]] }; };
  const part = (x, order) => (x == null ? null : { key: x.key, ref: x.ref ?? null, ...(x.viaPron ? { viaPron: true } : {}), said: x.said == null || x.said.length > SAID_MAX ? null : x.said, pron: !!x.pron, address: addr(order, x.at),
    ...(x.ambiguous ? { ambiguous: true, candidates: (x.candidates ?? []).map((y) => part(y, order)) } : {}) });
  const frames = E.clauses(text).map((c) => ({ pred: c.pred, denied: !!c.denied, held: c.held ?? null, hole: c.hole ?? null, slot: c.slot ?? null, asked: !!c.asked, order: c.order,
    roles: Object.fromEntries(Object.entries(c.roles).map(([role, x]) => [role, part(x, c.order)])) }));
  const sentences = (parse ?? []).map((p, order) => { const a = p.offset, b = rawAt(order, p.text.length); return { order, at: [a, b], bytes: [idx[a], idx[b]] }; });
  return { chars: text.length, crlf, usePronouns, sentences, cast: cast.map((c) => ({ ref: c.ref, surface: c.surface, allSurfaces: c.allSurfaces ?? [c.surface] })), frames };
}

/**
 * fillForm({ form, rowsOfQuestion, links, frames }) -> { form, fields, summary }; with no `frames`, { text, parse, cast, pronouns } are those of a read and the frames are computed from them.
 * Handing the frames back (read from the log) answers the form with no read and no parse of the document: `rowsOfQuestion` parses the questions and nothing else.
 */
export function fillForm({ form, text, parse, cast = [], pronouns = [], usePronouns = false, frames = null, rowsOfQuestion, links = [] }) {
  const base = frames ?? framesOfRead({ text, parse, cast, pronouns, usePronouns });
  const bySurface = new Map(); for (const c of base.cast) for (const x of c.allSurfaces ?? [c.surface]) if (x) bySurface.set(String(x).toLowerCase(), c);
  const castOf = new Map(base.cast.map((c) => [c.ref, c]));
  // the referent of a participant of the QUESTION: the being its written name is a form of
  const refInQuestion = (row, names) => (row.upos === "PRON" ? null : bySurface.get(names.map((x) => x.form).join(" ").toLowerCase())?.ref ?? null);
  const asked = new Map();
  const read = (t) => { if (!asked.has(t)) asked.set(t, [{ sentence: t, rows: rowsOfQuestion(t), refOf: refInQuestion }]); return asked.get(t); };
  const E = eot(read, { frames: base.frames });
  const gapped = (f, reason, detail, about) => ({ id: f.id, question: f.question, type: f.type, status: "gap", reason, ...(detail ? { detail: String(detail).slice(0, SAID_MAX) } : {}), ...(about ? { about } : {}) });
  // the question's participants. `referent`: the being the question's name is (null when the cast has none). `via`: how it MET the text's participant: "referent" (both sides had a referent and they are the same),
  // "word" (a side had none: the lemmas of the words were compared, a typed fallback) or null (no clause met it)
  const aboutOf = (v, clause = null) => Object.entries(v.roles).filter(([role]) => role !== (v.slot ?? v.hole)).map(([role, x]) => ({ role, referent: x?.ref ?? null, said: x?.said ?? null,
    via: clause ? (x?.ref && clause.roles[role]?.ref ? "referent" : "word") : null }));
  // where the clause is: the sentence's own address (character and byte span): the text is found at its address and never copied; `address` is the filler's own
  const evidence = (c, fill, v) => ({ sentence: c.order, sentenceAt: base.sentences[c.order]?.at ? { order: c.order, at: base.sentences[c.order].at, bytes: base.sentences[c.order].bytes } : null, pred: c.pred, slot: v?.slot ?? null, ...(fill?.filler?.address ? { address: fill.filler.address } : {}) });

  const rests = (clause) => (clause && Object.values(clause.roles).some((x) => x?.viaPron) ? { restsOn: ["pronoun"] } : {});   // the answer rests on a pronoun binding, which is the binder's, not certain
  const fillOne = (f) => {
    // ---- boolean: the polarity of the clause that says it
    if (f.type === "boolean") {
      const v = E.askedOf(f.question); if (v.gap) return gapped(f, "unreadable_question", v.gap);
      if (v.denied) return gapped(f, "negated_question", "a negated question is not answered by inverting the answer");
      const c = E.check(v, DOC, links), about = aboutOf(v, c.yes[0] ?? c.no[0] ?? null);
      if (c.yes.length && c.no.length) return gapped(f, "contradiction", "a clause affirms it and another denies it", about);
      if (c.yes.length) return { id: f.id, question: f.question, type: f.type, status: "filled", value: true, about, ...rests(c.yes[0]), evidence: evidence(c.yes[0], null, v) };
      if (c.no.length) return { id: f.id, question: f.question, type: f.type, status: "filled", value: false, about, ...rests(c.no[0]), evidence: evidence(c.no[0], null, v) };
      if (c.scoped.length) return gapped(f, "denied_scope", "the clause is denied but also says where or when, so what is denied may be that, not the event itself", about);
      if (c.held.length) return gapped(f, "held", "only a reported clause says it or it is an adverbial clause", about);
      return gapped(f, E.why(v, DOC, links), null, about);
    }
    // ---- the rest: a hole filled by a clause
    const v = E.voidOf(f.question); if (v.gap) return gapped(f, "unreadable_question", v.gap);
    const found = E.fill(v, DOC, links), about = aboutOf(v, found[0]?.clause ?? null);
    if (!found.length) return gapped(f, E.why(v, DOC, links), null, about);
    const distinct = [...new Map(found.map((x) => [x.filler.ref ?? (x.filler.said != null ? `w:${x.filler.said.toLowerCase()}` : `a:${JSON.stringify(x.filler.address?.at)}`), x])).values()];
    if (distinct.length > 1) return gapped(f, "several_answers", distinct.map((x) => x.filler.said ?? "(long phrase, see address)").join(" | "), about);
    const hit = distinct[0], filler = hit.filler, being = filler.ref ? castOf.get(filler.ref) : null;
    const surface = being?.surface ?? filler.said;
    if (surface == null) return gapped(f, "phrase_too_long", `the answer is a phrase over ${SAID_MAX} characters; it is at its address`, about);
    const base2 = { id: f.id, question: f.question, type: f.type, status: "filled", about, ...rests(hit.clause), referent: filler.ref ?? null, said: filler.said, evidence: evidence({ order: hit.order, pred: v.pred }, hit, v) };
    if (f.type === "string") return { ...base2, value: filler.said ?? surface };
    const said = filler.said ?? surface;
    if (f.type === "enum") { const ok = (f.enum ?? []).find((x) => String(x).toLowerCase() === surface.toLowerCase() || String(x).toLowerCase() === said.toLowerCase()); return ok != null ? { ...base2, value: ok } : gapped(f, "not_in_enum", said, about); }
    if (f.type === "integer" || f.type === "number") {
      const num = parseNumber(said); if (num.reason) return gapped(f, num.reason, said, about);
      if (f.type === "integer" && !Number.isInteger(num.n)) return gapped(f, "not_integer", said, about);
      return { ...base2, value: num.n };
    }
    return gapped(f, "unreadable_question", `unknown field type ${f.type}`, about);
  };
  // ONE BAD FIELD IS THAT FIELD'S GAP, never the whole form's: a field with no id gets one, a repeated id is a gap, a field with no question is a gap, and a question the parser throws on is a gap
  const seen = new Set();
  const fields = (form.fields ?? []).map((f0, i) => {
    const f = { ...f0, id: f0?.id ?? `field${i}` };
    if (seen.has(f.id)) return gapped({ ...f, id: `${f.id}#${i}` }, "duplicate_field_id", `the id ${f.id} is used by an earlier field`);
    seen.add(f.id);
    if (typeof f.question !== "string" || !f.question.trim()) return gapped(f, "unreadable_question", "the field has no question");
    try { return fillOne(f); } catch (e) { return gapped(f, "question_failed", String(e?.message ?? e)); }
  });
  const reasons = {}; for (const x of fields) if (x.status === "gap") reasons[x.reason] = (reasons[x.reason] ?? 0) + 1;
  // a form with no id is named by its questions, so two forms never share an address by being unnamed
  const fnv = (str) => { let h = 0x811c9dc5; for (const ch of str) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); };
  const id = form.id ?? `form-${fnv(JSON.stringify((form.fields ?? []).map((x) => x?.question ?? null)))}`;
  return { form: id, author: form.author ?? null, fields, summary: { fields: fields.length, filled: fields.filter((x) => x.status === "filled").length, gaps: reasons } };
}
