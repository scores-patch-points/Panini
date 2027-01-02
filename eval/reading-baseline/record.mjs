#!/usr/bin/env node
// eval/reading-baseline/record.mjs — the sha256 of every reading-critical file held here, so a reading change cannot land silently.
//   node eval/reading-baseline/record.mjs --note "why the reading changed and what was measured"
// The measured scores are BASELINE.json's `metrics` (they came here with the front door, stage 2): a change that moves them records the new numbers in the same commit.
// Data the reader reads from the library is hashed by the library's own baseline (Zenodotus eval/reading-baseline).
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".."); const FILE = path.join(ROOT, "eval/reading-baseline/BASELINE.json");
export const READING_FILES = [
  "reader/the-fold/language-grammar.js",
  "reader/the-fold/language-names.js",
  "reader/the-fold/language-names.data.js",
  "reader/the-fold/prior-source.mjs",
  "reader/priors-shipped/frame-san.json",
  "reader/adapters/text/karaka-total.mjs",
  "tables/noun-places-eng.json.gz", // the English nouns that are a kind of place (scripts/build-noun-places.py): with the verb's class, a plain object that is a place left
  "reader/priors-shipped/language-aliases.json",
  "reader/priors-shipped/truecase-eng.json",
  "reader/adapters/text/panini-roles.mjs",
  "reader/priors-shipped/noun-class-en.json",
  "reader/reading.js",
  "reader/kernel/entry-of.js", // how every table is asked about a word of the text
  "reader/kernel/universal-grammar.js", // the table that places every UD mark on a cube cell; eot-rich.js reads it on every read (a placement change is a reading change)
  "reader/kernel/cube.js", // CELL_OF_GRAMMAR: the measured placements universal-grammar.js starts from
  "reader/kernel/eot-rich.js", // puts every row into EOT with its cube address
  "reader/organs/pieces.js", // what a word never met may be, for the second reading
  "reader/organs/givers.js", // who gives a claim: the ladder written on every read (w.givers)
  "reader/organs/carry-givers.js",
  "reader/adapters/text/word-links.js", // whom a pointing word may point at, every candidate with its belief (w.wordLinks)
  "reader/adapters/text/word-sorts.js", // what sort each word is, the dictionary and the rest of the text weighed beside the tagger
  "tables/word-sorts.json", // what it weighs with
  "reader/adapters/text/spans.js", "reader/adapters/text/ud-tokenize.js", // where a text is cut into sentences, and a sentence into words
  "tables/number-parts.json", // whether "10 000" is one word, as each language's trees write it (ud-tokenize.js numbersStayWhole)
  "tables/predicate-witness.json", // what the trees count about predicates: a statement left with no verb is read once more (ud-parser.js tagSaid)
  "tables/short-sayings.json", // what the trees count about agreement, joined verbs and a copula's subject (ud-parser.js subjectAgreement, joinedForm, copulaAlone)
  "tables/nc/fused-mood.json", // how often a finite verb with a pronoun written onto its end is a command (ud-parser.js fusedMood)
  "reader/adapters/text/quote-frames.js", "reader/adapters/text/speech-frames.js", // whose words a saved row stands in: the quotation carried across sentences, and what a verb of saying reports (reading.js readSentences)
  "tables/helper-mood.json", // the helpers that never write a mood: the predicate they carry says so on its row (ud-parser.js helperMoods)
  "tables/understood-subject.json", // where the trees' enhanced layer puts the subject a predicate does not say (ud-parser.js understoodSubjects)
  "reader/adapters/text/whom.js", // whom a third-person word is on, each with its belief (w.whom)
  "reader/adapters/text/voices.js", // the records it stands on
  "reader/adapters/text/talk.js",
  "tables/whom.json", // what it learned
  "tables/lean-by-definition.json", // the kind of a noun the lessons never met, from its own definition (scripts/whom/lean-by-definition.mjs)
  "reader/the-fold/passage-language.js", "tables/language-vouch.json", // the language of a passage, vouched by the dictionary at a counted floor (scripts/build-language-vouch.mjs)
  "tables/word-links.json", // the weights it reads with
  "reader/organs/givers-summary.js", // what the log holds of the giver ladder // the quotation's speaker as a possibility, added to that ladder
  "reader/organs/second-reading.js", // a second reading kept beside the first
  "reader/adapters/text/grammar-packs.js", // each language's closed classes
  "tables/ud-first-person.json.gz",
  "tables/saying-verbs-eng.json", // the verbs a loosely hung clause needs to count as someone's words (English); counted over permitted texts only (tables/saying-verbs-eng.sources.tsv)
  "tables/cue-record.json", // the measured record of each cue for naming a speaker // the words that are the speaker, per language
  "tables/ud-attributors.json.gz", // the words that mark a claim as reported, per language
  "reader/the-fold/pharos-gate.mjs",
  "reader/the-fold/fold-door.mjs",
  "reader/the-fold/pharos-fold.mjs",
  "reader/the-fold/fold-coref.mjs",
  "reader/the-fold/fold-names.mjs",
  "reader/the-fold/pharos-reading.mjs",
  "reader/the-fold/reading-pack.mjs",
  "reader/the-fold/read-process.mjs",
  "reader/the-fold/read-core.mjs",
  "reader/adapters/text/one-name.js", // whether two neighbouring words are one name: the sentence's roles
  "reader/adapters/text/dictionary-words.js", // a word the treebank never saw is looked up before it is guessed at
  "reader/adapters/text/pronouns.js",
  "reader/adapters/text/pronoun-registers.js",
  "reader/adapters/text/pronoun-presence-chosen.js",
  "reader/adapters/text/non-personal.js",
  "reader/adapters/text/name-prior.js",
  "reader/adapters/text/case-marked-clauses.js",
  "reader/adapters/text/greek-seam.js",
  "reader/adapters/text/language-competency.js",
  "reader/adapters/text/gender-from-corpus.js",
  "reader/adapters/text/name-convention.js",
  "reader/adapters/text/role-collapse.js",
  "reader/adapters/text/recase.mjs",
  "reader/adapters/text/language-gate.mjs",
  "reader/adapters/text/gender-chain.js",
  "reader/adapters/text/gender-of-words.js",
  "reader/adapters/text/speakers.js",
  "reader/adapters/text/panini-doc.mjs",
  "reader/adapters/text/panini-wikt.mjs",
  "reader/organs/source.js", // ran on a quoted-speech read (V8 coverage, 2026-12-21); added so a change cannot land silently
  "reader/organs/cast.js", // same
  "reader/organs/asserted.js", // same
  "reader/adapters/text/heard-nominals.js", // same
  "reader/adapters/text/wikidata-name-giver.js", // same
  "reader/adapters/text/negators.mjs", // which words deny, and where a denial lands: settled in the front door for every parser
  "reader/adapters/text/verb-forms.mjs", // a past form filed under another verb
  "reader/adapters/text/wiktionary-pack.js", // the dictionary the denials are asked of
  "scripts/rows-from.mjs", // Stanza, as the front door calls it
  "reader/adapters/text/carried-denial.mjs", // a denial with no denying word, proposed
  "tables/denial-direction.json", // the direction smell uses for it
  // 2026-12-23: these decide a reading too and were not watched, so a change to them landed silently
  "reader/the-fold/composed-codec.mjs", // which languages a sentence is read in, and by which grammars
  "reader/the-fold/codec-trail.mjs", // the language mix that runs through the text
  "reader/the-fold/language-loop.mjs", // what a word costs in each language
  "reader/the-fold/codec-regions.mjs",
  "reader/adapters/text/ud-parser.js", // the parser, one grammar or several
  "reader/adapters/text/grammar-ud.js",
  "reader/adapters/text/every-words.js", // a word the dictionary defines as all or every, where its trees never mark it so
  "tables/every-words.json", // and those words
  "reader/adapters/text/asking-words.js", // an asking word the trees left unmarked, by the dictionary's own definition of it
  "tables/asking-words.json",
  "tables/markers-by-gloss.json", // the slot a case word names by its own definition
  "reader/organs/hypergraph.js", // who did what to whom
  "reader/organs/wikt-slim.js", // what the dictionary answers
  "reader/spoke.mjs" // what Panini writes to an instance's hub
];
export const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, f))).digest("hex");
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const i = process.argv.indexOf("--note"); const note = i > 0 ? process.argv[i + 1] : null; if (!note) { console.error('a note is required: --note "why the reading changed"'); process.exit(2); }
  const b = JSON.parse(fs.readFileSync(FILE, "utf8")); const before = b.files ?? {}; b.files = Object.fromEntries(READING_FILES.map((f) => [f, sha(f)])); b.recorded = new Date().toISOString().slice(0, 10);
  const changed = READING_FILES.filter((f) => before[f] !== b.files[f]); fs.writeFileSync(FILE, JSON.stringify(b, null, 1) + "\n");
  fs.appendFileSync(path.join(ROOT, "eval/reading-baseline/CHANGES.md"), `\n## ${b.recorded}: ${note}\nfiles changed since the last record: ${changed.length ? changed.join(", ") : "(none)"}\n`);
  console.log(`recorded ${READING_FILES.length} files, ${changed.length} changed; note appended to CHANGES.md`);
}
