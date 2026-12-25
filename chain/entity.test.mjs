// chain/entity.test.mjs — the entity chain, END TO END on a throwaway log: planted rows (as a UD codec gives them) through khora, janus and penelope by `chain/entity.mjs read`,
// each stage its own process. It checks what the chain must do whatever the weights say: every mention is lent to a referent, the same word again is one line that says it is
// janus's proposal, each pointing word carries all its shares, a second hold adds nothing, and a telling moves one word. It does not check which referent a word is given:
// that is the table's, measured elsewhere. SKIPPED, with the need named, where the other parts were not handed in (KHORA_HOME, JANUS_HOME, PENELOPE_HOME, PHAROS_REPO).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";
const NEED = ["KHORA_HOME", "JANUS_HOME", "PENELOPE_HOME", "PHAROS_REPO"], missing = NEED.filter((k) => !process.env[k]);
const old = !missing.length && !fs.existsSync(path.join(process.env.PENELOPE_HOME, "organs/entity.mjs")), skip = missing.length ? `not handed in: ${missing.join(", ")}` : old ? "the Penelope handed in does not hold organs/entity.mjs yet" : false;
const CHAIN = fileURLToPath(new URL("./entity.mjs", import.meta.url)), env = { ...process.env }; delete env.PHAROS; delete env.PHAROS_MEMBERS; delete env.PANINI_WORD_LINKS;
const run = (dir, ...a) => execFileSync(process.execPath, [CHAIN, dir, ...a], { encoding: "utf8", env, stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l));
const row = (id, form, lemma, upos, feats, head, deprel) => ({ id, form, lemma, upos, feats, head, deprel });
// three planted sentences: someone gives someone a thing; a pointing word smiles; the second someone keeps a pointing word
const ROWS = [
  [row(1, "Mina", "Mina", "PROPN", "Number=Sing", 2, "nsubj"), row(2, "gave", "give", "VERB", "Mood=Ind|Number=Sing|Person=3|Tense=Past|VerbForm=Fin", 0, "root"), row(3, "a", "a", "DET", "Definite=Ind|PronType=Art", 4, "det"), row(4, "book", "book", "NOUN", "Number=Sing", 2, "obj"), row(5, "to", "to", "ADP", "_", 6, "case"), row(6, "Jonathan", "Jonathan", "PROPN", "Number=Sing", 2, "obl")],
  [row(1, "She", "she", "PRON", "Case=Nom|Gender=Fem|Number=Sing|Person=3|PronType=Prs", 2, "nsubj"), row(2, "smiled", "smile", "VERB", "Mood=Ind|Number=Sing|Person=3|Tense=Past|VerbForm=Fin", 0, "root")],
  [row(1, "Jonathan", "Jonathan", "PROPN", "Number=Sing", 2, "nsubj"), row(2, "kept", "keep", "VERB", "Mood=Ind|Number=Sing|Person=3|Tense=Past|VerbForm=Fin", 0, "root"), row(3, "it", "it", "PRON", "Case=Acc|Gender=Neut|Number=Sing|Person=3|PronType=Prs", 2, "obj")],
];
test("planted rows to referents on one log: lent, weighed, rebuilt, told", { skip }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "entity-chain-")), dir = path.join(tmp, "log"), file = path.join(tmp, "rows.json"); fs.writeFileSync(file, JSON.stringify(ROWS));
  try {
    execFileSync(process.execPath, [CHAIN, dir, "read", "a planted text", file], { env, stdio: "ignore" });
    const P = await import(pathToFileURL(path.join(process.env.PHAROS_REPO, "lib/pharos.mjs")).href), { entitiesIn, layerIn } = await import(pathToFileURL(path.join(process.env.PENELOPE_HOME, "organs/entity.mjs")).href);
    const h = P.open("reading", { dir, writer: "panini" }), doc = P.entries(h).find((e) => e.kind === "observation").body.doc, L = layerIn(P, h, doc), E = entitiesIn(P, h, doc), at = (s, t) => `sha256:${doc}#s${s}t${t}:written`;
    assert.equal(L.mentions.length, 6); for (const m of L.mentions) assert.ok(E.loans.has(m.place), "every mention is lent to a referent");
    const again = E.loans.get(at(2, 1)); assert.deepEqual([again.basis, again.janus, again.referent], ["same-word", "proposed", E.loans.get(at(0, 6)).referent]);
    assert.deepEqual([...E.beliefs.keys()].sort(), [at(1, 1), at(2, 3)].sort(), "the pointing words are the ones janus offered for");
    for (const b of E.beliefs.values()) { assert.ok(["held", "open"].includes(b.standing)); assert.ok(Math.abs(b.possible.reduce((s, x) => s + x.share, 0) + b.nothing + b.unplaced - 1) < 1e-9); assert.match(b.weights.table, /^[0-9a-f]{64}$/); } // regex-ok: a hash
    assert.deepEqual(run(dir, "hold").at(-1).added, { beliefs: 0, entities: 0, loans: 0 }, "a second hold adds nothing");
    const told = run(dir, "tell", at(1, 1), E.loans.get(at(0, 6)).referent, "a", "reader").at(-1); assert.equal(told.told, 1);
    const after = entitiesIn(P, P.open("reading", { dir, writer: "panini" }), doc); assert.deepEqual([after.loans.get(at(1, 1)).basis, after.loans.get(at(1, 1)).referent], ["told", E.loans.get(at(0, 6)).referent]);
    assert.ok(execFileSync(process.execPath, [CHAIN, dir, "show"], { encoding: "utf8", env, stdio: ["ignore", "pipe", "ignore"] }).includes(`document ${doc}`));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
});
