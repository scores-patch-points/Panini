// lists.mjs — WORD KNOWLEDGE WITH ITS GIVERS, for the sieves of the prior art. Nothing here is typed in as a list of words, and nothing is saved.
//   names       apertium's English dictionary (GPL, read where it lies, never copied into this repo): a proper name's kind and sex
//   types       the training half of a gold corpus that marks them (GUM): which kind of being a head lemma has most often named
//   genders     the same training half: the sex of the third-person pronouns that stand in one gold cluster with a head lemma (counting, as in the
//               prior art's gender counts)
//   speakers    the corpus's own sentence comments, `# speaker =` and `# addressee =`, where a transcript gives them
// TYPED, named: a lemma needs 2 sightings; "most often" means more than half.
import fs from "node:fs";

const base = (d) => String(d ?? "").split(":")[0];
const most = (counts) => { let best = null, n = 0, all = 0; for (const [k, v] of counts) { all += v; if (v > n) { best = k; n = v; } } return all >= 2 && 2 * n > all ? best : null; };
const count = (m, k, v) => { const c = m.get(k) ?? m.set(k, new Map()).get(k); c.set(v, (c.get(v) ?? 0) + 1); };

/** apertiumNames(dixFile) → Map lemma → { type: "person" | "place" | "organization" | null, gender: "Masc" | "Fem" | null } */
export function apertiumNames(file) {
  const text = fs.readFileSync(file, "utf8"), pars = new Map();
  for (const m of text.matchAll(/<pardef n="([^"]*__np)"[^>]*>([\s\S]*?)<\/pardef>/g)) { // regex-ok: a dictionary file's XML
    const tags = new Set([...m[2].matchAll(/<s n="([^"]+)"\/>/g)].map((x) => x[1])); // regex-ok: a dictionary file's XML
    pars.set(m[1], tags);
  }
  const out = new Map();
  for (const m of text.matchAll(/<e lm="([^"]+)"[^>]*>(?:(?!<\/e>)[\s\S])*?<par n="([^"]*__np)"\/>/g)) { // regex-ok: a dictionary file's XML
    const t = pars.get(m[2]); if (!t) continue;
    const type = t.has("ant") || t.has("cog") ? "person" : t.has("top") ? "place" : t.has("org") ? "organization" : null;
    const gender = t.has("ant") ? (t.has("m") && !t.has("f") ? "Masc" : t.has("f") && !t.has("m") ? "Fem" : null) : null;
    const prior = out.get(m[1]);
    // a name listed two ways keeps only what every listing shares
    out.set(m[1], !prior ? { type, gender } : { type: prior.type === type ? type : null, gender: prior.gender === gender ? gender : null });
  }
  return out;
}

/** corpusKnowledge(goldDocuments) → { types: Map lemma → type, genders: Map lemma → gender } from a training half that marks entity types */
export function corpusKnowledge(docs) {
  const types = new Map(), genders = new Map();
  for (const d of docs) {
    const heads = new Map(), pronouns = new Map();
    for (const g of d.sents) {
      const toks = g.lines.filter((l) => !l.startsWith("#")).map((l) => l.split("\t")).filter((f) => !f[0].includes("-"));
      const open = [], marked = [];
      toks.forEach((f, i) => {
        const m = (f[9] ?? "").split("|").find((x) => x.startsWith("Entity=")); if (!m) return;
        for (const part of m.slice(7).match(/\([^()]*\)?|[^()]+\)/g) ?? []) { // regex-ok: a CorefUD entity annotation
          if (part.startsWith("(")) { const [eid, type, head] = part.split("(").join("").split(")").join("").split("-"); const o = { eid, type, head: +head || 1, from: i }; if (part.endsWith(")")) marked.push([o, i]); else open.push(o); }
          else { const eid = part.slice(0, -1), k = open.map((o) => o.eid).lastIndexOf(eid); if (k >= 0) marked.push([open.splice(k, 1)[0], i]); }
        }
      });
      for (const [o] of marked) {
        const f = toks[o.from + o.head - 1]; if (!f) continue;
        if (f[3] === "NOUN" || f[3] === "PROPN") { if (o.type) count(types, f[2], o.type); (heads.get(o.eid) ?? heads.set(o.eid, new Set()).get(o.eid)).add(f[2]); }
        else if (f[3] === "PRON") { const sex = (f[5] ?? "").split("|").find((x) => x.startsWith("Gender=")); if (sex && (f[5] ?? "").includes("Person=3")) (pronouns.get(o.eid) ?? pronouns.set(o.eid, []).get(o.eid)).push(sex.slice(7)); }
      }
    }
    for (const [eid, lemmas] of heads) for (const sex of pronouns.get(eid) ?? []) for (const lemma of lemmas) count(genders, lemma, sex);
  }
  const settle = (m) => new Map([...m].map(([k, c]) => [k, most(c)]).filter(([, v]) => v));
  return { types: settle(types), genders: settle(genders) };
}

/** givenSpeakers(goldDocument) → Map sentence order → { speaker, addressee } where the transcript says */
export function givenSpeakers(d) {
  const out = new Map();
  d.sents.forEach((g, order) => {
    const said = (k) => g.lines.find((l) => l.startsWith(`# ${k} =`))?.slice(k.length + 5).trim() ?? null;
    const speaker = said("speaker"); if (speaker) out.set(order, { speaker, addressee: said("addressee") });
  });
  return out;
}

const MARKS = new Set(["\"", "“", "”", "«", "»"]);
/** quotations(layer) → Map "<order>.<row>" → number of the quotation that token stands in, read off the quotation marks the text has */
export function quotations(layer) {
  const out = new Map(); let open = null, n = 0;
  for (const s of layer.sentences) for (const r of s.rows) {
    if (r.upos === "PUNCT" && MARKS.has(r.form)) { if (r.form === "“" || r.form === "«") open = ++n; else if (r.form === "”" || r.form === "»") open = null; else open = open === null ? ++n : null; continue; }
    if (open !== null) out.set(`${s.order}.${r.id}`, open);
  }
  return out;
}

/** detected(layer, khoraMentions) → mentions by the prior art's high-recall rule on the rows: every noun, name, pronoun and possessive, without the
 *  parts of a larger name, expletives or compound modifiers; verb-carried subjects as khora admits them */
export function detected(layer, mentions) {
  const out = mentions.filter((m) => !m.written), have = new Map(mentions.filter((m) => m.written).map((m) => [`${m.order}.${m.row}`, m]));
  for (const s of layer.sentences) for (const r of s.rows) {
    const key = `${s.order}.${r.id}`, rel = base(r.deprel);
    const nominal = r.upos === "NOUN" || r.upos === "PROPN" || r.upos === "PRON" || (r.upos === "DET" && String(r.feats).includes("Poss=Yes"));
    if (!nominal || rel === "flat" || rel === "fixed" || rel === "goeswith" || rel === "expl" || (rel === "compound" && r.upos !== "PROPN")) continue;
    const F = Object.fromEntries(String(r.feats ?? "").split("|").filter((x) => x.includes("=")).map((x) => x.split("=")));
    out.push(have.get(key) ?? { entry: `np:${key}`, order: s.order, row: String(r.id), kind: "written", person: F.Person ?? "3", number: F.Number ?? null, gender: F.Gender ?? null, start: r.start, end: r.end });
  }
  return out.sort((a, b) => a.order - b.order || +a.row - +b.row);
}
