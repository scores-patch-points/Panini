// mode.mjs: COMMERCIAL OR NON-COMMERCIAL (the owner, 2026-12-29: things that are non-commercial may be published "as long as we have different modes that include it or don't include it").
// One switch, the same two words as chain/marked.mjs and as the log library (pharos lib/taint.mjs): env PHAROS_MODE, the one mode of a whole instance (PANINI_MODE is read when that is not set, for the
// reader used alone) = "noncommercial" (the default everywhere: nothing here is sold) or "commercial".
//   noncommercial   everything that may be read is read: the released tables, and the tables counted or learned from material under a non-commercial licence (tables/nc/, and any table
//                   whose header says noncommercial)
//   commercial      the non-commercial ones are left out, as if they were not there; what is then missing is a typed gap where the reader has one, never a silent other answer
// It governs TABLES in this repository. The learned files of a language (its codec) are not here: a codec learned from non-commercial trees is non-commercial whatever this says.
export const MODES = Object.freeze(["noncommercial", "commercial"]);
export function mode() { const m = process.env.PHAROS_MODE || process.env.PANINI_MODE || "noncommercial"; if (!MODES.includes(m)) throw new Error(`the mode is "${m}": it is "noncommercial" (the default) or "commercial"`); return m; }
export const nonCommercial = () => mode() === "noncommercial";

// THE FRUIT OF THE POISON TREE (the owner, 2026-12-29: "we need all of the downstream to be impacted by it through the poison tree. That's what the mode is for").
// A reading that rests on anything non-commercial is non-commercial, and says so with what it rested on: `noncommercial: [{ what, licence }]` on the reading and on its entries in the log. What
// rests on such an entry downstream (a clause, a tie, a belief) is worked out from the log by whoever reads it (pharos lib/taint.mjs), never from a list kept here.
/** isNonCommercial(licence): a licence tag that forbids commercial use (CC BY-NC…) */
export const isNonCommercial = (licence) => String(licence ?? "").startsWith("CC BY-NC");

// a treebank's licence, as the repo has it on record: the list of marked sources first (bank/SOURCES-treebanks.jsonl: every treebank registered, with the licence read from its own files), then
// the older inventory (bank/INVENTORY.tsv). One in neither is not guessed: what was learned from it has a licence "unread".
import { readFileSync } from "node:fs";
let _inv; export const treebankLicence = (tb) => { if (_inv === undefined) { _inv = new Map(); try { for (const l of readFileSync(new URL("../../bank/INVENTORY.tsv", import.meta.url), "utf8").split("\n").slice(1).filter(Boolean)) { const c = l.split("\t"); if (c.at(-1)) _inv.set(c[0], c.at(-1)); } } catch { /* no inventory here */ }
  try { for (const l of readFileSync(new URL("../../bank/SOURCES-treebanks.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean)) { const r = JSON.parse(l); if (r?.name && r.licence) _inv.set(r.name, r.licence); } } catch { /* no list of sources here */ } } return _inv.get(tb) ?? null; };
