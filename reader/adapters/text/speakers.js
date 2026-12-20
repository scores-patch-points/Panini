// speakers.js — speaker and addressee REFERENTS for I/you from quote structure (identity/novels/PREREG-ROUND30.md; THE REFERENT RULE in CLAUDE.md).
// A first-person pronoun inside a quotation is the speaker of that quotation; a second-person pronoun is its addressee. The speaker is a referent the read already admitted (a cast being named beside the quotation) or, when none is named, an anonymous referent of that quotation, so that
// every I and my inside one quotation is one referent and a later you in the reply is that same referent. Outside quotations a recurring first person is the narrator, one referent per text. Nothing here reads a name from a list; the structure is quotes, sentence-final punctuation and the cast's own spans.
// Typed gaps, never guesses: an unbalanced quotation, a quotation whose speaker is not named, a you with no previous quotation. An unnamed speaker stays anonymous.
const FIRST = /\b(?:I|me|my|mine|myself)\b|\bI(?=['’](?:m|ll|ve|d)\b)/g; const SECOND = /\b(?:you|your|yours|yourself|yourselves|thou|thee|thy)\b/gi;
export function quotesOf(text) {
  const out = []; let open = -1; for (let i = 0; i < text.length; i++) { const c = text[i];
    // a quotation carried into a new paragraph opens again there, and is not closed at the end of the one before: an unclosed mark ends with its paragraph
    if (open >= 0 && c === "\n") { let j = i + 1; while (text[j] === " " || text[j] === "\t" || text[j] === "\r") j += 1; if (text[j] === "\n") { open = -1; continue; } }
    if (c === '"' || c === "“" || c === "”") { const opens = c === "“" || (c === '"' && open < 0); if (opens && open < 0) open = i; else if (open >= 0) { out.push({ open, close: i, inner: [open + 1, i] }); open = -1; } } }
  return out;
}
const SENT_END = /[.!?]/;
// continue: a later quotation in the same paragraph with no tag is the same speaker; turns: a paragraph with no tag goes back to the other of the last two speakers.
// Both are OFF unless asked (the canonical read is unchanged), both are guesses that say so in `via` (after eoreader3 engine.js ff10779; alternation is the literature's convention).
export function speakerReferents(text, entry, { carry = false, turns = false, addressed = null } = {}) {
  const mentions = (entry?.cast ?? []).flatMap((c) => (c.mentionSpans ?? []).map(([a, b]) => ({ a, b, ref: c.ref }))).sort((x, y) => x.a - y.a); const qs = quotesOf(text); const out = []; const gaps = [];
  // the speaker of a quotation: the cast mention in the tag after the closing quote (up to the next quote or sentence end), else the one in the tag before the opening quote (back to the previous quote or sentence end)
  const blank = (a, b) => /\n\s*\n/.test(text.slice(a, b)); // regex-ok: a blank line
  // the speaker is the subject of the saying verb in the tag ("she asked", "said Beth"), named by the cast or by the reader's own pronoun binding; a subject that cannot be named leaves the quotation unnamed
  // (undefined: no such subject, the old rule applies). Needs the parser handed in (addressed), as who-was-addressed does. (VERBSUBJECT-PREREG.md)
  const bound = [...(entry?.pronounsPresence ?? []), ...(entry?.pronounsGuess ?? [])];
  const subjectTag = (q, end) => {
    if (!addressed) return undefined;
    const from = q.close + 1, t = text.slice(from, end + 1), rows = addressed(t); if (!rows?.length) return undefined;
    const pos = new Map(); let at = 0; for (const r of rows) { const k = t.indexOf(r.form, at); if (k >= 0) { pos.set(r.id, from + k); at = k + r.form.length; } }
    const s = rows.slice(0, 6).find((r) => String(r.deprel ?? "").startsWith("nsubj") && rows.find((h) => h.id === r.head)?.upos === "VERB"); if (!s || !pos.has(s.id)) return undefined;
    const p = pos.get(s.id), m = mentions.find((x) => x.a <= p && p < x.b); if (m) return { ref: m.ref, via: "tag after (saying verb's subject)" };
    const b = bound.find((x) => Array.isArray(x.at) && x.at[0] <= p && p < x.at[1] && x.ref); return b ? { ref: b.ref, via: "tag after (pronoun bound to the saying verb's subject)" } : null;
  };
  const speakerOf = (q, i) => { const nextOpen = qs[i + 1]?.open ?? text.length; let end = q.close + 1; while (end < nextOpen && !SENT_END.test(text[end])) end++; const sub = subjectTag(q, end); if (sub !== undefined) return sub; const after = mentions.find((m) => m.a > q.close && m.a < end && !blank(q.close, m.a));   // a cast span can carry the sentence's own period ("said Pierre."), so the test is where the mention STARTS, not where it ends
    if (after) return { ref: after.ref, via: "tag after" }; const prevClose = i > 0 ? qs[i - 1].close : -1; let start = q.open - 1; while (start > prevClose && !SENT_END.test(text[start])) start--; const before = [...mentions].reverse().find((m) => m.b <= q.open && m.a >= start && !blank(m.b, q.open)); return before ? { ref: before.ref, via: "tag before" } : null; };
  const spk = qs.map((q, i) => { const s = speakerOf(q, i); return s ? { ...s, id: s.ref } : { ref: null, via: "anonymous", id: `anon:q${i}` }; });
  // addressed: the parser, handed in (rowsOf). A name it marks as addressed is who the quotation is TO, so not who says it. Two people in a run of
  // quoted paragraphs take turns; what is tagged or addressed votes for who holds which turn. A tie, or only one name, says nothing.
  if (addressed) {
    const refAt = (a) => mentions.find((m) => m.a <= a && a < m.b)?.ref ?? null;
    const toOf = qs.map((q) => { const inner = text.slice(q.inner[0], q.inner[1]); let at = 0; for (const r of addressed(inner)) { const i = inner.indexOf(r.form, at); if (i >= 0) at = i + r.form.length; if (r.deprel === "vocative" && i >= 0) { const ref = refAt(q.inner[0] + i); if (ref) return ref; } } return null; });
    // paragraphs, and runs of consecutive paragraphs that hold a quotation
    const blank = /\n\s*\n/g, starts = [0]; for (const m of text.matchAll(blank)) starts.push(m.index + m[0].length); // regex-ok: a blank line
    const paraOf = (p) => { let k = 0; while (k + 1 < starts.length && starts[k + 1] <= p) k += 1; return k; }, par = qs.map((q) => paraOf(q.open));
    const runs = []; par.forEach((p, i) => { const last = runs.at(-1); if (last && p - par[last.at(-1)] <= 1) last.push(i); else runs.push([i]); });
    for (const run of runs) {
      const count = new Map(); for (const i of run) for (const r of [toOf[i], spk[i].ref]) if (r) count.set(r, (count.get(r) ?? 0) + 1);
      const two = [...count].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([r]) => r); if (two.length < 2) continue;
      let vote = 0; for (const i of run) { const even = (par[i] - par[run[0]]) % 2 === 0;
        const who = spk[i].ref && two.includes(spk[i].ref) ? spk[i].ref : two.includes(toOf[i]) ? two.find((r) => r !== toOf[i]) : null;
        if (who) vote += (who === two[0]) === even ? 1 : -1; }
      if (!vote) continue;
      for (const i of run) if (!spk[i].ref) { const even = (par[i] - par[run[0]]) % 2 === 0, ref = (vote > 0) === even ? two[0] : two[1]; spk[i] = { ref, id: ref, via: "turn from who was addressed" }; }
    }
  }
  if (carry || turns) { const recent = []; const para = (i, j) => !/\n\s*\n/.test(text.slice(qs[i].close + 1, qs[j].open)); // regex-ok: a blank line
    // a quotation after a full stop is a new turn, not the same speaker going on ("A," said X, "B." continues; "A." X nodded. "B." does not)
    const sameSentence = (i, j) => !/[.!?]/.test(text.slice(qs[i].close + 1, qs[j].open)); // regex-ok: sentence-final marks between two quotations // regex-ok: a blank line
    spk.forEach((s, i) => {
      if (!s.ref && carry && i > 0 && spk[i - 1].ref && para(i - 1, i) && sameSentence(i - 1, i)) spk[i] = { ref: spk[i - 1].ref, id: spk[i - 1].ref, via: "continued in the paragraph" };
      else if (!s.ref && turns && recent.length === 2 && i > 0 && !para(i - 1, i)) spk[i] = { ref: recent[1], id: recent[1], via: "turn" };
      const r = spk[i].ref; if (r && r !== recent[0]) { const other = recent.find((x) => x !== r); recent.splice(0, recent.length, r, ...(other ? [other] : [])); }
    });
  }
  qs.forEach((q, i) => {
    const inner = text.slice(q.inner[0], q.inner[1]); if (inner.length > 1200) { gaps.push({ gap: "quotation_unbalanced", at: q.open }); return; }
    for (const m of inner.matchAll(FIRST)) out.push({ a: q.inner[0] + m.index, b: q.inner[0] + m.index + m[0].length, cl: spk[i].id, kind: "speaker", via: spk[i].via });
    const prev = i > 0 ? { q: qs[i - 1], s: spk[i - 1] } : null; const between = prev ? text.slice(prev.q.close + 1, q.open) : null; const adjacent = prev && (between.match(/[.!?]/g) ?? []).length <= 1 && !/\n\s*\n/.test(between);
    for (const m of inner.matchAll(SECOND)) { if (adjacent && prev.s.id !== spk[i].id) out.push({ a: q.inner[0] + m.index, b: q.inner[0] + m.index + m[0].length, cl: prev.s.id, kind: "addressee", via: "previous quotation's speaker" }); else gaps.push({ gap: "addressee_unknown", at: q.inner[0] + m.index }); }
  });
  // the narrator: first person outside any quotation, one referent per text when it recurs
  const inQ = (p) => qs.some((q) => p > q.open && p < q.close); const narr = [...text.matchAll(FIRST)].filter((m) => !inQ(m.index)).map((m) => ({ a: m.index, b: m.index + m[0].length, cl: "narrator", kind: "narrator", via: "first person outside quotations" })); if (narr.length >= 2) out.push(...narr);
  return { mentions: out, gaps, quotations: qs.length, said: qs.map((q, i) => ({ text: text.slice(q.open + 1, q.close), ref: spk[i].ref, via: spk[i].via })) };
}

// THE VERBS OF SAYING, LEARNED FROM THE TEXT, never listed (after eoreader3 engine.js ff10779): the first verb in the words right after a closing quotation mark, met twice.
// { rowsOf } is the reader's parser. TYPED GAP: a verb that only once tags a quotation is not learned.
export function speechVerbs(text, { rowsOf }) {
  const met = new Map(), qs = quotesOf(text);
  for (const q of qs) { const after = text.slice(q.close + 1, q.close + 80).split("\n").join(" ").trim(); if (!after) continue; const v = rowsOf(after).slice(0, 4).find((r) => r.upos === "VERB"); if (v) met.set(String(v.lemma).toLowerCase(), (met.get(String(v.lemma).toLowerCase()) ?? 0) + 1); }
  return new Set([...met].filter(([, n]) => n >= 2).map(([v]) => v));
}
