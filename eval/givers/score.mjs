// score.mjs [--record] — how often a reported sentence gets a giver other than the text and the speaker, and an own view does not. The sets are model-written and not native-checked.
//   A count belongs to the parser it was measured with: a language in BASELINE.json may name others under `with`, by the first twelve of the file's sha256, and is held to that one's counts when that is the parser here.
//   The baseline only goes up: --record refuses to write a count lower than the one filed. env (no default): UD_CODECS. Without a parser it refuses; it never passes unmeasured.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import crypto from "node:crypto";
const HERE = path.dirname(fileURLToPath(import.meta.url)), FILE = path.join(HERE, "BASELINE.json"), codecs = process.env.UD_CODECS;
if (!codecs) throw new Error("REFUSED: set UD_CODECS to the folder of parsers; nothing was measured");
const P = await import("../../reader/adapters/text/ud-parser.js"), G = await import("../../reader/organs/givers.js"), U = await import("../../reader/adapters/text/grammar-ud.js");
const UNSPACED = { cmn: "zh", jpn: "ja" }; // written without spaces: split by the reader's own tokenizer
/** what is filed for the parser that was used */
export const filed = (v, parser) => v.with?.[parser] ?? v;
export async function score() {
  const out = {};
  for (const lang of fs.readdirSync(path.join(HERE, "sets", "pairs-a")).map((f) => f.split(".")[0]).sort()) {
    const file = fs.readdirSync(codecs).find((x) => x.startsWith(`ud-parser-${lang}-`)); if (!file) throw new Error(`REFUSED: no parser for ${lang} in UD_CODECS`);
    const model = await P.loadModelFile(path.join(codecs, file)), cut = UNSPACED[lang] ? await U.bareReader(UNSPACED[lang]) : null, attributors = G.attributorsFor(lang), mine = G.firstPersonFor(lang);
    const rows = (t) => P.analyse(model, cut && !cut.gap ? cut.rowsOf(t).map((r) => r.form) : P.tokenize(t).map((x) => (typeof x === "string" ? x : x.form ?? x.text)));
    const other = (t) => { const c = G.ladderOf(rows(t), null, { attributors, mine }); return c.some((x) => x.rung > 0) && c.at(-1).person !== "1"; };
    let reported = 0, own = 0, n = 0;
    for (const set of fs.readdirSync(path.join(HERE, "sets")).sort()) for (const s of JSON.parse(fs.readFileSync(path.join(HERE, "sets", set, `${lang}.json`), "utf8"))) { n += 1; reported += other(s.reported); own += !other(s.own); }
    out[lang] = { reported, own, of: n, parser: crypto.createHash("sha256").update(fs.readFileSync(path.join(codecs, file))).digest("hex").slice(0, 12) };
  }
  return out;
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const now = await score(), was = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
  const sum = (k) => Object.values(now).reduce((a, v) => a + v[k], 0); console.log(JSON.stringify(now)); console.log(`reported ${sum("reported")} of ${sum("of")} | own ${sum("own")} of ${sum("of")}`);
  if (process.argv.includes("--record")) { const lost = Object.entries(was).filter(([l, v]) => now[l].reported < filed(v, now[l].parser).reported || now[l].own < filed(v, now[l].parser).own);
    if (lost.length) { console.error("not recorded: lower than filed for " + lost.map(([l]) => l).join(", ")); process.exit(1); } for (const [l, v] of Object.entries(now)) { const p = v.parser; delete v.parser; if (was[l]?.with?.[p]) now[l] = { ...was[l], with: { ...was[l].with, [p]: { reported: v.reported, own: v.own } } }; else if (was[l]?.with) v.with = was[l].with; } fs.writeFileSync(FILE, JSON.stringify(now, null, 1) + "\n"); console.log("recorded"); }
}
