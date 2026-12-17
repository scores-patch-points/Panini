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
const words = (s) => { const out = []; let cur = ""; for (const c of low(s)) { if (c.toLowerCase() !== c.toUpperCase() || (c >= "0" && c <= "9")) cur += c; else { if (cur) out.push(cur); cur = ""; } } if (cur) out.push(cur); return out; };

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
      const span = [], walk = (r) => { span.push(r); for (const c of kids(r.id)) if (!["case", "punct", "acl", "cc", "conj"].includes(base(c.deprel)) || (base(c.deprel) === "punct" && c.form === ",")) walk(c); };
      walk(k);
      span.sort((a, b) => a.id - b.id);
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
    .map(({ v, pages }) => ({ said: v.said, pages, proof: v.proof }));
  return { best: ranked[0] ?? null, rivals: ranked.slice(1) };
}
