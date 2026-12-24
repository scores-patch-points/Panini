// adapters/text/asked-parts.js — THE PARTS OF A MESSAGE THAT ASKS: joined questions come apart, and a follow-up takes what it leaves out from the last one. Read off the parser's marks; no pattern is run over words.
//   askedParts(text, { rowsOf, last, titled }) -> { parts: [shape] } | { ask: "person"|"thing"|null, options, part } (what is pointed at is not settled: no one, nothing, or one of `options`) | null (a plain single question)
//   rowsOf(sentence) -> UD rows. last: [{ kind, verb, past, aux, thing, words, head, answer }] from the turn before. titled(phrase): is this whole phrase the name of one thing?
// Nothing is worded here. TYPED GAPS: English; "that painting", "the other one" and other noun phrases that point back are not resolved; "there", "then" likewise; more than four parts are dropped.
import { questionRows } from "../../organs/void-hunt.js";
import { LIFE } from "../../organs/void-hunt.js";
const low = (s) => String(s ?? "").toLowerCase();
const plain = (s) => low(s).normalize("NFKD").replace(/\p{M}/gu, ""); // regex-ok: unicode accent marks on a name's letters, not language
const seg = new Intl.Segmenter("en", { granularity: "sentence" });
export const WH = ["who", "when", "where", "why"]; // TYPED GAP: the four she can answer
const kids = (rows, id, rel) => rows.filter((r) => r.head === id && (!rel || rel.includes(r.deprel)));
function under(rows, id, skip = new Set()) { const u = new Set([id]); for (let more = true; more;) { more = false; for (const r of rows) if (u.has(r.head) && !u.has(r.id) && !skip.has(r.id)) { u.add(r.id); more = true; } } return rows.filter((r) => u.has(r.id)).sort((a, b) => a.id - b.id); }
const np = (rows, r, skip) => { const t = under(rows, r.id, skip).filter((x) => x.upos !== "PUNCT" && x.upos !== "CCONJ" && !(x.head === r.id && x.deprel === "case")); return { thing: t.map((x) => x.form).join(" "), words: t.filter((x) => x.upos !== "DET").map((x) => plain(x.form)), head: plain(r.form) }; };
const pron = (r) => (r && r.upos === "PRON" && !WH.includes(low(r.lemma)) && low(r.lemma) !== "what" ? (String(r.feats).includes("Gender=Neut") ? "thing" : String(r.feats).includes("Number=Plur") ? "they" : String(r.feats).includes("Gender=") ? "person" : null) : null);
const same = (a, b) => a.words.join(" ") === b.words.join(" ");
const uniq = (xs) => xs.filter((x, i) => xs.findIndex((y) => same(x, y)) === i);
const named = (name) => ({ thing: name, words: plain(name).split(" "), head: plain(name).split(" ").at(-1) });

/** what a pointing word points at: things said earlier in this same message first, then the turn before */
function meant(kind, here, last) {
  const asked = here.filter((x) => x.ref !== undefined).at(-1);
  if (kind === "person" && asked) return { one: { ref: asked.ref, thing: "them", words: [], head: "" } };
  const things = uniq(here.length ? here : last);
  const told = here.length ? last.concat(here) : last, answers = uniq(told.filter((x) => x.answer).map((x) => named(x.answer)));
  // "Where was Louis Armstrong born?" then "Where did he die?": nobody was named as an answer, but what was asked when or where it was born or died is a being, and "he" may be it
  const people = answers.length ? answers : uniq(told.filter((x) => x.kind !== "who" && LIFE.includes(x.verb)).map((x) => ({ thing: x.thing, words: x.words, head: x.head })));
  if (kind === "person") return people.length === 1 ? { one: people[0] } : { options: people, ask: people.length ? null : "person" };
  if (kind === "they") return things.length > 1 ? { many: things } : { one: things[0] ?? people[0] };
  if (here.length) return { one: here.at(-1) };
  return things.length === 1 ? { one: things[0] } : { options: things, ask: things.length ? null : "thing" };
}
export async function askedParts(text, { rowsOf, last = [], titled = async () => true } = {}) {
  const sentences = [...seg.segment(text)].map((s) => s.segment.trim()).filter(Boolean);
  const parts = [], here = []; let changed = sentences.length > 1;
  for (const sentence of sentences) {
    const rows = questionRows(sentence, rowsOf), root = rows.find((r) => r.head === 0);
    if (!root) continue;
    const wh = (r) => WH.includes(low(r.lemma));
    const asked = rows.find(wh);
    // "And The Scream?", "What about The Scream?": a thing alone takes the last question
    const about = low(root.lemma) === "what" ? kids(rows, root.id).find((r) => kids(rows, r.id, ["case"]).some((c) => low(c.lemma) === "about")) : null;
    const bare = about ?? (!asked && (root.upos === "PROPN" || root.upos === "NOUN") && (sentence.endsWith("?") || rows[0].upos === "CCONJ") && !rows.some((r) => r.upos === "VERB" || r.upos === "AUX") ? root : null);
    if (bare) {
      if (!last.length) return null;
      const t = np(rows, bare); changed = true;
      for (const q of last.filter((x, i) => last.findIndex((y) => y.kind === x.kind && y.verb === x.verb) === i)) parts.push({ kind: q.kind, verb: q.verb, past: q.past, aux: q.aux, ...t });
      here.push(t); continue;
    }
    if (!asked) return null;
    // "When?", "And why?": only the question word: the last thing and doing
    if (rows.every((r) => r === asked || r.upos === "PUNCT" || r.upos === "CCONJ")) {
      const base = here.length ? [parts.at(-1)] : last;
      if (!base.length) return null;
      for (const q of uniq(base)) parts.push({ kind: low(asked.lemma), verb: q.verb, past: q.past, aux: q.aux ?? "was", thing: q.thing, words: q.words, head: q.head, by: q.answer ?? q.by });
      changed = true; continue;
    }
    const verbs = [root, ...rows.filter((r) => r.head === root.id && ((r.deprel === "conj" && r.upos === "VERB") || r.deprel === "parataxis"))];
    if (verbs.length > 1) changed = true;
    const others = (v) => new Set(verbs.filter((x) => x !== v && x !== root).map((x) => x.id).concat(v === root ? [] : [root.id]));
    let asking = low(asked.lemma);
    for (const v of verbs) {
      const sub = under(rows, v.id, others(v)), mine = sub.find(wh);
      // "was it because he was so tall?": no question word, the verb put before its subject, a reason offered: it belongs to the why before it
      const because = kids(rows, v.id, ["mark"]).find((r) => low(r.lemma) === "because"), lead = kids(rows, v.id, ["cop", "aux", "aux:pass"])[0], subj = kids(rows, v.id, ["nsubj", "nsubj:pass"])[0];
      if (!mine && because && lead && subj && lead.id < subj.id) {
        const offered = sub.filter((x) => x.upos === "ADJ" || x.upos === "NOUN" || x.upos === "VERB").map((x) => low(x.lemma));
        const why_ = parts.filter((p) => p.kind === "why").at(-1);
        if (why_) why_.offered = offered; else { const q = last.filter((x) => x.kind === "why").at(-1); if (!q) return null; parts.push({ ...q, by: q.by, offered }); }
        changed = true; continue;
      }
      // "who was the tallest man": the asked one is described, not doing
      const cop = kids(rows, v.id, ["cop"])[0];
      if (cop && mine && low(mine.lemma) === "who" && mine.head === v.id) {
        const skip = new Set([...others(v), ...kids(rows, v.id, ["nsubj", "cop", "cc", "advmod", "parataxis", "conj"]).map((x) => x.id)]);
        const t = np(rows, v, skip);
        parts.push({ kind: "who", verb: "be", past: low(cop.form), aux: null, ...t }); here.push({ ...t, ref: parts.length - 1 }); changed = true; continue;
      }
      if (v.upos !== "VERB") return null;
      if (mine) asking = low(mine.lemma);
      const role = (x, rels) => kids(rows, x.id, rels).find((r) => !wh(r));
      const find = (x) => (asking === "who" ? role(x, ["obj"]) : role(x, ["nsubj:pass"]) ?? (asking === "when" || asking === "where" ? role(x, ["nsubj"]) : role(x, ["obj"]) ?? role(x, ["nsubj"])));
      const target = find(v) ?? verbs.map(find).find(Boolean); // "wrote and directed Jaws": the thing is said once
      if (!target) return null;
      const doing = { kind: asking, verb: low(v.lemma), past: low(v.form), aux: low((kids(rows, v.id, ["aux", "aux:pass"])[0] ?? kids(rows, root.id, ["aux", "aux:pass"])[0])?.form ?? "") || null };
      // "why did he paint it": the one who did it is also pointed at
      const doer = asking === "why" ? kids(rows, v.id, ["nsubj"]).find((r) => r !== target) : null;
      let by, byRef; if (doer) { const k = pron(doer); if (k) { const m = meant(k === "thing" ? "thing" : "person", here, last), o = m.one ?? m.many?.[0]; if (o?.ref !== undefined) byRef = o.ref; else by = o?.thing; } else by = np(rows, doer).thing; }
      const k = pron(target);
      if (k) {
        changed = true;
        const m = meant(k, here, last);
        if (m.ask !== undefined && !m.one && !m.many) return { ask: m.ask, options: m.options ?? [], part: { ...doing, by } };
        for (const t of m.many ?? [m.one]) parts.push({ ...doing, by, byRef, thing: t.thing, words: t.words, head: t.head, ref: t.ref });
        continue;
      }
      const conj = kids(rows, target.id, ["conj"]);
      let things = [np(rows, target)];
      if (conj.length && !(await titled(under(rows, target.id).filter((x) => x.upos !== "PUNCT").map((x) => x.form).join(" ")))) { things = [np(rows, target, new Set(conj.map((c) => c.id))), ...conj.map((c) => np(rows, c))]; changed = true; }
      for (const t of things) { parts.push({ ...doing, by, byRef, ...t }); here.push(doing.kind === "who" ? { ...t, ref: parts.length - 1 } : t); }
    }
  }
  if (!parts.length) return null;
  if (!changed && parts.length === 1 && parts[0].kind !== "why") return null; // a plain question: read as it always was
  return { parts: parts.slice(0, 4) };
}
