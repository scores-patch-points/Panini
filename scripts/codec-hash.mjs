#!/usr/bin/env node
// codec-hash.mjs: ONE HASH FOR WHAT A PARSER CODEC READS WITH, the same for a codec as it was trained and as it was released.
//   node scripts/codec-hash.mjs <ud-parser-....json.gz> ...
// What is hashed: the schema, the labels, every weight and every entry of the lemma lexicon, and the codec's meta, each in the order of its keys (so packing and key order do not count).
// What is left out, and nothing else:
//   the build's own marks   meta.builtAt, meta.builder, the path meta.lexicon, meta members that are null, and of meta.taggerRelearned all but its trees, iterations, seed and prune (the rest describes the release)
//   what the release scrub touches   an entry whose name or text holds a placeholder the scrub writes (<URL_n>, <HANDLE_n>, <PHONE_NUMBER_n> ...) or could be what one stood for: "@", "://", "www.",
//                           a dot between a letter or digit and two letters (a web name), five digits (of any script) or "#", with up to two separators between each. A weight's numbers are never judged: only names and texts are. The rule is wider than the scrub so that it needs no scrubber: a trained and a scrubbed
//                           codec lose the same kind of entry. `left out` says how many, so a rule that swallowed a codec would show. A weight's key is judged without the name of its feature template (which has dots).
import fs from "node:fs"; import zlib from "node:zlib"; import crypto from "node:crypto"; import path from "node:path"; import { fileURLToPath } from "node:url";
const PERSONAL = /<[A-Z_]+_\d+>|@|:\/\/|www\.|[\p{L}\p{N}]\.\p{L}{2}|(?:[\p{Nd}#][\s().\/+\-]{0,2}){4}[\p{Nd}#]/iu;   // regex-ok: addresses and placeholders, not language
const keys = (o) => Object.keys(o).sort();
const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(",")}]` : v && typeof v === "object" ? `{${keys(v).filter((k) => v[k] !== null && v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(",")}}` : JSON.stringify(v));
export function codecHash(codec) {
  const h = crypto.createHash("sha256"), put = (name, v) => h.update(`${name}\u0000${v}\u0000`); let leftOut = 0, entries = 0;
  const table = (name, o) => { for (const k of keys(o ?? {})) { entries++; const v = stable(o[k]), said = k.slice(k.indexOf("\u0001") + 1); if (PERSONAL.test(said) || (typeof o[k] === "string" && PERSONAL.test(o[k]))) { leftOut++; continue; } put(name, `${k}\u0000${v}`); } };
  const { builtAt, builder, lexicon, ...meta } = codec.meta ?? {};
  if (meta.taggerRelearned) { const { trees, iterations, seed, prune } = meta.taggerRelearned; meta.taggerRelearned = { trees, iterations, seed, prune }; }   // the rest says how it was released
  put("schema", codec.schema); put("labels", stable(codec.labels)); put("meta", stable(meta));
  for (const part of ["tagger", "parser"]) { const { w, pruned, ...rest } = codec[part]; put(part, stable(rest)); table(`${part}.w`, w); }
  for (const k of keys(codec.lexicon ?? {})) table(`lexicon.${k}`, codec.lexicon[k]);
  return { sha256: h.digest("hex"), entries, leftOut };
}
export const readCodec = (file) => { const b = fs.readFileSync(file); return JSON.parse((b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b).toString("utf8")); };
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) for (const f of process.argv.slice(2)) { const r = codecHash(readCodec(f)); console.log(`${r.sha256}  ${path.basename(f)}  left out ${r.leftOut} of ${r.entries}`); }
