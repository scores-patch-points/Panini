// every-words — A WORD THE DICTIONARY DEFINES AS "ALL" OR "EVERY" SPEAKS OF EVERY ONE, where its treebank never says so (tables/every-words.json, scripts/build-every-words.mjs).
// Whoever reasons from a reading knows "every dog" by one mark (PronType=Tot, on the word or on its determiner). The trees of Spanish or Latvian write it; no French, Danish, Finnish, Turkish, Romanian or Welsh tree does, and
// "Tous les chiens sont fidèles" was then said of some dogs, and no rule was drawn from it. What is done, for every language alike:
//   the mark   a word of the table read as a determiner, a pronoun or a describing word gets it, where it has no mark of its kind. In a language whose own trees never write this mark, one they filed under the nearest they had (Ind, Dem)
//              gets it too; where the trees do write it, what they gave stands. A mark that asks or points back (Rel, Int) always stands: Finnish "joka" is "which" far oftener than "every".
//   its place  read as describing the noun after it ("tous les chiens": an adjective in the French trees; "hvert barn": a pronoun hung on it in the Danish), it is that noun's determiner.
//   in a run   a word that is part of a longer one the dictionary holds ("tout le monde", everyone) is left: the whole run says it, not "every world".
// No word is typed here. The row says what it goes by (`everyBy`: the dictionary's own words), and the table names the dictionary's file by hash.
const low = (s) => String(s ?? "").normalize("NFC").toLowerCase(), base = (d) => String(d ?? "").split(":")[0], KIND = "PronType=", CLASSES = { DET: ["det", "pron", "adj"], PRON: ["pron", "det"], ADJ: ["adj", "det", "pron"] };
const markOf = (feats) => String(feats ?? "").split("|").find((x) => x.startsWith(KIND))?.slice(KIND.length) ?? null;
const put = (feats) => [...String(feats ?? "").split("|").filter((x) => x && x !== "_" && !x.startsWith(KIND)), `${KIND}Tot`].sort().join("|");
/** did its trees give the mark to any word of the table? (Romanian trees give it to "ambii", both, and never to "tot", all) */
const asked = new WeakMap();
export function writesEvery(lexicon, table) { const f = lexicon?.form; if (!f || !table) return false; if (!asked.has(f)) { let yes = false; for (const k in f) { const [lemma, feats] = String(f[k]).split("\t"); if (markOf(feats) === "Tot" && (Object.hasOwn(table, low(lemma)) || Object.hasOwn(table, low(k.split("|")[0])))) { yes = true; break; } } asked.set(f, yes); } return asked.get(f); }
/** everyWords(rows, { table: the language's entries, writes: do its trees write the mark }) -> the rows */
export function everyWords(rows, { table, writes = false }) {
  if (!table || !rows?.length) return rows;
  const at = (w) => (Object.hasOwn(table, w) ? table[w] : null), runs = new Set(), forms = rows.map((r) => low(r.form));
  for (let i = 0; i < rows.length; i++) for (let n = Math.min(5, rows.length - i); n > 1; n--) if (at(forms.slice(i, i + n).join(" "))) { for (let k = i; k < i + n; k++) runs.add(k); break; }
  let out = rows; rows.forEach((r, i) => {
    if (runs.has(i) || !Object.hasOwn(CLASSES, r.upos)) return; const e = at(low(r.lemma)) ?? at(forms[i]); if (!e || (e.alone && r.upos !== "PRON") || !e.as.some((p) => CLASSES[r.upos].includes(p))) return; // "everyone" stands by itself: it is no noun's determiner
    const had = markOf(r.feats); if (had !== null && (writes || !["Ind", "Dem"].includes(had))) return;
    const head = rows.find((x) => x.id === r.head), sets = !e.alone && ["amod", "nmod"].includes(base(r.deprel)) && r.id < r.head && ["NOUN", "PROPN", "PRON"].includes(head?.upos) && !rows.some((x) => x.head === r.id); if (r.upos === "ADJ" && !sets) return;
    if (out === rows) out = [...rows]; out[i] = { ...r, feats: put(r.feats), ...(sets ? { upos: "DET", deprel: "det" } : {}), everyBy: e.gloss };
  });
  return out;
}
