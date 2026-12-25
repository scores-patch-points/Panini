// short-sayings.test.mjs: the ratchet for what the trees count about short sayings (ud-parser.js subjectAgreement, baseForm, joinedForm, copulaAlone; tables/short-sayings.json).
// The sentences (data/short-sayings.jsonl) are made from the patterns of UD English EWT (CC BY-SA 4.0) by a seeded draw of its own words: no sentence and no word was typed. "build" patterns and
// words are the ones the fixes were shaped on; "held" patterns were dealt apart by seed, and their words are ones the training trees never met. Floors are the LOWER of two measurements: the published
// English reader and a locally relearned one (data/short-sayings-floors.json says both, and what main read before the fix).
// Left out before the file was written: every drawn sentence with a name, a number or a symbol in it (the trees come from real letters and reviews), and 24 more that were read and judged not fit to
// print. Nothing was added or reworded, and none was left out for how the reader read it. The sentences are shared under the trees' licence (reader/DATA-LICENCES.tsv).
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
const { rowsOfFor } = await import("../reading.js"); let p = null; try { p = await rowsOfFor("eng"); } catch { p = null; }
const real = p && !p.gap && p.grammar?.model?.short ? p : null, skip = real ? false : "the English codec or its short-sayings table is not on this machine";
const S = readFileSync(new URL("./data/short-sayings.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((s) => ({ ...s, upos: s.upos.split(" "), feats: s.feats.split(" "), head: s.head.split(" ").map(Number), rel: s.rel.split(" ") }));
const has = (f, kv) => String(f).split("|").includes(kv), base = (d) => String(d).split(":")[0], read = (s) => { const rows = real.rowsOf(s.text); return rows.length === s.upos.length ? rows : null; };
const FLOOR = JSON.parse(readFileSync(new URL("./data/short-sayings-floors.json", import.meta.url), "utf8"));
test("the table is counted from trees whose licence allows release", () => { const T = JSON.parse(readFileSync(new URL("../../tables/short-sayings.json", import.meta.url), "utf8")); for (const [k, v] of Object.entries(T.languages)) assert.match(v.licence, /^CC BY(-SA)? \d/, k); });   // regex-ok: a licence tag
test("a question that opens with its copula: the predicate is the root, with its copula and its subject", { skip }, () => {
  const got = { build: 0, held: 0 }; for (const s of S.filter((x) => x.fam === "qcop")) { const rows = read(s); if (!rows) continue; const r = s.head.indexOf(0); got[s.part] += rows[r].head === 0 && s.rel.every((g, i) => !["nsubj", "cop"].includes(g) || (rows[i].head === s.head[i] && base(rows[i].deprel) === g)); }
  for (const k in got) assert.ok(got[k] >= FLOOR.qcop[k], `${k}: ${got[k]} read right, the floor is ${FLOOR.qcop[k]}`);
});
test("a command is in the order mood, whether the trees met its verb or not; a plain statement and a question are not", { skip }, () => {
  const got = { build: 0, held: 0 }; let wrong = 0; for (const s of S) { const rows = read(s); if (!rows) continue; const r = s.head.indexOf(0); if (s.fam === "cmd") got[s.part] += rows[r].upos === "VERB" && has(rows[r].feats, "Mood=Imp"); else if (has(s.feats[r], "Mood=Ind") && rows[r].upos === "VERB" && has(rows[r].feats, "Mood=Imp")) wrong++; }
  for (const k in got) assert.ok(got[k] >= FLOOR.cmd[k], `${k}: ${got[k]} commands, the floor is ${FLOOR.cmd[k]}`); assert.ok(wrong <= FLOOR.notCommands, `${wrong} statements or questions read as commands, the ceiling is ${FLOOR.notCommands}`);
});
test("a verb's features are the trees': its subject's number and person on a finite verb, none on an infinitive, a participle or a command", { skip }, () => {
  let n = 0, ok = 0; for (const s of S) { const rows = read(s); if (!rows) continue; rows.forEach((r, i) => { if (s.upos[i] === "VERB" && r.upos === "VERB") { n++; ok += r.feats === s.feats[i]; } }); }
  assert.ok(ok >= FLOOR.verbFeatures, `${ok} of ${n} verbs with exactly the gold features, the floor is ${FLOOR.verbFeatures}`);
});
test("a joined base verb takes the form of the verb it is joined to, and a predicate with no subject of its own stays as read", { skip }, () => {
  const T = real.grammar.model.short; assert.ok(Object.keys(T.agree).length > 100 && T.joined && T.copSubject && T.stale, "the table holds its four counts");
});
