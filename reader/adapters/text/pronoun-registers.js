// pronoun-registers.js — which pronoun class the canonical read binds with, per language.
//
//   registerFor(stem)                 -> { register, origin } | null     a measured PronounPrior@1 for the language (./pronoun-registers/<stem>.json, else <priors>/pronoun-<stem>.json)
//   presenceOptionsFor(stem, dials)   -> options for resolvePronounsByPresence | { gap } | for English the built-in class
//   UNSPACED_STEMS                    the scripts written without spaces between words (the finder then matches the longest register form wherever it stands)
//
// The canonical read (read-process.mjs) passes `presenceOptionsFor` as readerOptions.pronounPresence; read-core.mjs calls it with the language stem it settled on. A language with no register gets
// { gap: { gap: "pronoun_presence_no_register" } }, filed on the entry: never the English class applied silently to another language. A register WITHOUT a recorded evaluation gets
// { gap: { gap: "pronoun_presence_unmeasured" } }: no unmeasured binding ships. Status: EXPERIMENTAL.
import { priorsHome, IS_NODE, libraryFile } from "../../the-fold/prior-source.mjs";
// Node's modules are loaded only under Node, as prior-source.mjs does, so the page's import graph reaches no `node:` specifier statically (native/tests/reading-pipeline.test.js proves it; this file broke that on 2026-11-17 and CI
// stayed red from then). In a page there is no file to read: registerFor returns null and the read files the typed gap pronoun_presence_no_register, never a silent English binding.
const fs = IS_NODE ? (await import("node:fs")).default : null;
const os = IS_NODE ? (await import("node:os")).default : null;
const path = IS_NODE ? (await import("node:path")).default : null;
const { fileURLToPath } = IS_NODE ? await import("node:url") : { fileURLToPath: null };
import { defaultPronounPresence } from "./pronoun-presence-chosen.js";

const HERE = IS_NODE ? path.dirname(fileURLToPath(import.meta.url)) : null;
export const SHIPPED_DIR = libraryFile("native", "adapters", "text", "pronoun-registers");
export const UNSPACED_STEMS = Object.freeze(new Set(["cmn", "zho", "yue", "jpn", "tha", "khm", "lao", "mya"]));
const stemKey = (stem) => String(stem ?? "").toLowerCase().replace(/[-_].*$/, "");
const priorsDir = () => process.env.KHORA_PRIORS_DIR ?? priorsHome().dir ?? path.join(os.homedir(), "Documents", "janus", "priors"); // the one door's home (the-fold/prior-source.mjs)
const cache = new Map();

export function registerFor(stem) {
  const k = stemKey(stem); if (!k) return null; if (!IS_NODE) return null; if (cache.has(k)) return cache.get(k);
  let out = null;
  for (const [origin, file] of [["shipped", path.join(SHIPPED_DIR, `${k}.json`)], ["priors", path.join(priorsDir(), `pronoun-${k}.json`)]]) {
    try { const r = JSON.parse(fs.readFileSync(file, "utf8")); if (r && r.forms && Object.keys(r.forms).length) { out = { register: r, origin, file }; break; } } catch { /* absent or unreadable: next */ }
  }
  cache.set(k, out); return out;
}
export const clearRegisterCache = () => cache.clear();

export function presenceOptionsFor(stem, dials = defaultPronounPresence()) {
  const k = stemKey(stem);
  if (k === "eng" || k === "en") return { ...dials };
  const r = registerFor(k);
  // NO UNMEASURED BINDING SHIPS: a register binds by default only if it carries the evaluation it was measured by (documents, answerable pronouns, precision, coverage, the random null's precision, and where the
  // results are written). A register from a treebank alone says which words are pronouns, not whether binding them is right; shipping it unmeasured is how English shipped at 0.55 precision. (README of pronoun-registers/.)
  const ev = r?.register?.evaluation;
  if (r && !(ev && ev.documents > 0 && Number.isFinite(ev.precision) && Number.isFinite(ev.coverage) && Number.isFinite(ev.nullPrecision) && typeof ev.resultsFile === "string"))
    return { gap: { gap: "pronoun_presence_unmeasured", stem: k, detail: `a pronoun register exists for ${k} (${r.origin}) but it carries no evaluation (documents, precision, coverage, nullPrecision, resultsFile): no pronoun was bound until it is measured on held-out gold or by the gold-free falsifier` } };
  if (!r) return { gap: { gap: "pronoun_presence_no_register", stem: k, detail: `no pronoun register for ${k || "this language"} (native/adapters/text/pronoun-registers/${k}.json or a pronoun-${k}.json prior): no pronoun was bound` } };
  return { ...dials, language: k, pronounClass: r.register, unspaced: UNSPACED_STEMS.has(k), registerOrigin: r.origin, ...(r.register.beings ? { beings: r.register.beings } : {}) };
}
