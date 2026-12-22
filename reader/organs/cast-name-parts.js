// cast-name-parts.js — A NAME'S PARTS THE PARSE ATTACHES TO IT (opt-in: readWith({ castNameParts: true }); off, nothing here runs and the entry is JSON-identical to base).
//
// The capital tier starts its run scan at a sentence's second token, because a capital that opens a sentence is the sentence's and not evidence of a name
// (surfaces.js::extractSurfaces). So in "Mara Quillfeather was a Scottish botanist." the being is "Quillfeather", mention [5,17), and "Mara" is outside it:
// the given-name prior never sees "Mara", the being has no gender, and "She" binds to nothing (found 2026-12-22 on a three-sentence test text).
// cast-identity.js repairs a name a capital run truncated by capitalisation and by recurrence; it has no step that reads the parse.
//
// The parse does say it: "Mara" is a proper-noun row attached to "Quillfeather" as `compound` (or `flat`). This step reads only those marks. For each mention of a
// being whose head row is a proper noun, a proper-noun row that the parse attaches to that head as compound/flat and that touches the mention (only white space
// between) joins the mention, repeatedly to the left. Nothing is decided by how a word looks: no capital test, no word list. A being whose head is not a proper
// noun, or a part that is not one, is left as it was. Pure; the parse is the read's own (`parsed`, readWith's sentences with their rows).
//
// Typed limit: a part that FOLLOWS the head ("Quillfeather Jr.") or sits across a comma is not joined; the rows' character offsets must be in the same space as the
// mention spans (they are: both are the raw-text offsets readWith uses), and a read whose sentences carry no rows joins nothing.

const NAME_ATTACH = /^(compound|flat)(:|$)/;

/** extendByParse({ cast, parsed, text, bytes }) -> { cast, joined: [{ ref, from, to, said }] } — `bytes[i]` is the UTF-8 byte offset of character i. */
export function extendByParse({ cast, parsed, text, bytes = null }) {
  const joined = [];
  const sentenceOf = (at) => (parsed ?? []).find((s) => s.rows && at >= s.offset && at < s.offset + s.text.length) ?? null;
  const out = (cast ?? []).map((row) => {
    let changed = false;
    const spans = (row.mentionSpans ?? []).map(([a, b]) => {
      const s = sentenceOf(a);
      if (!s) return [a, b];
      const within = s.rows.filter((r) => Number.isFinite(r.start) && Number.isFinite(r.end) && s.offset + r.start >= a && s.offset + r.end <= b);
      const ids = new Set(within.map((r) => r.id));
      const head = within.find((r) => !ids.has(r.head)) ?? within[within.length - 1];
      if (!head || head.upos !== "PROPN") return [a, b];
      let from = a;
      for (;;) {
        const part = s.rows.find((r) => r.head === head.id && r.upos === "PROPN" && NAME_ATTACH.test(String(r.deprel ?? "")) && Number.isFinite(r.end) && s.offset + r.end <= from && /^\s*$/.test(text.slice(s.offset + r.end, from)));
        if (!part || s.offset + part.start >= from) break;
        from = s.offset + part.start; changed = true;
      }
      if (from !== a) joined.push({ ref: row.ref, from: a, to: from, said: text.slice(from, b) });
      return [from, b];
    });
    if (!changed) return row;
    const surfaces = [...new Set([...(row.allSurfaces ?? [row.surface]), ...spans.map(([a, b]) => text.slice(a, b))])];
    const surface = [...surfaces].sort((x, y) => y.length - x.length)[0];
    return { ...row, surface, allSurfaces: surfaces, mentionSpans: spans, mentionsAt: bytes ? spans.map(([a]) => bytes[a]) : row.mentionsAt };
  });
  return { cast: out, joined };
}
