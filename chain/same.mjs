// same.mjs — ARE TWO PASSAGES THE SAME, FOR SOMEONE? Through the pharos from end to end: the story chain reads each text into the log; what people say about
// words goes into the same log; the asker is folded from it; the verdict is proposed, tested and landed in it. Nothing is wiped.
//   node chain/same.mjs <rundir> read <a.txt> <b.txt>                    both passages through the story chain (a fresh rundir)
//   node chain/same.mjs <rundir> hear <person> <textfile>                 a person's own sentences, read the same way
//   node chain/same.mjs <rundir> say <person> <key> [affirm|deny]         meaning:<word>:<giver>:<other> | stance:takes-dictionary | trusts:<name> | asks:which-one
//   node chain/same.mjs <rundir> judge <person>                           the verdict for them, with the tie ids they may accept or refuse
//   node chain/same.mjs <rundir> ask <person>                             the verdict and the next question that could change it
//   node chain/same.mjs <rundir> reply <person> yes|no|skip               their answer to the waiting question, then the next one
//   node chain/same.mjs <rundir> talk <person>                            the same, as a conversation: answer each question as it comes
// env: as story.mjs, and PENELOPE_HOME, JANUS_HOME, WORDNET_ZIP (WordNet 3.0), WIKTIONARY_READER, ENG_PRIORS (folder of the GUM codec; the dictionary's
// definitions are parsed with it: a second parser beside the reader's, a declared gap).
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SELF = fileURLToPath(import.meta.url), STORY = join(dirname(SELF), "story.mjs");
const NEED = ["ZENODOTUS", "JANUS_HOME", "PENELOPE_HOME", "PHAROS_REPO"];
const missing = NEED.filter((k) => !process.env[k]); if (missing.length) { console.error(`refused: set ${missing.join(", ")}`); process.exit(2); }
const [dirArg, verb, ...rest] = process.argv.slice(2);
const usage = () => { console.error("usage: node chain/same.mjs <rundir> read <a.txt> <b.txt> | hear <person> <file> | say <person> <key> [affirm|deny] | judge <person> | ask <person> | reply <person> yes|no|skip | talk <person>"); process.exit(2); };
if (!dirArg || !verb) usage();
const run = resolve(dirArg), dir = join(run, "log");
const story = (...a) => execFileSync(process.execPath, [...process.execArgv, STORY, run, ...a], { stdio: ["ignore", "ignore", "inherit"], env: process.env });
const load = (k, f) => import(pathToFileURL(join(process.env[k], f)).href);

if (verb === "read") {
  if (rest.length !== 2) usage();
  if (existsSync(dir) && readdirSync(dir).length) { console.error(`refused: ${dir} already holds a log; read starts from an empty one`); process.exit(2); }
  story("run", "source-a", rest[0]); story("add", "source-b", rest[1]);
  console.log(`read into ${dir}`); process.exit(0);
}
if (verb === "hear") { if (rest.length !== 2) usage(); story("add", rest[0], rest[1]); console.log(`heard ${rest[0]}`); process.exit(0); }

const P = await load("PHAROS_REPO", "lib/pharos.mjs"), { say, personOf } = await load("PENELOPE_HOME", "organs/asker.mjs");
const book = () => P.open("reading", { dir, writer: "penelope" });
if (verb === "say") { const [who, key, polarity = "affirm"] = rest; if (!who || !key) usage(); say(P, book(), who, key, polarity); console.log(`${who} ${polarity}s ${key}`); process.exit(0); }
if (!["judge", "ask", "reply", "talk"].includes(verb) || !rest[0]) usage();
const Q = await load("PENELOPE_HOME", "organs/questions.mjs");
if (verb === "reply") { if (!Q.REPLIES.includes(rest[1])) usage(); if (!Q.pending(P.entries(book()), rest[0])) { console.error(`refused: nothing is waiting for ${rest[0]}; ask first`); process.exit(2); } Q.reply(P, book(), rest[0], rest[1]); }

const { claimsOf, makeSameness, record } = await load("PENELOPE_HOME", "organs/sameness.mjs");
const { makeWordTies, wordnetTies } = await load("JANUS_HOME", "native/organs/word-ties.mjs");
const { loadGrammar } = await load("ZENODOTUS", "native/adapters/text/grammar-ud.js"), { localLexicon } = await load("ZENODOTUS", "native/adapters/text/wiktionary-pack.js"), { makeRelationDefs } = await load("ZENODOTUS", "native/organs/relation-defs.js");
const h = book(), A = claimsOf(P.entries(h), "source-a"), B = claimsOf(P.entries(h), "source-b");
const claims = [...A, ...B], uniq = (x) => [...new Set(x)];
const nouns = uniq(claims.flatMap((c) => [...c.roles.values()].map((r) => r.word))), verbs = uniq(claims.map((c) => c.pred));
const pairs = [["noun", nouns], ["verb", verbs]].flatMap(([pos, list]) => list.flatMap((a) => list.filter((b) => a < b).map((b) => [pos, a, b])));
// WordNet's answers for these words are kept in the log, so a verdict can be traced to them and is not looked up twice
const addr = "ties:wordnet-3.0", known = Object.assign({}, ...P.entries(h).filter((e) => e.kind === "word_ties").map((e) => e.body.ties));
const fresh = pairs.filter(([p, a, b]) => !known[`${p}|${a}|${b}`]);
if (fresh.length) {
  if (!P.hasKind(h, "word_ties")) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:word_ties", body: { name: "word_ties", cell: "DEF·Figure" } });
  const ties = wordnetTies(fresh); P.weave(h, { cell: "DEF·Figure", kind: "word_ties", addr, body: { giver: "WordNet 3.0 (Princeton)", ties } }); Object.assign(known, ties);
}
const grammar = await loadGrammar("eng", { priors: process.env.ENG_PRIORS ?? join(homedir(), ".fold/ud-codecs/eng-gum") }), lexicon = localLexicon("en");
const T = makeWordTies({ grammar, lexicon, wordnet: known });
await T.want(uniq([...nouns, ...verbs]));
let more = verbs; for (let d = 0; d < 2; d++) { more = uniq(more.flatMap((v) => T.defines(v, "verb"))); await T.want(more); }   // 2 steps of verb definitions: typed
const relations = makeRelationDefs((w) => { const g = T.glosses(w, "verb"); return g.length ? g : null; });
const S = makeSameness({ slot: T.slot, relate: (a, b) => relations.relate(a, b), rests: ["claims: the story chain's reader, as the log records it", "dictionary: English Wiktionary (local pack)", "WordNet 3.0 (Princeton)", "rules: penelope organs/sameness.mjs, declared"] });
const heard = [A, B];
// judge for them as the log now stands, and land that verdict in it
const land = () => {
  const entries = P.entries(h), asker = personOf(entries, rest[0]), verdict = S.judge(...heard, asker);
  const from = entries.filter((e) => ["meaning_choice", "clause", "word_ties"].includes(e.kind) && (!e.body.source || asker.trusted.includes(e.body.source) || ["source-a", "source-b"].includes(e.body.source))).map((e) => e.id);
  record(P, h, { id: "a~b", asker, verdict, from, upTo: entries.length });
  console.log(`for ${asker.who}: ${verdict.v}${verdict.conditions.length ? " (if)" : ""}`);
  return verdict;
};
const detail = (v) => { console.log(`  ${v.why}`); for (const n of v.notes) console.log(`  ${n}`); for (const c of v.conditions) console.log(`  if ${c}`); };
const put = (q) => console.log(`\n${q.body.ask}\n  ${q.body.ifYes === q.body.ifNo ? "either answer leaves more to ask" : `yes -> ${q.body.ifYes}    no -> ${q.body.ifNo}`}`);

if (verb === "judge") { const v = land(); detail(v); if (v.offered.length) console.log(`  ties they may accept or refuse:\n    ${v.offered.join("\n    ")}`); process.exit(0); }
if (verb === "ask" || verb === "reply") {
  const v = land(), { question } = Q.ask(P, h, S, ...heard, rest[0]);
  if (question) { put(question); console.log(`answer with: node chain/same.mjs ${dirArg} reply ${rest[0]} yes|no|skip`); } else { detail(v); console.log("nothing more to ask"); }
  process.exit(0);
}
// talk: one question at a time until none could change the answer
const { createInterface } = await import("node:readline");
const lines = createInterface({ input: process.stdin })[Symbol.asyncIterator]();
for (;;) {
  const v = land(), { question } = Q.ask(P, h, S, ...heard, rest[0]);
  if (!question) { detail(v); console.log("nothing more to ask"); break; }
  put(question);
  let word = null;
  while (word === null) { process.stdout.write("yes, no or skip> "); const n = await lines.next(); if (n.done) { console.log("\n(left waiting)"); process.exit(0); } const t = n.value.trim(); if (Q.REPLIES.includes(t)) word = t; }
  console.log(word); Q.reply(P, h, rest[0], word);
}
process.exit(0);
