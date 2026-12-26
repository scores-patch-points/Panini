// eval/owed/states.mjs: what the trees say is there, for one doing: each slot "1" filled, "0" empty, "?" cannot tell (a code, not a mark of a sentence): a filled place with no name could be it, or this source never names it.
// Asked by the builder's rows and the marks, never by the reader.
import { SLOTS, TIES, tieOf } from "../../reader/adapters/text/owed.mjs"; import { baseOf } from "../roles/lib.mjs";
const passiveChild = (kids) => kids.some((c) => String(c.deprel ?? "").endsWith(":pass"));

/** `can`: { named: Set of slots this source ever names, passives: does it ever mark a passive }. Rows must be labelled (karakaRows). */
export function slotStates(rows, id, can) {
  const kids = rows.filter((r) => r.head === id && baseOf(r.deprel) !== "conj"), filled = new Set(kids.map((k) => k.karaka).filter(Boolean)), unnamed = kids.some((k) => k.panini === "kāraka");
  const has = (b) => kids.some((k) => baseOf(k.deprel) === b), pass = passiveChild(kids), voiceUnknown = !can.passives && (has("nsubj") || has("csubj")) && !has("obj");
  const slots = {};
  for (const s of SLOTS) {
    const core = s === "kartṛ" || s === "karman";
    slots[s] = core && voiceUnknown ? "?" : filled.has(s) ? "1" : !can.named.has(s) ? "?" : unnamed && (s === "kartṛ" ? pass || !filled.has(s) && !has("nsubj") && !has("csubj") : s !== "karman") ? "?" : "0";
  }
  const seen = new Set(kids.map(tieOf).filter(Boolean)), ties = Object.fromEntries(TIES.map((t) => [t, seen.has(t) ? "1" : "0"]));
  return { slots, ties };
}
