#!/usr/bin/env node
// learn-pieces.mjs — what a piece of a word may stand for, counted once from a dictionary and the words the reader has met (organs/pieces.js). No chance in it: the same dictionary and words give the same bytes.
//   node reader/scripts/learn-pieces.mjs --lang eng --out <file>      WIKTIONARY_READER, WIKTIONARY_PACK and KHORA_PRIORS_DIR handed in; without them it refuses
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
import { learnPieces } from "../organs/pieces.js"; import { giverCode, vocabOf } from "../reading.js";
const arg = (n) => { const i = process.argv.indexOf("--" + n); return i > 0 ? process.argv[i + 1] : null; };

/** every word the dictionary calls a form of another, in one language */
export async function formsIn(stem, { reader = process.env.WIKTIONARY_READER, pack = process.env.WIKTIONARY_PACK } = {}) {
  if (!reader || !pack) throw new Error("learn-pieces: refused: hand in the dictionary (WIKTIONARY_READER and WIKTIONARY_PACK)");
  const { Dictionary } = await import(reader.startsWith("file:") ? reader : pathToFileURL(reader).href), none = path.join(path.dirname(pack), "none"), d = new Dictionary({ pack, learned: none, changed: none, delta: none, cacheChunks: 1 }), code = giverCode(stem), has = `"c":"${code}"`, F = new Map();
  for (const c of d.manifest.chunks) for (const l of d.loadChunk(c)) { if (!l.includes(has) || !l.includes('"of":')) continue; const r = JSON.parse(l), T = r.e.filter((x) => x.c === code).flatMap((x) => x.s ?? []).map((s) => s.of).filter(Boolean).map((t) => t.split(/[#<]/)[0].normalize("NFC").toLowerCase()).filter((t) => t && !/[\s\[:]/.test(t)); // regex-ok: dictionary markup, and is it one token
    const w = r.w.normalize("NFC").replaceAll("’", "'").toLowerCase(); if (T.length && !/\s/.test(w)) F.set(w, [...new Set([...(F.get(w) ?? []), ...T])]); } // regex-ok: is it one token
  return [...F].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) {
  const stem = arg("lang"), out = arg("out"); if (!stem || !out) { console.error("learn-pieces: --lang <stem> --out <file>"); process.exit(1); }
  const V = vocabOf(stem); if (!V.size) { console.error(`learn-pieces: refused: no words of ${stem} are filed for the reader (KHORA_PRIORS_DIR)`); process.exit(1); }
  const L = learnPieces(await formsIn(stem), V); fs.writeFileSync(out, JSON.stringify({ ...L, language: stem, licence: "CC BY-SA 4.0 (counted from Wiktionary)" })); console.log(`${stem}: ${L.pieces.length} pieces, ${L.endings} endings set aside, ${(100 * L.share).toFixed(1)}% of the words met once are a respelling`); process.exit(0);
}
