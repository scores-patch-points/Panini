#!/usr/bin/env node
// eval/owed/rows.mjs: every doing of a language's sentences, as the reader sees its key and as the trees say what is filled. Writes one line a doing; the word is kept only in this local file.
//   node eval/owed/rows.mjs <fit|select|fold-N> <out dir> [--cap=3000] [--languages=a,b]
// fit is asked of scripts/fitting-trees.mjs (which refuses a licence that is not allowed); the other parts of eval/scoreboard/splits.mjs. The read is the scoreboard's: the reader's parse with the dictionary weighing each word.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { fileURLToPath, pathToFileURL } from "node:url";
import { locate, partOf, stemsIn } from "../scoreboard/splits.mjs"; import { fittingTrees } from "../../scripts/fitting-trees.mjs"; import { align, rng, shuffle, sha, isPass, attr } from "../roles/lib.mjs";
import { blocksOf } from "./blocks.mjs"; import { karakaRows } from "../../reader/adapters/text/karaka-total.mjs"; import { doingKey, isDoing, SLOTS, TIES } from "../../reader/adapters/text/owed.mjs"; import { slotStates } from "./states.mjs";
const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), imp = (f) => import(pathToFileURL(path.join(HOME, f)).href);
const [split, OUT, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.map((a) => a.slice(2).split("="))), CAP = +(opt.cap ?? 3000), ONLY = (opt.languages ?? "").split(",").filter(Boolean);
if (!split || !OUT) { console.error("usage: rows.mjs <fit|select|fold-N> <out dir> [--cap=] [--languages=]"); process.exit(2); }
if (!process.env.HL_DOOR) { console.error("HL_DOOR is not handed in: a read without the dictionary is not made"); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });
const R = await imp("reader/reading.js"), WS = await imp("reader/adapters/text/word-sorts.js"), SP = await imp("reader/adapters/text/spans.js");
const kidsMap = (rows) => { const m = new Map(); for (const r of rows) (m.get(r.head) ?? m.set(r.head, []).get(r.head)).push(r); return (id) => m.get(id) ?? []; };
// the heads whose subject the trees mark as meant and not written (an empty node tied to them as subject)
const unwritten = (b) => new Set(b.split("\n").filter((l) => l && l[0] !== "#").map((l) => l.split("\t")).filter((c) => c[0].includes(".")).flatMap((c) => String(c[8]).split("|").filter((x) => x.split(":")[1] === "nsubj").map((x) => +x.split(":")[0])));
for (const stem of stemsIn(process.env.KHORA_PRIORS_DIR).filter((s) => !ONLY.length || ONLY.includes(s))) {
  const outF = path.join(OUT, `${stem}.jsonl.gz`); if (fs.existsSync(outF)) continue; const t0 = Date.now(), say = (x) => console.log(`${stem}\t${x}`);
  let p; try { p = await R.rowsOfWithPaniniRoles(stem); } catch (e) { say(`no codec: ${e.message}`.slice(0, 120)); continue; } if (!p?.rowsOf || p.gap) { say(`gap ${p?.gap}`.slice(0, 120)); continue; }
  const loc = locate(p.grammar?.model?.meta ?? {}); if (loc.gap) { say(loc.gap); continue; }
  let B; try { if (split === "fit") { const F = fittingTrees(loc.dir); B = blocksOf(F.fit); if (B.length > CAP) B = shuffle(B, rng(`20261225-voids:fit:${stem}`)).slice(0, CAP); }
    else { const part = partOf(stem, split, loc), want = new Set(part.sentences.map((s) => `${s.sid}\n${s.text}`)); B = blocksOf(fs.readFileSync(path.join(loc.dir, part.file), "utf8")).filter((x) => want.has(`${x.s.id}\n${x.s.text.trim()}`)); } } catch (e) { say(`refused: ${e.message}`.slice(0, 160)); continue; }
  const lex = R.lexiconFor(stem), lines = []; let sent = 0, treeDoings = 0, matched = 0, bad = null;
  const read = async (text) => { let sorts = null; if (lex) { const from = lex.log?.length ?? 0, cut = SP.splitSentences(text).map((x) => x.text); sorts = await WS.sortsReader(p.grammar.model, cut.map(p.formsOf), { stem, lexicon: lex }); const g = (lex.log ?? []).slice(from).find((x) => x.gap); if (g) throw Object.assign(new Error(`dictionary unanswered: ${g.gap}`), { dictionary: true }); if (lex.log) lex.log.length = 0; } const rows = p.rowsOf(text, sorts ? { sorts } : {}); return Array.isArray(rows) ? rows : []; };
  // what this source can name at all is known only after all of it is read: a first pass over the trees
  const trees = B.map((x) => karakaRows(x.s.rows, { stem })), can = { named: new Set(trees.flatMap((T) => T.map((r) => r.karaka).filter(Boolean))), passives: trees.some((T) => T.some((r) => isPass(r.deprel))) }, canSee = { named: new Set(SLOTS), passives: true };
  for (let i = 0; i < B.length; i++) { const { s, b } = B[i], T = trees[i]; let rr; try { rr = await read(s.text); } catch (e) { if (e.dictionary) { bad = e.message; break; } continue; } sent++;
    const al = align(s, rr), tk = kidsMap(T), rk = kidsMap(rr), un = unwritten(b);
    for (const g of T) { if (!isDoing(g)) continue; treeDoings++; const r = al.get(g.id); if (!isDoing(r)) continue; matched++;
      const st = slotStates(T, g.id, can), se = slotStates(rr, r.id, canSee), key = doingKey(r, rk(r.id)), tkey = doingKey(g, tk(g.id)), pack = (o, L) => L.map((x) => o[x]).join("");
      lines.push(JSON.stringify({ s: sha(`${s.id}\n${s.text}`).slice(0, 10), i: g.id, w: key.word, f: key.form, c: key.coarse, same: +(tkey.word === key.word) + 2 * +(tkey.form === key.form), t: pack(st.slots, SLOTS), x: pack(st.ties, TIES), rt: pack(se.slots, SLOTS), rx: pack(se.ties, TIES), up: isDoing(T.find((q) => q.id === g.head)) ? pack(slotStates(T, g.head, can).slots, SLOTS) : "",   // up: what is filled of the doing it hangs on
       
        fin: attr(g.feats, "VerbForm") === "Fin" ? 1 : 0, pm: `${attr(g.feats, "Person")}|${attr(g.feats, "Number")}|${attr(g.feats, "Mood")}`, un: un.has(g.id) ? 1 : 0, pass: tk(g.id).some((k) => isPass(k.deprel)) ? 1 : 0, ag: tk(g.id).some((k) => k.deprel === "obl:agent") ? 1 : 0 })); } }
  if (bad) { say(`stopped: ${bad}`); continue; }
  fs.writeFileSync(outF, zlib.gzipSync(lines.join("\n") + "\n")); fs.writeFileSync(path.join(OUT, `${stem}.meta.json`), JSON.stringify({ stem, split, treebank: loc.tb, sentences: sent, treeDoings, matched, named: [...can.named], passives: can.passives, dictionary: !!lex }) + "\n");
  say(`${sent} sentences, ${matched} of ${treeDoings} doings, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
process.exit(0);
