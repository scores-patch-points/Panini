// scores who-said-what against the labelled sentences beside this file.   node score.mjs <baseline folder> [--fresh] [--misses]
// Labels, one letter per sentence: A own words, O somebody else, Q quoted, N nobody, U the file doesn't say who. The samples hold file names and offsets, never text.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), alt = path.resolve(here, "../custody");
const folder = process.argv.slice(2).find((a) => !a.startsWith("--"));
if (!folder || !fs.existsSync(path.join(folder, "docs"))) { console.error("refused: give the baseline folder, the one that holds docs/ full/ selection.json"); process.exit(2); }
const base = path.resolve(folder);
const C = await import(`${alt}/custody.mjs`), V = await import(`${alt}/voice.mjs`);
const set = process.argv.includes("--fresh") ? "-fresh" : "";
const S = JSON.parse(fs.readFileSync(`${here}/sample${set}.json`, "utf8")), L = fs.readFileSync(`${here}/labels${set}.txt`, "utf8").trim();
const sel = new Map(JSON.parse(fs.readFileSync(`${base}/selection.json`, "utf8")).map((x) => [x.file, path.basename(x.path)]));
const cache = new Map(), doc = (f) => { if (!cache.has(f)) { const text = fs.readFileSync(`${base}/docs/${f}`, "utf8"), header = C.headerOf(text), lib = sel.get(f) ?? f, read = JSON.parse(fs.readFileSync(`${base}/full/${f.replace(".txt", ".json")}`, "utf8")); cache.set(f, { text, header, parts: V.voicesOf(text, { header, read, speakerCode: C.speakerOf(header, lib).kind === "code" ? C.speakerOf(header, lib).name : null }), speaker: C.speakerOf(header, lib) }); } return cache.get(f); };
const grade = (truth, voice) => {
  if (truth === "A") return voice === "own" ? "right" : voice === "unknown" ? "won't say" : "wrong";
  if (truth === "O") return voice === "other" || voice === "quoted" ? "right" : voice === "unknown" ? "won't say" : "wrong";
  if (truth === "Q") return voice === "quoted" ? "right" : voice === "own" ? "wrong" : "won't say";
  if (truth === "N") return voice === "nobody" ? "right" : voice === "unknown" ? "won't say" : "wrong";
  return voice === "unknown" ? "right" : "wrong";
};
const t = { today: {}, now: {} }, misses = [];
S.forEach((x, i) => {
  const d = doc(x.file), before = ["person", "code"].includes(d.speaker.kind) ? "own" : "unknown", a = V.voiceAt(d.parts, x.offset, x.end);
  const g0 = grade(L[i], before), g1 = grade(L[i], a.voice);
  t.today[g0] = (t.today[g0] ?? 0) + 1; t.now[g1] = (t.now[g1] ?? 0) + 1;
  if (g1 !== "right") misses.push(`${String(i).padStart(2)}  truth ${L[i]}  said ${a.voice.padEnd(7)} ${g1.padEnd(9)} ${x.file.slice(0, -4).padEnd(22)} ${a.sense}${a.name ? "  [" + String(a.name).slice(0, 46) + "]" : ""}`);
});
for (const [k, v] of Object.entries(t)) console.log(`${k.padEnd(6)} right ${String(v.right ?? 0).padStart(2)}   put it in the wrong mouth ${String(v.wrong ?? 0).padStart(2)}   wouldn't say ${String(v["won't say"] ?? 0).padStart(2)}   (of ${S.length})`);
if (process.argv.includes("--misses")) console.log(misses.join("\n"));
