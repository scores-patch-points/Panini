// adapters/text/slot-of.js — WHAT STANDS IN THE KĀRAKA A QUESTION LEFT EMPTY.  (2026-12-17)
//
// "When did Fleming die?" leaves the kāla of dying empty; "where" leaves the adhikaraṇa. Which kāraka a question word asks for is karaka-total.mjs's to say (from ud-whslots), and which kāraka a phrase
// fills is karakaRows'. This only reads: given labelled rows of a sentence, the phrases standing in that kāraka of the same predicate with the same subject; and, over many sentences, which of them agree.
// No date detector and no place list: when, where, and any other slot with a kāraka are the same code.
//
//   occupants(rows, { pred, subject, karaka }) → [phrase]     rows: UD rows each carrying .karaka (from karakaRows)
//   agree([{ said, page, ...}]) → { best: { said, pages, proof } | null, rivals: [{ said, pages, proof }] }
// TYPED GAPS: a pronoun subject is not counted (nothing here resolves it); agreement is by the phrase's words, so "1955" agrees with "11 March 1955" and "London" does not agree with "Paddington".
const base = (d) => String(d ?? "").split(":")[0];
const low = (s) => String(s ?? "").toLowerCase();
const digit = (c) => c >= "0" && c <= "9";
// runs of letters and runs of digits, apart: "19th" is 19 and th, so a number is the same number with or without a suffix
const words = (s) => { const out = []; let cur = ""; for (const c of low(s)) { const d = digit(c); if (d || c.toLowerCase() !== c.toUpperCase()) { if (cur && digit(cur[0]) !== d) { out.push(cur); cur = ""; } cur += c; } else { if (cur) out.push(cur); cur = ""; } } if (cur) out.push(cur); return out; };
const BRACKETS = new Set([..."()[]{}（）［］【】"]);

export function occupants(rows, { pred, subject, karaka }) {
  const last = words(subject).at(-1);
  if (!last || !karaka) return [];
  const kids = (id) => rows.filter((r) => r.head === id);
  const names = (r) => words(r.form).includes(last) || kids(r.id).some((k) => base(k.deprel) === "flat" && words(k.form).includes(last));
  const out = [];
  for (const p of rows) {
    if (low(p.lemma) !== low(pred)) continue;
    const ks = kids(p.id);
    if (ks.some((k) => String(k.feats ?? "").split("|").includes("Polarity=Neg"))) continue;
    const subj = ks.find((k) => ["nsubj", "csubj"].includes(base(k.deprel)));
    // a sentence-initial name is sometimes read as a verb with the real verb hung under it
    const above = rows.find((r) => r.id === p.head);
    if (subj ? subj.upos === "PRON" || !names(subj) : !(above && p.deprel === "xcomp" && above.id < p.id && words(above.form).includes(last))) continue;
    for (const k of ks) {
      if (k.karaka !== karaka) continue;
      // a pronoun or a pronominal adverb (where, which, there) points at whatever fills the slot; it is not the filler
      if (k.upos === "PRON" || String(k.feats ?? "").split("|").some((kv) => kv.startsWith("PronType="))) continue;
      // the preposition that hangs the phrase on the verb is not part of it; a preposition inside it is
      let span = []; const walk = (r) => { span.push(r); for (const c of kids(r.id)) if (!(["punct", "acl", "cc", "conj"].includes(base(c.deprel)) || (r === k && base(c.deprel) === "case")) || (base(c.deprel) === "punct" && c.form === ",")) walk(c); };
      walk(k);
      span.sort((a, b) => a.id - b.id);
      // a phrase does not run through a bracket. where a parse says it does, the phrase is the run of it nearest its verb
      const cuts = rows.filter((r) => BRACKETS.has(r.form)).map((r) => r.id);
      const runs = []; for (const r of span) { const last = runs.at(-1); if (last && !cuts.some((b) => b > last.at(-1).id && b < r.id)) last.push(r); else runs.push([r]); }
      const far = (run) => Math.min(...run.map((r) => Math.abs(r.id - p.id)));
      span = runs.sort((a, b) => far(a) - far(b))[0] ?? [];
      while (span.length && base(span[0].deprel) === "case") span.shift();
      while (span.length && base(span.at(-1).deprel) === "punct") span.pop();
      while (span.length && base(span[0].deprel) === "punct") span.shift();
      if (span.length) out.push(span.map((r) => r.form).join(" "));
    }
  }
  return out;
}

export function agree(found) {
  const vals = new Map();
  for (const f of found) {
    const set = new Set(words(f.said)); if (!set.size) continue;
    const key = [...set].sort().join(" ");
    const v = vals.get(key) ?? { said: f.said, set, at: new Set(), proof: f };
    v.at.add(f.page); vals.set(key, v);
  }
  const all = [...vals.values()], inside = (a, b) => [...a.set].every((w) => b.set.has(w));
  const maximal = all.filter((v) => !all.some((o) => o !== v && o.set.size > v.set.size && inside(v, o)));
  const ranked = maximal.map((v) => ({ v, pages: new Set(all.filter((o) => inside(o, v)).flatMap((o) => [...o.at])).size }))
    .sort((a, b) => b.pages - a.pages || b.v.at.size - a.v.at.size)
    .map(({ v, pages }) => {
      // of the ways this value was written, say the shortest that still has all its numbers
      const nums = [...v.set].filter((w) => digit(w[0]));
      const plain = nums.length ? all.filter((o) => inside(o, v) && nums.every((n) => o.set.has(n))).sort((a, b) => a.set.size - b.set.size || b.at.size - a.at.size)[0] : v;
      return { said: plain.said, pages, proof: plain.proof };
    });
  return { best: ranked[0] ?? null, rivals: ranked.slice(1) };
}
