// adapters/text/one-name.js — ARE TWO NEIGHBOURING WORDS ONE NAME? The sentence's own roles answer (2026-12-22).
//
// The caseless tier (heard-nominals.js) joined any two likely names that stood side by side twice, asking only a word list. In "The Call of the Wild" that made three beings of one dog: Buck,
// "Buck whined", "Buck trotted". The parse had it right every time: Buck is the doer (kartṛ) of whined. The closed set of karaka-total.mjs already tells the two cases apart: `samāsa` (part of one
// word or name) and `samānādhikaraṇa` (the same referent, another description) join two words into one; every other relation holds two things apart, and so does no relation at all.
//
// oneNameFrom(rowsOf, sentences) -> (a, b, sentence numbers) -> true | false | null. Each sentence that holds the pair is one voice; more for than against is one name; null = no sentence could be asked
// (no parse, or the pair is not found in the rows). No word list, no language named.
const JOINS = new Set(["samāsa", "samānādhikaraṇa"]);
/** rows with their place in the sentence; a row whose form is not written there (a split clitic) has none */
function placed(rows, low) { let from = 0; const out = []; for (const r of rows) { const f = String(r.form ?? "").toLowerCase(), at = f ? low.indexOf(f, from) : -1; if (at < 0) continue; out.push({ r, at, end: at + f.length }); from = at + f.length; } return out; }
/** what one sentence says of one standing of the pair: true, false, or null when its words are not in the rows */
function says(rows, low, a, b) {
  const P = placed(rows, low); let yes = 0, no = 0;
  for (let i = low.indexOf(a); i >= 0; i = low.indexOf(a, i + 1)) {
    const gap = low.slice(i + a.length).match(/^\s*/u)[0].length, j = i + a.length + gap; if (!low.startsWith(b, j)) continue;
    if (P.some((x) => x.at <= i && x.end >= j + b.length)) { yes++; continue; }   // the parser read both as one word
    const A = P.filter((x) => x.at < i + a.length && x.end > i), B = P.filter((x) => x.at < j + b.length && x.end > j); if (!A.length || !B.length) continue;
    const link = (from, to) => from.some((x) => JOINS.has(x.r.panini) && to.some((y) => String(y.r.id) === String(x.r.head)));
    if (link(A, B) || link(B, A) || A.some((x) => B.some((y) => JOINS.has(x.r.panini) && JOINS.has(y.r.panini) && String(x.r.head) === String(y.r.head)))) yes++; else no++;
  }
  return yes + no ? yes > no : null;
}
export function oneNameFrom(rowsOf, sentences) {
  if (typeof rowsOf !== "function") return null;
  return (a, b, numbers) => { let yes = 0, no = 0; for (const n of numbers) { const t = String(sentences[n]?.text ?? sentences[n] ?? ""), rows = t ? rowsOf(t) : null; if (!Array.isArray(rows) || !rows.length) continue; const v = says(rows, t.toLowerCase(), a, b); if (v === true) yes++; else if (v === false) no++; } return yes + no ? yes > no : null; };
}

// WHERE EACH STANDS IN THE CUBE (operator·grain, kernel/cube.js). Declared, never derived.
export const CELLS = Object.freeze({ oneNameFrom: "CON·Figure" });
