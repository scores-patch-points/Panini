// adapters/text/asking-order.js: DOES THE ORDER SAY THAT A SAYING ASKS (2026-12-29). "Was the invoice paid on Friday" typed with no mark was set down as something told: the reader saw the finite helper stand before
// its subject and passed nothing on. Whether that order asks is a language's own habit (it does in English and German; in Welsh every plain statement stands so), so it is counted for each language from its trees
// (tables/asking-order.json, scripts/build-asking-order.mjs) and only the count is handed on. What the saying is for is not decided here.
// Read off UD's marks only: no word, no capital and no closing mark. TYPED GAPS: a language with no count; a question with nothing on it but a rising voice; an order where something else stands first.
import { readFileSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const base = (r) => String(r?.deprel ?? "").split(":")[0], feat = (r, k) => String(r?.feats ?? "").split("|").find((x) => x.startsWith(`${k}=`))?.slice(k.length + 1) ?? null;
const LEADS = new Set(["PUNCT", "CCONJ", "INTJ", "SYM"]), SUBJECT = new Set(["nsubj", "csubj", "expl"]), UNFINITE = new Set(["Inf", "Part", "Ger", "Conv", "Gdv", "Vnoun", "Sup"]);
/** the class of the main clause's finite verb or helper where the clause's subject stands after it: "AUX" | "VERB" where it opens the saying, "AUX+" | "VERB+" where something else stands first ("So , can rabbits …",
 *  "Heute ist Maria …"), each counted apart since a language may ask by the one and tell by the other; null where the subject comes first, or there is none */
export function openingOrder(rows) {
  const root = rows.find((r) => Number(r.head) === 0); if (!root) return null; const K = rows.filter((r) => Number(r.head) === Number(root.id));
  const finite = (r) => (r.upos === "AUX" || r.upos === "VERB") && !UNFINITE.has(feat(r, "VerbForm")) && feat(r, "Mood") !== "Imp";
  const v = K.find((r) => ["aux", "cop"].includes(base(r)) && finite(r)) ?? (finite(root) ? root : null); if (!v) return null;
  const S = K.filter((r) => SUBJECT.has(base(r))); if (!S.length || !S.every((r) => Number(r.id) > Number(v.id))) return null;
  return v.upos + (rows.find((r) => !LEADS.has(r.upos))?.id === v.id ? "" : "+");
}
/** a word that asks by itself: the saying already carries its own sign */
export const asksByWord = (rows) => rows.some((r) => feat(r, "PronType")?.split(",").includes("Int") || feat(r, "PartType") === "Int");
/** the count for this order in this language -> { order, asks, of } or null: nothing is said where the order is not there or was not counted twenty times */
export function askingOrder(rows, counts) { const order = openingOrder(rows), c = order && !asksByWord(rows) ? counts?.[order] : null; return c && c[1] >= 20 ? { order, asks: c[0], of: c[1] } : null; }
let table; const languages = () => (table ??= (() => { const dir = process.env.FOLD_FEATCTX_DIR ?? fileURLToPath(new URL("../../../tables", import.meta.url)); try { return JSON.parse(readFileSync(path.join(dir, "asking-order.json"), "utf8")).languages; } catch { return {}; } })());
/** the counts of one language (ISO 639-3), or null: that language's order is not counted, and nothing is said of it */
export const orderCounts = (stem) => languages()[stem]?.order ?? null;
