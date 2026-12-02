// panini-gaps.mjs — PREREG-PANINI-GAPS.md, run once. Counts witnesses of the rows of panini-typing-gaps.json (sha256 in the preregistration) over the TEST split (dev when none) of the 38 Panini treebanks.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
const B = new URL("..", import.meta.url).pathname, TB = process.env.UD_TREEBANKS;
const bytes = readFileSync(join(B, "hypercube", "panini-typing-gaps.json")), sha = createHash("sha256").update(bytes).digest("hex");
if (sha !== "997f435afc70186a09a6ba40e54868b9cff10c470346e44f570b5b8f9c411a39") throw new Error(`the frozen gap rows changed (${sha})`);
const typing = JSON.parse(bytes), base = (d) => String(d).split(":")[0];
const feat = (f, n) => { if (!f || f === "_") return null; for (const p of f.split("|")) { const i = p.indexOf("="); if (p.slice(0, i) === n) return p.slice(i + 1); } return null; };
const has = (f, n, vals) => { const v = feat(f, n); return v ? v.split(",").some((x) => vals.includes(x)) : false; };
const NOM = new Set(["NOUN", "PROPN", "PRON", "NUM"]), letters = (s) => Array.from(String(s).toLowerCase()).filter((c) => /[\p{L}\p{M}]/u.test(c)).join("");
const W = {}, byLang = {}; const bump = (code, key, n = 1) => { W[key] = (W[key] ?? 0) + n; (byLang[key] ??= {})[code] = (byLang[key][code] ?? 0) + n; };
function sentences(file) { const out = []; let cur = []; for (const l of readFileSync(file, "utf8").split("\n")) { if (l === "") { if (cur.length) out.push(cur); cur = []; continue; } if (l[0] === "#") continue; const c = l.split("\t"); if (!/^\d+$/.test(c[0])) continue; cur.push({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }); } if (cur.length) out.push(cur); return out; }
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released");
for (const m of manifest) {
  const dir = join(TB, m.treebank), files = readdirSync(dir).filter((f) => f.endsWith(".conllu")), f = files.find((x) => /-test\./.test(x)) ?? files.find((x) => /-dev\./.test(x));
  for (const T of sentences(join(dir, f))) {
    const kids = new Map(); for (const t of T) (kids.get(t.head) ?? kids.set(t.head, []).get(t.head)).push(t); const ch = (t) => kids.get(t.id) ?? [], hasKid = (t, rels) => ch(t).some((k) => rels.includes(base(k.deprel)));
    const sub = (t) => { const s = new Set([t.id]), st = [t]; while (st.length) { const x = st.pop(); for (const k of ch(x)) { s.add(k.id); st.push(k); } } return s; };
    const core = T.filter((t) => t.upos !== "PUNCT"), first = core[0], last = core[core.length - 1], root = T.find((t) => base(t.deprel) === "root");
    for (const t of T) {
      const aff = t.lemma && t.lemma !== "_" && t.form.toLowerCase() !== t.lemma.toLowerCase(), L = letters(t.form);
      if (["NOUN", "PROPN"].includes(t.upos) && ["Gender", "Animacy", "NounClass"].some((n) => feat(t.feats, n))) bump(m.code, "morpheme|DEF|Ground");
      if (aff && has(t.feats, "Definite", ["Def", "Ind"])) bump(m.code, "morpheme|DEF|Figure");
      if (L.length >= 4 && L.length % 2 === 0 && L.slice(0, L.length / 2) === L.slice(L.length / 2)) bump(m.code, "morpheme|REC|Figure");
      if (ch(t).some((k) => base(k.deprel) === "compound" && hasKid(k, ["compound"]))) bump(m.code, "word|REC|Figure");
      if (["nmod", "obl"].includes(base(t.deprel)) && !hasKid(t, ["case"])) bump(m.code, "phrase|NUL|Figure");
      if (NOM.has(t.upos)) { const s = sub(t); if (s.size > 1) { const ids = [...s]; const lo = Math.min(...ids), hi = Math.max(...ids); if (T.some((x) => x.id > lo && x.id < hi && !s.has(x.id) && x.upos !== "PUNCT")) bump(m.code, "phrase|INS|Figure"); } }
      if (["parataxis", "discourse", "vocative"].includes(base(t.deprel)) && first && last && t.id > first.id && t.id < last.id) bump(m.code, "sentence|INS|Figure");
      if (/speech|reported/.test(t.deprel)) bump(m.code, "discourse|REC|Figure");
    }
    if (root) { if (!["VERB", "AUX"].includes(root.upos)) bump(m.code, "sentence|NUL|Figure"); if (has(root.feats, "Mood", ["Imp", "Jus", "Opt", "Des", "Nec", "Cnd"])) bump(m.code, "sentence|SIG|Ground"); if (NOM.has(root.upos) && hasKid(root, ["cop"]) && ch(root).some((k) => base(k.deprel) === "nsubj" && NOM.has(k.upos))) bump(m.code, "sentence|DEF|Figure"); }
    if (core.length === 1) bump(m.code, "discourse|NUL|Figure"); if (first && ["cc", "mark", "discourse"].includes(base(first.deprel))) bump(m.code, "discourse|CON|Figure");
  }
}
const rows = typing.rows.map((r) => { const k = r.grain ? `${r.layer}|${r.operator}|${r.grain}` : null; return { layer: r.layer, operator: r.operator, grain: r.grain, status: r.status, category: r.category, witnesses: k ? W[k] ?? 0 : 0, languages: k ? Object.keys(byLang[k] ?? {}).length : 0 }; });
const obs = rows.filter((r) => r.status === "observable"), emptyObs = obs.filter((r) => r.witnesses === 0);
const out = { prereg: "hypercube/PREREG-PANINI-GAPS.md", typingSha256: sha, treebanks: manifest.length, positions: obs.length, filled: obs.length - emptyObs.length, emptyThoughObservable: emptyObs.map((r) => `${r.layer}|${r.operator}|${r.grain}`), noObservable: rows.filter((r) => r.status !== "observable").map((r) => `${r.layer}|${r.operator}`), H1: emptyObs.length === 0 ? "supported" : "killed", rows, byLanguage: byLang };
writeFileSync(join(B, "hypercube", "RESULT-PANINI-GAPS.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ filled: `${out.filled} of ${out.positions}`, H1: out.H1, emptyThoughObservable: out.emptyThoughObservable, noObservable: out.noObservable, rows: obs.map((r) => `${r.layer}|${r.operator}|${r.grain}: ${r.witnesses} in ${r.languages} languages`) }, null, 1));
