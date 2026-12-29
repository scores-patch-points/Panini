// mode.mjs: COMMERCIAL OR NON-COMMERCIAL (the owner, 2026-12-29: things that are non-commercial may be published "as long as we have different modes that include it or don't include it").
// One switch for the reader, the same two words as chain/marked.mjs: env PANINI_MODE = "noncommercial" (the default everywhere: nothing here is sold) or "commercial".
//   noncommercial   everything that may be read is read: the released tables, and the tables counted or learned from material under a non-commercial licence (tables/nc/, and any table
//                   whose header says noncommercial)
//   commercial      the non-commercial ones are left out, as if they were not there; what is then missing is a typed gap where the reader has one, never a silent other answer
// It governs TABLES in this repository. The learned files of a language (its codec) are not here: a codec learned from non-commercial trees is non-commercial whatever this says.
export const MODES = Object.freeze(["noncommercial", "commercial"]);
export function mode() { const m = process.env.PANINI_MODE || "noncommercial"; if (!MODES.includes(m)) throw new Error(`PANINI_MODE is "${m}": it is "noncommercial" (the default) or "commercial"`); return m; }
export const nonCommercial = () => mode() === "noncommercial";
