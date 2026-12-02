// codec-activation-run.mjs — one read leaves its activation in the log; a later read of two unclear words starts from it, or from nothing. env as codec-mix-run.mjs, plus CODEC_LOG.
import { readFileSync, readdirSync } from "node:fs"; import { join } from "node:path"; import { gunzipSync } from "node:zlib"; import { pathToFileURL } from "node:url";
import { source, readStartle } from "./codec-mix.mjs"; import { channel } from "./codec-activation.mjs";
const Z = process.env.ZENODOTUS, TB = process.env.UD_TREEBANKS, { tokensWithOffsets } = await import(pathToFileURL(join(Z, "native/the-fold/codec-regions.mjs")).href);
const words = (t) => tokensWithOffsets(t).map((x) => x.form).filter((f) => /\p{L}/u.test(f)); // regex-ok: has a letter
const sources = [["spa", "UD_Spanish-AnCora"], ["eng", "UD_English-EWT"]].map(([code, tb]) => { const counts = new Map(), f = readdirSync(join(TB, tb)).find((x) => x.endsWith("-train.conllu")); for (const l of readFileSync(join(TB, tb, f), "utf8").split("\n")) if (l.startsWith("# text = ")) for (const w of words(l.slice(9))) { const k = w.toLowerCase(); counts.set(k, (counts.get(k) ?? 0) + 1); }
  return source(code, { counts, dict: new Set(Object.keys(JSON.parse(gunzipSync(readFileSync(join(process.env.WORDLISTS, `apertium-${code}-pos.json.gz`)))).forms)) }); });
const ch = await channel({ pharosRepo: process.env.PHAROS_REPO, zenodotus: Z, dir: process.env.CODEC_LOG }), codes = sources.map((s) => s.code), show = (r) => r.reads.map((x) => `${x.word}:${x.top} ${Math.round(100 * x.share)}%`).join("  ");
for (const [label, text] of [["after Spanish", "María compró una casa azul en el centro."], ["after English", "Then she called her brother about the garden."]]) {
  const first = readStartle(words(text), sources); ch.deposit(first.state, { words: first.reads.length });
  const from = ch.recall(codes); console.log(`${label}: recalled from the log, weight ${from.weight.toFixed(2)} after ${from.ageSeconds.toFixed(1)} s`);
  console.log("  unclear words with the channel:   ", show(readStartle(words("no me"), sources, { from })));
  console.log("  the same words with nothing held: ", show(readStartle(words("no me"), sources)));
}
