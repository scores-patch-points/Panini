// panini-second.mjs — PREREG-PANINI-SECOND-READING.md, one run. Counts the second reading's witnesses and compares them with the first reading's, token by token.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
const B = new URL("..", import.meta.url).pathname, TB = process.env.UD_TREEBANKS;
const bytes = readFileSync(join(B, "hypercube", "panini-typing-b.json")), sha = createHash("sha256").update(bytes).digest("hex");
if (sha !== "d1c46686d3082d60297f5864fbf8e4c489060aa4c9490984dbfc80f491238139") throw new Error(`the frozen second-reading rows changed (${sha})`);
const base = (d) => String(d).split(":")[0], NOM4 = new Set(["NOUN", "PROPN", "PRON", "NUM"]), NOMA = new Set(["NOUN", "PROPN", "PRON", "NUM", "ADJ"]), CELLS = ["word|REC", "phrase|NUL", "phrase|INS", "sentence|NUL", "sentence|INS", "sentence|SIG"];
const A = Object.fromEntries(CELLS.map((c) => [c, new Set()])), Bset = Object.fromEntries(CELLS.map((c) => [c, new Set()])), orphanClause = new Set();
const letters = (s) => Array.from(String(s).toLowerCase()).filter((c) => /[\p{L}\p{M}]/u.test(c)).join("");
function sentences(file) { const out = []; let cur = []; for (const l of readFileSync(file, "utf8").split("\n")) { if (l === "") { if (cur.length) out.push(cur); cur = []; continue; } if (l[0] === "#") continue; const c = l.split("\t"); if (!/^\d+$/.test(c[0])) continue; cur.push({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }); } if (cur.length) out.push(cur); return out; }
const feat = (f, n) => { if (!f || f === "_") return null; for (const p of f.split("|")) { const i = p.indexOf("="); if (p.slice(0, i) === n) return p.slice(i + 1); } return null; };
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released"); const perLang = {};
for (const m of manifest) {
  const dir = join(TB, m.treebank), files = readdirSync(dir).filter((f) => f.endsWith(".conllu")), f = files.find((x) => /-test\./.test(x)) ?? files.find((x) => /-dev\./.test(x));
  sentences(join(dir, f)).forEach((T, si) => {
    const by = new Map(T.map((t) => [t.id, t])), kids = new Map(); for (const t of T) (kids.get(t.head) ?? kids.set(t.head, []).get(t.head)).push(t); const ch = (t) => kids.get(t.id) ?? [], hasKid = (t, rels) => ch(t).some((k) => rels.includes(base(k.deprel)));
    const sub = (t) => { const x = new Set([t.id]), st = [t]; while (st.length) { const y = st.pop(); for (const k of ch(y)) { x.add(k.id); st.push(k); } } return x; };
    const core = T.filter((t) => t.upos !== "PUNCT"), first = core[0], last = core[core.length - 1], root = T.find((t) => base(t.deprel) === "root"), key = (t) => `${m.code}|${si}|t${t.id}`;
    const add = (set, t) => { set.add(key(t)); perLang[m.code] = (perLang[m.code] ?? 0) + 1; };
    T.forEach((t, i) => {
      const b = base(t.deprel), h = by.get(t.head);
      // first reading (panini-typing-gaps.json) for the six cells
      if (ch(t).some((k) => base(k.deprel) === "compound" && hasKid(k, ["compound"]))) A["word|REC"].add(key(t));
      if (["nmod", "obl"].includes(b) && !hasKid(t, ["case"])) A["phrase|NUL"].add(key(t));
      if (NOM4.has(t.upos)) { const x = sub(t); if (x.size > 1) { const ids = [...x], lo = Math.min(...ids), hi = Math.max(...ids); if (T.some((y) => y.id > lo && y.id < hi && !x.has(y.id) && y.upos !== "PUNCT")) A["phrase|INS"].add(key(t)); } }
      if (["parataxis", "discourse", "vocative"].includes(b) && first && last && t.id > first.id && t.id < last.id) A["sentence|INS"].add(key(t));
      // second reading (panini-typing-b.json)
      const nx = T[i + 1], a = letters(t.form), c = nx ? letters(nx.form) : "";
      if (t.deprel === "compound:redup" || (nx && a.length >= 2 && a === c && t.upos === nx.upos && t.upos !== "PUNCT")) Bset["word|REC"].add(key(t));
      if (b === "orphan" && h && NOMA.has(h.upos)) Bset["phrase|NUL"].add(key(t));
      if (b === "orphan") orphanClause.add(key(t));
      if (b === "reparandum" || (b === "discourse" && h && NOM4.has(h.upos))) Bset["phrase|INS"].add(key(t));
      if (b === "conj" && hasKid(t, ["orphan"])) Bset["sentence|NUL"].add(key(t));
      if (b === "parataxis") { const x = sub(t), ids = [...x], lo = Math.min(...ids), hi = Math.max(...ids); if (core.some((y) => y.id < lo) && core.some((y) => y.id > hi)) Bset["sentence|INS"].add(key(t)); }
      if (b === "discourse" || (b === "mark" && h && base(h.deprel) === "parataxis")) Bset["sentence|SIG"].add(key(t));
    });
    if (root) { if (!["VERB", "AUX"].includes(root.upos)) A["sentence|NUL"].add(key(root)); if (["Imp", "Jus", "Opt", "Des", "Nec", "Cnd"].some((v) => (feat(root.feats, "Mood") ?? "").split(",").includes(v))) A["sentence|SIG"].add(key(root)); }
  });
}
const rows = CELLS.map((c) => { const a = A[c], b = Bset[c]; let both = 0; for (const k of b) if (a.has(k)) both++; return { cell: c, first: a.size, second: b.size, both, shareOfSecondInFirst: b.size ? +(both / b.size).toFixed(4) : null, shareOfFirstInSecond: a.size ? +(both / a.size).toFixed(4) : null }; });
const nulWitness = (cell) => [...Bset[cell]].filter((k) => orphanClause.has(k)).length; const H3 = { phraseNUL: { second: Bset["phrase|NUL"].size, alsoClauseOrphans: nulWitness("phrase|NUL") }, sentenceNUL: { second: Bset["sentence|NUL"].size, note: "the second reading's sentence NUL keys are conj tokens that HAVE an orphan child, so they are not orphan tokens themselves; reported as a count" } };
const out = { prereg: "hypercube/PREREG-PANINI-SECOND-READING.md", typingSha256: sha, treebanks: manifest.length, H1: rows.every((r) => r.second > 0) ? "supported" : "killed", emptySecond: rows.filter((r) => r.second === 0).map((r) => r.cell), rows, H3 };
writeFileSync(join(B, "hypercube", "RESULT-PANINI-SECOND-READING.json"), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
