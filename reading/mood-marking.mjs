// mood-marking.mjs — WHICH LANGUAGES NEVER WRITE THE INDICATIVE. A reader that takes "stated" to mean "marked indicative" can state nothing in a language whose
// annotation never writes that mark; there a missing mood says nothing. Measured from the treebanks, never typed in as a list of languages: every token of
// every treebank of a language is looked at, and a language is listed only when not one writes Mood=Ind. No count line is drawn: one sighting keeps it out.
// Only treebanks whose licence allows commercial use are read (CC0, CC BY, CC BY-SA; the rule of scripts/release-featctx.mjs), so the table may be published
// (counts only, CC BY-SA 4.0, the treebanks named per language). A language whose treebanks are all withheld is not listed.
// Declared limit: where the mark is never written, a command written without a mood mark cannot be told from a statement by this.
// usage: node reading/mood-marking.mjs <treebanks-folder> <ud-codecs.json>   -> writes tables/mood-marking.json
import fs from "node:fs"; import path from "node:path"; import readline from "node:readline";
const [root, codecs] = process.argv.slice(2); if (!root || !codecs) { console.error("usage: node reading/mood-marking.mjs <treebanks-folder> <ud-codecs.json>"); process.exit(2); }
const manifest = JSON.parse(fs.readFileSync(codecs, "utf8")), iso = new Map();
const nameOf = (treebank) => treebank.slice(3).replace(/-[^-]+$/, "");
(function seek(x) { if (!x || typeof x !== "object") return; for (const [k, v] of Object.entries(x)) { if (/^[a-z]{2,3}$/.test(k) && v?.treebank) iso.set(nameOf(v.treebank), k); seek(v); } })(manifest);
const inventory = new Map(fs.readFileSync(path.join(root, "INVENTORY.tsv"), "utf8").trim().split("\n").slice(1).map((l) => { const c = l.split("\t"); return [c[0], c[7]]; }));
const readme = (tb) => { for (const n of ["README.md", "README.txt"]) try { return fs.readFileSync(path.join(root, tb, n), "utf8").match(/^License:\s*(.+)$/m)?.[1]?.trim() ?? null; } catch { /* the next name */ } return null; };
const shared = (licence) => !!licence && !/NC|ND/.test(licence) && /^(CC0|CC BY( \d|-SA \d|$)|CC BY-SA \d)/i.test(licence);
const feats = (s) => Object.fromEntries(s.split("|").filter((x) => x.includes("=")).map((x) => x.split("=")));

const found = new Map(), withheld = [];
for (const d of fs.readdirSync(root).filter((d) => d.startsWith("UD_")).sort()) {
  const code = iso.get(nameOf(d)); if (!code) continue;
  const licence = inventory.get(d) || readme(d); if (!shared(licence)) { withheld.push(`${d}: ${licence ?? "no licence found"}`); continue; }
  const L = found.get(code) ?? { treebanks: [], mainPredicates: 0, indicative: 0, otherMood: 0 };
  let tokens = 0;
  for (const f of fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith(".conllu"))) {
    for await (const line of readline.createInterface({ input: fs.createReadStream(path.join(root, d, f)) })) {
      if (!line.trim() || line.startsWith("#")) continue; const c = line.split("\t"); if (c[0].includes("-") || c[0].includes(".")) continue;
      tokens++; if (c[6] === "0") L.mainPredicates++;
      const mood = feats(c[5]).Mood; if (mood === "Ind") L.indicative++; else if (mood) L.otherMood++;
    }
  }
  if (tokens) { L.treebanks.push({ name: d, licence }); found.set(code, L); }
}
const languages = Object.fromEntries([...found].filter(([, L]) => !L.indicative && L.mainPredicates).sort(([a], [b]) => a.localeCompare(b)).map(([code, L]) => [code, { neverIndicative: true, treebanks: L.treebanks, mainPredicates: L.mainPredicates, otherMoodTokens: L.otherMood }]));
const out = { schema: "MoodMarking@1", source: "Universal Dependencies treebanks (counts only), the treebanks named per language", licence: "CC BY-SA 4.0",
  rule: "listed only when no token of any releasable treebank of the language writes Mood=Ind", exploratory: true, measured: found.size, languages };
fs.writeFileSync(new URL("../tables/mood-marking.json", import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(`${found.size} languages measured, ${Object.keys(languages).length} never write the indicative: ${Object.keys(languages).join(" ")}`);
console.log(`${withheld.length} treebanks withheld by licence`);
