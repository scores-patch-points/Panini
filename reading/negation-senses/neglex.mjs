// every form a language's treebank marks as denying, from the codecs on this machine
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import os from "node:os";
const seen = new Map(); for (const d of [process.env.KHORA_PRIORS_DIR, path.join(os.homedir(), ".fold/ud-codecs")]) for (const f of fs.readdirSync(d).filter((x) => /^ud-parser-[a-z]{3}-.*\.json\.gz$/.test(x))) { const l = f.slice(10, 13); if (seen.has(l)) continue; let j; try { j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(d, f)))); } catch { continue; }
  const F = j.lexicon?.form ?? j.lex?.form ?? null; if (!F) { seen.set(l, { file: f, none: Object.keys(j).join(",") }); continue; } const n = Object.entries(F).filter(([, v]) => /Polarity=Neg|PronType=Neg/.test(v)); seen.set(l, { file: f, forms: Object.keys(F).length, neg: n.map(([k]) => k) }); }
fs.writeFileSync(os.homedir() + "/.fold/respects/canon/neglex.json", JSON.stringify([...seen]));
let w = 0; for (const [l, x] of [...seen].sort()) { if (x.neg?.length) w++; console.log(l, x.none ?? `${x.neg.length}/${x.forms}`, (x.neg ?? []).slice(0, 7).join(" ")); } console.log(seen.size, "languages;", w, "with a marked negative");
