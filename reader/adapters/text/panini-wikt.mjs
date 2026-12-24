// panini-wikt.mjs — the Wiktionary fallback for the Pāṇini role labeller's noun class (panini-roles.mjs).
//
// WordNet (noun-class-en.json) does not know every noun. For a noun it misses, the local English Wiktionary (the slim pack, the same one the hyperlexicon reads: wiktionary-pack.js
// finds it, wikt-slim.js opens it) is asked: the first noun sense's gloss is READ BY THE READER (rows from the parser, never a pattern on the gloss text), the gloss's head noun is
// the root row of that parse, and the head's class is the WordNet class of that word. A "form of" sense follows its target (two steps at most). "bondholder: The registered owner of a bond"
// -> owner -> person; "yesterday: The day immediately before today" -> day -> time. What cannot be decided is left unknown (the labeller then abstains where it needs the class).
// The Wiktionary text is CC BY-SA 4.0; nothing is written or learned. A pack that is not on this machine is a typed gap (`no_wiktionary_pack`), never a silent degrade.
import fs from "node:fs";
import { openSlim } from "../../organs/wikt-slim.js";
import { packPath } from "./wiktionary-pack.js";

export const PANINI_WIKT_GIVER = "English Wiktionary slim pack (CC BY-SA 4.0), glosses read by the khora parser; head noun class from WordNet 3.0";

// ONE DICTIONARY A PROCESS (2026-12-23): opening it takes a tenth of a second and some 50 MB, and what it remembers of what was asked is held until the process ends. It was opened three times for every text read.
const OPENED = new Map();
const opened = (p) => { const s = fs.statSync(p), k = `${p}|${s.size}|${s.mtimeMs}`; if (!OPENED.has(k)) OPENED.set(k, openSlim(p)); return OPENED.get(k); };

/** nounFallback({ rowsOf, nounClassOf }) -> { fn(word) -> class|undefined, gap, snapshot }. rowsOf(text) -> parse rows (the canonical reader); nounClassOf(lemma) -> WordNet class|undefined. */
export function wiktionaryNounFallback({ rowsOf, nounClassOf, pack = null } = {}) {
  const p = pack ?? packPath();
  if (!p || !fs.existsSync(p)) return { fn: null, gap: { gap: "no_wiktionary_pack", detail: "no English Wiktionary slim pack on this machine; install it with the library's scripts/wiktionary/fetch-wiktionary-slim.mjs (into ~/.cache/live_priors/wiktionary) or set WIKTIONARY_PACK" } };
  let dict; try { dict = opened(p); } catch (e) { return { fn: null, gap: { gap: "wiktionary_pack_unreadable", detail: String(e?.message ?? e).slice(0, 100) } }; }
  const memo = new Map();
  const headOf = (gloss) => {
    let rows; try { rows = rowsOf(gloss); } catch { return null; }
    if (!Array.isArray(rows)) return null;
    const root = rows.find((r) => String(r.deprel).split(":")[0] === "root");
    if (!root || (root.upos !== "NOUN" && root.upos !== "PROPN")) return null;
    return String(root.lemma || root.form).toLowerCase();
  };
  const classOf = (word, depth) => {
    const es = (dict.entries("en", word) ?? []).filter((e) => e.pos === "noun");
    for (const e of es) for (const s of e.senses ?? []) {
      const target = s.form_of?.[0]?.word;
      if (target && depth < 2) { const c = classOf(target, depth + 1); if (c) return c; continue; }
      const g = s.glosses?.[s.glosses.length - 1];
      if (!g) continue;
      const h = headOf(g), c = h ? nounClassOf(h) : undefined;
      if (c) return c;
    }
    return undefined;
  };
  const fn = (word) => { if (memo.has(word)) return memo.get(word); const c = classOf(word, 0) ?? classOf(word.toLowerCase(), 0); memo.set(word, c); return c; };
  return { fn, gap: null, snapshot: dict.snapshot ?? null };
}
