// karaka-grc-markers — the declared Ancient Greek marker table: a preposition or subordinator carries its role; an unlisted one stays honestly unlisted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { karakaRows, markerTableFor } from "./karaka-total.mjs";

const row = (id, lemma, upos, head, deprel, feats = "") => ({ id, form: lemma, lemma, upos, head, deprel, feats });
const clause = (marker, kind, nounCase = "Dat") => karakaRows([row(1, "γίγνομαι", "VERB", 0, "root"), row(2, "πόλις", "NOUN", 1, kind === "case" ? "obl" : "advcl", `Case=${nounCase}`), row(3, marker, kind === "case" ? "ADP" : "SCONJ", 2, kind)], { stem: "grc" });
const roleOf = (rows) => rows.find((r) => r.id === 2);

test("the table is declared as a draft with its giver", () => { assert.match(markerTableFor("grc").giver, /DRAFT/); assert.equal(markerTableFor("grc").passiveAgent, "ὑπό"); });
test("a preposition carries place and source", () => { assert.equal(roleOf(clause("ἐν", "case")).panini, "adhikaraṇa"); assert.equal(roleOf(clause("ἀπό", "case", "Gen")).panini, "apādāna"); });
test("a subordinator carries purpose and condition", () => { assert.equal(roleOf(clause("ἵνα", "mark")).panini, "prayojana"); assert.equal(roleOf(clause("εἰ", "mark")).panini, "hetu"); });
test("a contested preposition reports its other sense", () => { assert.ok((roleOf(clause("ἐπί", "case")).karakaContested ?? []).includes("kāla")); });
test("a marker the table does not hold is said to be unlisted, never guessed", () => { assert.match(roleOf(clause("ἀμφί", "case")).karakaVia, /marker_unlisted/); });
test("Modern Greek does not borrow the Ancient Greek table", () => { assert.notEqual(markerTableFor("ell")?.giver, markerTableFor("grc").giver); });
