// support-aux.mjs — WHICH AUXILIARY ONLY CARRIES TENSE. Measured from the treebanks, never typed in as a word. In "did not sign" the helper is there because of the
// negation; in "did she sign" because of the question; it says nothing of its own. In "might sign" or "puede firmar" the helper says something.
// Candidates: an `aux` that is finite indicative on a head that is not (the head is a bare infinitive, so the helper carries the tense). Each use is counted as plain
// (affirmative statement), negated only, question only, or both. A lemma is SUPPORT when negated-only uses AND question-only uses EACH outnumber its plain ones beyond chance (so one or two sightings never qualify).
// Declared limits: "outnumbers" is a majority; "beyond chance" is a 95% Wilson interval, whose 1.96 is typed in (typed gap); the rule was chosen after looking
// at the counts (exploratory); a question is read from the final mark
// (? ？ ؟, and ; in Greek); negation is a Polarity=Neg child of the head.
// usage: node reading/support-aux.mjs <treebanks-folder> <ud-codecs.json>   -> writes tables/support-aux.json
import fs from "node:fs"; import path from "node:path"; import readline from "node:readline";
const [root, codecs] = process.argv.slice(2); if (!root || !codecs) { console.error("usage: node reading/support-aux.mjs <treebanks-folder> <ud-codecs.json>"); process.exit(2); }
const manifest = JSON.parse(fs.readFileSync(codecs, "utf8")), iso = new Map();
const nameOf = (treebank) => treebank.slice(3).replace(/-[^-]+$/, "");
(function seek(x) { if (!x || typeof x !== "object") return; for (const [k, v] of Object.entries(x)) { if (/^[a-z]{2,3}$/.test(k) && v?.treebank) iso.set(nameOf(v.treebank), k); seek(v); } })(manifest); // regex-ok: language code and treebank folder name, not language
const above = (k, n) => { if (!n) return false; const z = 1.96, p = k / n; return (p + z * z / (2 * n) - z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / (1 + z * z / n) > 0.5; };
const outnumbers = (a, b) => above(a, a + b);
const feats = (s) => Object.fromEntries(s.split("|").filter((x) => x.includes("=")).map((x) => x.split("=")));
const found = new Map(); // iso -> { treebanks:Set, lemmas: Map }
for (const d of fs.readdirSync(root).filter((d) => d.startsWith("UD_")).sort()) {
  const name = nameOf(d), code = iso.get(name); if (!code) continue;
  const L = found.get(code) ?? { treebanks: new Set(), lemmas: new Map() }; found.set(code, L);
  for (const f of fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(".conllu"))) {
    L.treebanks.add(d); let s = [];
    const close = () => {
      if (!s.length) return; const last = s[s.length - 1][1], question = ["?", "？", "؟"].includes(last) || (last === ";" && name.endsWith("Greek"));
      const by = new Map(s.map((c) => [c[0], c]));
      for (const c of s) {
        const h = by.get(c[6]); if (c[7] !== "aux" || !h) continue; const a = feats(c[5]), hf = feats(h[5]);
        if (a.VerbForm !== "Fin" || a.Mood !== "Ind" || hf.VerbForm !== "Inf") continue;
        const neg = s.some((k) => k[6] === h[0] && feats(k[5]).Polarity === "Neg");
        const n = L.lemmas.get(c[2].toLowerCase()) ?? { plain: 0, neg: 0, question: 0, both: 0 }; L.lemmas.set(c[2].toLowerCase(), n);
        n[neg && question ? "both" : neg ? "neg" : question ? "question" : "plain"]++;
      }
      s = [];
    };
    for await (const line of readline.createInterface({ input: fs.createReadStream(path.join(root, d, f)) })) {
      if (!line.trim()) { close(); continue; } if (line.startsWith("#")) continue; const c = line.split("\t"); if (!c[0].includes("-") && !c[0].includes(".")) s.push(c);
    }
    close();
  }
}
const languages = {};
for (const [code, L] of [...found].sort()) languages[code] = { treebanks: [...L.treebanks], support: Object.fromEntries([...L.lemmas].filter(([, n]) => outnumbers(n.neg, n.plain) && outnumbers(n.question, n.plain))) };
const out = new URL("../tables/support-aux.json", import.meta.url);
fs.writeFileSync(out, JSON.stringify({ schema: "SupportAux@1", source: "Universal Dependencies treebanks (counts only), see each language's treebanks", rule: "negated-only and question-only uses each outnumber plain uses beyond chance (Wilson 95%)", exploratory: true, languages }, null, 1) + "\n");
console.log(Object.keys(languages).length, "languages measured;", Object.entries(languages).filter(([, v]) => Object.keys(v.support).length).map(([k, v]) => `${k}: ${JSON.stringify(v.support)}`).join("; "));
