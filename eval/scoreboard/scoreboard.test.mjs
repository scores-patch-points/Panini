// scoreboard.test.mjs: the board's own parts, on made-up data in a temporary folder. No reader, no dictionary and no real tree is used here; the runs that need them are in eval/scoreboard/README.md.
//   node --test eval/scoreboard/scoreboard.test.mjs
import { test } from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { dealt } from "./deal.mjs"; import { FIELDS, MEASURES, draws, interval, pooled, share } from "./stats.mjs"; import { count, grown, recorded, totals, KINDS } from "./rules.mjs";
import { ROOT, CAP, FOLDS, locate, partOf, keyOf, listed, vaultKeys, usedKeys, tsv, sentencesOf, idsHash } from "./splits.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "board-")), node = (file, args, env = {}) => spawnSync(process.execPath, [path.join(HERE, file), ...args], { encoding: "utf8", env: { ...process.env, ...env } });

test("a dealt table holds the same numbers in other places, by seed, and nothing else changes", () => {
  const t = { schema: "X@1", languages: { aaa: { prior: { N: 0.5, V: 0.3, A: 0.2 }, sorts: { noun: { N: 0.9, V: 0.06, A: 0.04 } }, weights: [0.1, 0.2, 0.3, 0.4], from: "made up" }, bbb: { prior: { N: 0.7, V: 0.2, A: 0.1 }, weights: [1, 2, 3, 4], from: "made up" } } };
  const a = dealt(t, 7), b = dealt(t, 7), c = dealt(t, 8, { only: ["aaa"] }); assert.deepEqual(a.table, b.table, "one seed, one table"); assert.ok(a.moved > 0);
  for (const s of ["aaa", "bbb"]) { assert.deepEqual(Object.keys(a.table.languages[s].prior), Object.keys(t.languages[s].prior)); assert.deepEqual([...Object.values(a.table.languages[s].prior)].sort(), [...Object.values(t.languages[s].prior)].sort()); assert.deepEqual([...a.table.languages[s].weights].sort(), [...t.languages[s].weights].sort()); assert.equal(a.table.languages[s].from, "made up"); }
  assert.deepEqual(c.table.languages.bbb, t.languages.bbb, "a language not named is left as it was"); assert.equal(a.table.schema, "X@1"); assert.equal(dealt({ languages: { aaa: { n: 1, from: "x" } } }, 7).moved, 0, "one number cannot be dealt");
});

const rec = (stem, per) => { const counts = Object.fromEntries(FIELDS.map((f, i) => [f, per.reduce((n, r) => n + r[i], 0)])); return { stem, ids: "same", counts, per }; };
const row = (o) => FIELDS.map((f) => o[f] ?? 0);
test("two runs are compared on the same sentences drawn again by seed: better, the same, and worse are told apart", () => {
  const base = rec("aaa", Array.from({ length: 200 }, (_, i) => row({ sentences: 1, words: 10, upos: i % 2 ? 9 : 6, root: 1, rootOK: i % 3 ? 1 : 0 }))), better = rec("aaa", base.per.map((r, i) => row({ sentences: 1, words: 10, upos: i % 2 ? 10 : 8, root: 1, rootOK: i % 3 ? 1 : 0 }))), worse = rec("aaa", base.per.map((r, i) => row({ sentences: 1, words: 10, upos: i % 2 ? 8 : 5, root: 1, rootOK: i % 3 ? 1 : 0 })));
  const C = MEASURES.findIndex((m) => m[0] === "class"), D = MEASURES.findIndex((m) => m[0] === "doing"), up = interval([draws(base, better)], C, { lower: 0.01 }), down = interval([draws(base, worse)], C), same = interval([draws(base, base)], C), doing = interval([draws(base, better)], D);
  assert.ok(up.lo > 0 && up.bound > 0, "a gain on every sentence has its lower bound above zero"); assert.ok(down.hi < 0, "a loss on every sentence is shown worse"); assert.ok(same.lo === 0 && same.hi === 0, "the same run is neither"); assert.ok(!(doing.hi < 0) && !(doing.lo > 0), "an untouched measure is neither");
  assert.equal(interval([draws(base, better)], MEASURES.findIndex((m) => m[0] === "denial")), null, "a measure with no cases has no interval");
  assert.deepEqual(draws(base, better), draws(base, better), "same seed, same draws"); assert.throws(() => draws(base, { ...better, ids: "other" }), /same sentences/);
  assert.equal(share(pooled([base, better]).upos ? pooled([base, better]) : {}, MEASURES[C]), (base.counts.upos + better.counts.upos) / 4000);
});

test("the rule counter: a typed language comparison, a capital test, a typed mark and a typed script are each counted, and a count that grew is named", () => {
  const mk = (name, body) => { const d = path.join(tmp, name); fs.mkdirSync(path.join(d, "reader/tests"), { recursive: true }); fs.writeFileSync(path.join(d, "reader/a.js"), body); fs.writeFileSync(path.join(d, "reader/tests/a.test.mjs"), 'if (stem === "eng") {}\n'); return d; };
  const code = tsv(path.join(ROOT, "bank/SPLITS.tsv"))[1][0], clean = mk("clean", "export const f = (x) => x;\n"), bad = mk("bad", `export const f = (stem, w) => stem === "${code}" || w[0] === w[0].toUpperCase() || w === "?" || /\\p{Script=Han}/u.test(w);\n`);
  assert.equal(count(clean).size, 0, "tests are left out, and clean code counts nothing"); const c = count(bad).get("reader/a.js"); assert.deepEqual(c, { language: 1, capital: 1, mark: 1, script: 1 });
  const g = grown(count(clean), count(bad)); assert.equal(g.length, 4); assert.deepEqual(g.map((x) => x.kind).sort(), [...KINDS].sort()); assert.equal(grown(count(bad), count(bad)).length, 0); assert.equal(grown(count(bad), count(clean)).length, 0, "a count may fall");
});
test("THE RATCHET: no file of this checkout's reader holds more of any kind than RULES.tsv records", () => {
  const g = grown(recorded(), count(ROOT)); assert.deepEqual(g, [], g.map((x) => `${x.file}: ${x.kind} ${x.was} to ${x.now}`).join("; ")); assert.ok(recorded().size > 0); const t = totals(recorded()); for (const k of KINDS) assert.ok(Number.isInteger(t[k]));
});

const sent = (id, w) => `# sent_id = ${id}\n# text = ${w} .\n1\t${w}\t${w}\tNOUN\t_\t_\t0\troot\t_\t_\n2\t.\t.\tPUNCT\t_\t_\t1\tpunct\t_\t_\n`, file = (n, tag) => Array.from({ length: n }, (_, i) => sent(`${tag}${i}`, `${tag}w${i}`)).join("\n") + "\n";
const store = path.join(tmp, "ud"), bankOf = (name, files) => { const d = path.join(store, name); fs.mkdirSync(d, { recursive: true }); for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(d, f), t); return d; };
test("the four parts of a treebank, by one rule: fit and select never touch the held-out file; the vault and the folds share out what is fresh; held-out parts are closed without a claim", () => {
  bankOf("UD_Made-Three", { "m-ud-train.conllu": file(40, "tr"), "m-ud-dev.conllu": file(12, "dv"), "m-ud-test.conllu": file(CAP + 400, "te") }); bankOf("UD_Made-One", { "o-ud-test.conllu": file(50, "on") });
  const was = { ...process.env }; process.env.UD_TREEBANKS = store; delete process.env.BOARD_CLAIM; delete process.env.VAULT_OPEN;
  try { const three = locate({ treebank: "UD_Made-Three", file: "m-ud-train.conllu" }), one = locate({ treebank: "UD_Made-One", file: "o-ud-test.conllu" }), none = new Set();
    assert.equal(three.rule, "the whole test file"); assert.equal(one.rule, "every tenth sentence (index mod 10 = 9)"); assert.ok(locate({ treebank: "UD_Not-Here" }).gap); assert.ok(locate({}).gap);
    const fit = partOf("xxx", "fit", three), sel = partOf("xxx", "select", three); assert.equal(fit.sentences.length, 40); assert.equal(sel.sentences.length, 12); assert.ok(sel.sentences.every((s) => s.sid.startsWith("dv"))); assert.deepEqual(partOf("xxx", "select", three).sentences.map((s) => s.sid), sel.sentences.map((s) => s.sid), "the same draw twice");
    const f1 = partOf("yyy", "fit", one), s1 = partOf("yyy", "select", one); assert.ok(f1.sentences.every((s) => s.index % 10 < 8) && f1.sentences.length === 40); assert.ok(s1.sentences.every((s) => s.index % 10 === 8) && s1.sentences.length === 5);
    assert.throws(() => partOf("xxx", "confirm-A", three), /held out/); assert.throws(() => partOf("xxx", "fold-0", three, { used: none }), /held out/); assert.throws(() => partOf("xxx", "vault", three, { used: none }), /the vault is closed/); assert.throws(() => partOf("xxx", "nonsense", three, { used: none }), /no such split/);
    process.env.BOARD_CLAIM = "a test of the lists"; const conf = partOf("xxx", "confirm-A", three), fresh = partOf("xxx", "fresh", three, { used: none }), v = partOf("xxx", "vault-keys", three, { used: none }), folds = Array.from({ length: FOLDS }, (_, k) => partOf("xxx", `fold-${k}`, three, { used: none }).sentences);
    assert.equal(conf.sentences.length, CAP); assert.equal(fresh.sentences.length, 400); const inConf = new Set(conf.sentences.map((s) => s.sid)); assert.ok(fresh.sentences.every((s) => !inConf.has(s.sid)), "fresh holds nothing of confirm-A");
    assert.equal(v.keys.length + folds.reduce((n, f) => n + f.length, 0), 400, "the vault and the folds share out what is fresh"); const all = new Set([...v.ids, ...folds.flat().map((s) => s.sid)]); assert.equal(all.size, 400, "and no sentence is in two");
    assert.ok(v.keys.length > 90 && v.keys.length < 180, `about a third is vaulted (${v.keys.length} of 400)`); assert.ok(folds.every((f) => f.length > 20), "five folds, none empty");
    const oneUsed = fresh.sentences[0], used = new Set([keyOf(oneUsed.sid, oneUsed.text)]); assert.equal(partOf("xxx", "fresh", three, { used }).sentences.length, 399, "a sentence earlier work has read is not fresh");
    assert.equal(partOf("yyy", "confirm-A", one).sentences.length, 5, "a one-file treebank: its held-out tenth"); assert.equal(idsHash(sel.sentences), idsHash(partOf("xxx", "select", three).sentences));
  } finally { for (const k of ["UD_TREEBANKS", "BOARD_CLAIM", "VAULT_OPEN"]) { if (was[k] == null) delete process.env[k]; else process.env[k] = was[k]; } }
});
test("the lists on file: ten parts a language, the vault's rows add up, every row is counts and hashes", () => {
  const L = listed(), rows = tsv(path.join(ROOT, "bank/SPLITS.tsv")).slice(1), V = tsv(path.join(ROOT, "bank/VAULT.tsv")).slice(1); assert.ok(L.size >= 83, `${L.size} languages listed`);
  for (const [stem, p] of L) { assert.deepEqual(Object.keys(p).sort(), ["confirm-A", "fit", "fold-0", "fold-1", "fold-2", "fold-3", "fold-4", "fresh", "select", "vault"], stem); assert.ok(p.select.sentences <= CAP && p["confirm-A"].sentences <= CAP, stem); assert.equal(p.fresh.sentences, p.vault.sentences + [0, 1, 2, 3, 4].reduce((n, k) => n + p[`fold-${k}`].sentences, 0), `${stem}: fresh is the vault and the folds`); assert.ok(!p.fit.file.endsWith("-ud-test.conllu") || p.fit.rule === "index mod 10 under 8", `${stem}: fit is never a whole test file`); }
  assert.equal(rows.reduce((n, r) => n + (r[2] === "vault" ? +r[5] : 0), 0), V.length, "every vault sentence has its row"); assert.ok(rows.every((r) => r.length === 7 && r[6].length === 64 && Number.isInteger(+r[5]))); assert.ok(V.every((r) => r.length === 2 && r[1].length === 12)); assert.equal(vaultKeys().size, new Set(V.map((r) => r[1])).size);
  const used = usedKeys(); assert.ok(used.size > 0); assert.ok([...vaultKeys()].every((k) => !used.has(k)), "nothing earlier work has read is in the vault");
});
test("the scout's own CoNLL-U reading: words cut out of one written word carry its range, and empty nodes are left out", () => {
  const s = sentencesOf("# sent_id = a\n# text = don't go\n1-2\tdon't\t_\t_\t_\t_\t_\t_\t_\t_\n1\tdo\tdo\tAUX\t_\tMood=Imp\t3\taux\t_\t_\n2\tn't\tnot\tPART\t_\tPolarity=Neg\t3\tadvmod\t_\t_\n3\tgo\tgo\tVERB\t_\t_\t0\troot\t_\t_\n3.1\tx\tx\tX\t_\t_\t_\t_\t_\t_\n\n# only a comment\n")[0];
  assert.equal(s.words.length, 3); assert.equal(s.words[0].range.form, "don't"); assert.equal(s.words[1].k, 1); assert.equal(s.words[2].range, null); assert.deepEqual(s.words[1].feats, ["Polarity=Neg"]);
});

test("the doors refuse: a claim that has read its held-out part, a vault with no person, a gate asked to judge on held-out text, a score without the dictionary", () => {
  const spent = path.join(tmp, "SPENT.tsv"); fs.writeFileSync(spent, "claim\tsplit\nmine\tconfirm-A\n");
  const c = node("confirm.mjs", ["--claim=mine", "--cand=.", "--priors=a,b", `--out=${path.join(tmp, "c")}`, `--spent=${spent}`]); assert.equal(c.status, 1); assert.match(c.stderr, /already read confirm-A/); assert.equal(fs.readFileSync(spent, "utf8").split("\n").filter(Boolean).length, 2, "a refused claim is not written twice");
  assert.equal(node("confirm.mjs", ["--claim=x", "--cand=.", "--priors=a,b", `--out=${path.join(tmp, "c")}`, `--spent=${spent}`, "--split=select"]).status, 2, "select is not a part to confirm on");
  const other = node("confirm.mjs", ["--claim=another-name", "--cand=.", "--priors=a,b", `--out=${path.join(tmp, "c")}`, `--spent=${spent}`]); assert.equal(other.status, 1); assert.match(other.stderr, /confirm-A is spent: it was read by mine/, "a part is spent for every claim, not for the one that read it");
  const a = node("audit.mjs", ["--claim=x"], { VAULT_OPEN: "" }); assert.equal(a.status, 1); assert.match(a.stderr, /the vault is closed/); assert.equal(node("audit.mjs", ["--claim=x", "--base=.", "--cand=.", "--priors=a,b", "--out=o"], { VAULT_OPEN: "x" }).status, 1, "a claim with no person named does not open it");
  const g = node("gate.mjs", ["--claim=x", "--base=.", "--cand=.", "--target=class", "--priors=a,b", "--split=confirm-A", `--tries=${path.join(tmp, "T.tsv")}`]); assert.equal(g.status, 2); assert.match(g.stderr, /judges on select/);
  assert.equal(node("gate.mjs", ["--claim=x", "--base=.", "--cand=.", "--target=nonsense", "--priors=a,b"]).status, 2); assert.equal(node("gate.mjs", ["--claim=x"]).status, 2);
  const s = node("score.mjs", ["--split=select", "--priors=a", `--out=${path.join(tmp, "s")}`], { HL_DOOR: "" }); assert.equal(s.status, 2); assert.match(s.stderr, /HL_DOOR is not handed in/);
});
test("the gate refuses a planted language comparison before it scores anything, and writes the try down", () => {
  const mk = (name, body) => { const d = path.join(tmp, name); fs.mkdirSync(path.join(d, "reader"), { recursive: true }); fs.writeFileSync(path.join(d, "reader/b.js"), body); return d; }, code = tsv(path.join(ROOT, "bank/SPLITS.tsv"))[1][0];
  const base = mk("gate-base", "export const f = (x) => x;\n"), cand = mk("gate-cand", `export const f = (x, stem) => (stem === "${code}" ? x : x);\n`), tries = path.join(tmp, "TRIES.tsv"), out = path.join(tmp, "gate-out");
  const g = node("gate.mjs", ["--claim=planted-comparison", `--base=${base}`, `--cand=${cand}`, "--target=class", "--priors=a,b", `--tries=${tries}`, `--out=${out}`]); assert.equal(g.status, 1, g.stderr);
  const v = JSON.parse(fs.readFileSync(path.join(out, "VERDICT.json"), "utf8")); assert.equal(v.taken, false); assert.deepEqual(v.failed, ["rules"]); assert.match(v.rules.rules.why[0], /reader\/b\.js: language 0 to 1/); assert.ok(!fs.existsSync(path.join(out, "cand-published")), "nothing was scored");
  assert.deepEqual(tsv(tries).slice(1), [["planted-comparison", "select", "class", "refused", "rules"]]);
});
test("the gate takes a table only with the recipe that gives it: no recipe, a recipe that gives another entry, and a recipe that fails are each refused before anything is scored", () => {
  const mk = (name, entry) => { const d = path.join(tmp, name); fs.mkdirSync(path.join(d, "reader"), { recursive: true }); fs.mkdirSync(path.join(d, "tables"), { recursive: true }); fs.writeFileSync(path.join(d, "reader/c.js"), "export const f = (x) => x;\n"); fs.writeFileSync(path.join(d, "tables/t.json"), JSON.stringify({ languages: { aaa: entry, bbb: { n: [9, 8, 7] } } }) + "\n"); return d; };
  const base = mk("recipe-base", { n: [1, 2, 3] }), cand = mk("recipe-cand", { n: [3, 1, 2] }), run = (claim, more) => { const out = path.join(tmp, `out-${claim}`), g = node("gate.mjs", [`--claim=${claim}`, `--base=${base}`, `--cand=${cand}`, "--target=class", "--priors=a,b", "--table=tables/t.json", "--touched=aaa", `--tries=${path.join(tmp, `${claim}.tsv`)}`, `--out=${out}`, ...more]); return { g, v: JSON.parse(fs.readFileSync(path.join(out, "VERDICT.json"), "utf8")), out }; };
  const none = run("no-recipe", []); assert.equal(none.g.status, 1); assert.deepEqual(none.v.failed, ["recipe"]); assert.match(none.v.rules.recipe.why[0], /no recipe was handed in/);
  const writes = (entry) => `--recipe=node -e 'const fs=require("fs"),t=JSON.parse(fs.readFileSync("tables/t.json","utf8"));if(t.languages.aaa!==undefined)process.exit(7);t.languages.aaa=${JSON.stringify(entry)};fs.writeFileSync("tables/t.json",JSON.stringify(t))'`;
  const other = run("other-entry", [writes({ n: [1, 2, 3] })]); assert.equal(other.g.status, 1, other.g.stderr); assert.deepEqual(other.v.failed, ["recipe"]); assert.match(other.v.rules.recipe.why[0], /not what the recipe gives: aaa/); assert.ok(!fs.existsSync(path.join(other.out, "cand-published")), "nothing was scored");
  const fails = run("recipe-fails", ["--recipe=exit 3"]); assert.equal(fails.g.status, 1); assert.match(fails.v.rules.recipe.why[0], /the recipe failed/);
  const gaveNone = run("recipe-gives-none", ["--recipe=true"]); assert.equal(gaveNone.g.status, 1); assert.match(gaveNone.v.rules.recipe.why[0], /the recipe gave no entry/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(cand, "tables/t.json"), "utf8")).languages.aaa.n.join(), "3,1,2", "the candidate itself is never written to");
});
