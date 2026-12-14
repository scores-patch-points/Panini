// helper-mood.mjs — WHICH HELPERS NEVER CARRY A MOOD, and which of those the reader's grammar takes as a hedge. A reader that takes "stated" to mean "marked
// indicative" states nothing in a clause carried by such a helper ("Everyone shall enjoy …": the English treebanks write no mood on any modal). There the mood says
// nothing either way, and whether the clause is stated is the grammar's call, the one grammar-ud.js already makes: a helper the language's pack lists as a hedge
// (grammar-packs.js, `modal`) states nothing; any other one states it.
// The helpers are counted from the treebanks, never typed: every finite AUX token, per lemma. A lemma is listed only when not one of its tokens writes a Mood, and
// only in a language that does write Mood=Ind (one that never does is mood-marking.mjs's). No count line is drawn: one sighting of a mood keeps a helper out, and
// the counts travel with each row. Only treebanks whose licence allows commercial use are read (the rule of mood-marking.mjs). hedge is null where no pack is
// filed: unread, never guessed.
// usage: node reading/helper-mood.mjs <treebanks-folder> <ud-codecs.json> [out.json]   (default tables/helper-mood.json)
//        needs the priors that let the reader name a language's pack (KHORA_PRIORS_DIR with pos-eng.json), as grammar-ud.js does
import fs from "node:fs"; import path from "node:path"; import readline from "node:readline";
import { PACKS } from "../reader/adapters/text/grammar-packs.js";
import { UD_PRIORS } from "../reader/adapters/text/grammar-ud.js";
import { stemOf } from "../reader/the-fold/language-grammar.js";

const [root, codecs, outFile] = process.argv.slice(2); if (!root || !codecs) { console.error("usage: node reading/helper-mood.mjs <treebanks-folder> <ud-codecs.json> [out.json]"); process.exit(2); }

// pack key -> the code treebanks are filed under. A pack that cannot be named would leave its language's hedges unread and look like "no pack": refused instead.
const packOf = new Map();
for (const key of Object.keys(PACKS)) {
  const code = UD_PRIORS[key]?.code ?? stemOf(key);
  if (!code) { console.error(`refused: cannot name the language of pack "${key}" — set KHORA_PRIORS_DIR to priors holding its pos prior (Zenodotus scripts/fetch-priors.mjs)`); process.exit(3); }
  packOf.set(code, key);
}

const manifest = JSON.parse(fs.readFileSync(codecs, "utf8")), iso = new Map();
const nameOf = (treebank) => treebank.slice(3).replace(/-[^-]+$/, ""); // regex-ok: a treebank folder name, not language
(function seek(x) { if (!x || typeof x !== "object") return; for (const [k, v] of Object.entries(x)) { if (/^[a-z]{2,3}$/.test(k) && v?.treebank) iso.set(nameOf(v.treebank), k); seek(v); } })(manifest); // regex-ok: an ISO 639 code shape
const inventory = new Map(fs.readFileSync(path.join(root, "INVENTORY.tsv"), "utf8").trim().split("\n").slice(1).map((l) => { const c = l.split("\t"); return [c[0], c[7]]; }));
const readme = (tb) => { for (const n of ["README.md", "README.txt"]) try { return fs.readFileSync(path.join(root, tb, n), "utf8").match(/^License:\s*(.+)$/m)?.[1]?.trim() ?? null; } catch { /* the next name */ } return null; }; // regex-ok: a licence line in a README's header
const shared = (licence) => !!licence && !/NC|ND/.test(licence) && /^(CC0|CC BY( \d|-SA \d|$)|CC BY-SA \d)/i.test(licence); // regex-ok: a licence identifier
const has = (feats, pair) => feats.split("|").includes(pair);

const found = new Map(), withheld = [];
for (const d of fs.readdirSync(root).filter((d) => d.startsWith("UD_")).sort()) {
  const code = iso.get(nameOf(d)); if (!code) continue;
  const licence = inventory.get(d) || readme(d); if (!shared(licence)) { withheld.push(`${d}: ${licence ?? "no licence found"}`); continue; }
  const L = found.get(code) ?? { treebanks: [], indicative: 0, aux: new Map() };
  let tokens = 0;
  for (const f of fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(".conllu")).sort()) {
    for await (const line of readline.createInterface({ input: fs.createReadStream(path.join(root, d, f)) })) {
      if (!line.trim() || line.startsWith("#")) continue; const c = line.split("\t"); if (c[0].includes("-") || c[0].includes(".")) continue;
      tokens++; if (has(c[5], "Mood=Ind")) L.indicative++;
      if (c[3] !== "AUX" || !has(c[5], "VerbForm=Fin")) continue;
      const lemma = c[2].toLowerCase(), a = L.aux.get(lemma) ?? { finite: 0, mooded: 0 };
      a.finite++; if (c[5].split("|").some((x) => x.startsWith("Mood="))) a.mooded++;
      L.aux.set(lemma, a);
    }
  }
  if (tokens) { L.treebanks.push({ name: d, licence }); found.set(code, L); }
}

const sorted = (entries) => [...entries].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
const writing = sorted(found).filter(([, L]) => L.indicative);
const languages = Object.fromEntries(writing.map(([code, L]) => {
  const pack = packOf.get(code) ?? null;
  const helpers = sorted(L.aux).filter(([, a]) => !a.mooded).map(([lemma, a]) => [lemma, { finite: a.finite, hedge: pack ? PACKS[pack].modal?.has(lemma) ?? false : null }]);
  return [code, { pack, treebanks: L.treebanks, helpers: Object.fromEntries(helpers) }];
}).filter(([, row]) => Object.keys(row.helpers).length));
const out = { schema: "HelperMood@1", source: "Universal Dependencies treebanks (counts only), the treebanks named per language", licence: "CC BY-SA 4.0",
  rule: "a finite AUX lemma is listed only when not one of its tokens writes a Mood, in a language that does write Mood=Ind", hedgeGiver: "reader/adapters/text/grammar-packs.js, field modal (declared)",
  exploratory: true, measured: writing.length, languages };
fs.writeFileSync(outFile ?? new URL("../tables/helper-mood.json", import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(`${writing.length} languages write the indicative, ${Object.keys(languages).length} have a helper that never carries a mood: ${Object.keys(languages).join(" ")}`);
console.log(`${withheld.length} treebanks withheld by licence`);
