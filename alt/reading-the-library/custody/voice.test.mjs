import test from "node:test";
import assert from "node:assert/strict";
import { voicesOf, voiceAt } from "./voice.mjs";

const who = (text, needle, opts = {}) => voiceAt(voicesOf(text, opts), text.indexOf(needle), text.indexOf(needle) + needle.length);
const header = { author: "Reyes, Ana, 1864-1903" };
// the reader's rows for one sentence whose subject is the author, by name
const named = (text, needle) => ({ offset: text.indexOf(needle), word: [{ form: "Reyes", upos: "PROPN", deprel: "nsubj" }] });

const book = ["LIFE", "", "Reyes was born in a small town.", "Reyes was arrested in the autumn.", "He wrote back: \"to tell a man to be quiet is to ask him to starve.\"", "", "=THE LETTERS=", "", "=By ANA REYES=", "", "You shall love the river more than the road."].join("\n");
const read = { sentences: [named(book, "Reyes was born"), named(book, "Reyes was arrested")] };

test("a section that narrates the author by name is not the author's", () => {
  assert.equal(who(book, "Reyes was born", { header, read }).voice, "other");
});
test("under the author's byline, it is the author's", () => {
  const a = who(book, "You shall love the river", { header, read });
  assert.equal(a.voice, "own");
  assert.match(a.sense, /byline/);
});
test("a sentence-length quotation inside somebody else's part is not that writer's", () => {
  assert.equal(who(book, "to tell a man to be quiet", { header, read }).voice, "quoted");
});
test("with no rows from the reader, the sense that needs them abstains", () => {
  assert.equal(who(book, "Reyes was born", { header }).presumed, true);
});
test("'by sun or water' is not a byline", () => {
  const t = "THE REBUKE\n\nby sun or water.\n\nWe fed them when they came.";
  assert.equal(who(t, "We fed them", { header }).sense, "presumed from the author line");
});

const talk = ["Interview", "", "Mel: How was the storm for you?", "Ana: It took the roof.", "Mel: And the water?", "Ana: That came later, up to the door.", "Mel: Were you alone?", "Ana: My mother was with me. [laughs]", "Mel: So you stayed in the house the whole night?", "Ana: We did."].join("\n");
const both = { author: "Mel Hunter (Interviewer); Ana Reyes (Interviewee)" };
test("the interviewee's turns are theirs and the interviewer's are not, though both are on the author line", () => {
  assert.equal(who(talk, "It took the roof", { header: both }).voice, "own");
  assert.deepEqual([who(talk, "And the water?", { header: both }).voice, who(talk, "And the water?", { header: both }).name], ["other", "Mel"]);
});
test("a sentence that starts on the last word of somebody else's turn belongs to whoever says most of it", () => {
  const parts = voicesOf(talk, { header: both }), a = talk.indexOf("[laughs]"), b = talk.indexOf("Ana: We did.");
  assert.equal(voiceAt(parts, a, b).name, "Mel");
});
test("turns marked by a declared name alone on a line", () => {
  const t = "Name of Interviewee – Ana Reyes\nName of Interviewer – Mel Hunter\n\nMel Hunter\nWhat did you grow?\nAna Reyes\nCocoa, mostly.";
  assert.equal(who(t, "What did you grow", {}).voice, "other");
  assert.equal(who(t, "Cocoa, mostly", {}).voice, "own");
});

test("the file's header and a corpus's notes are nobody's words", () => {
  const t = "---\ntitle: x\n---\n# This is transcript text from a corpus.\n# Its licence is noncommercial.\n\nI was thirty two then.";
  assert.equal(who(t, "title: x").voice, "nobody");
  assert.equal(who(t, "Its licence").voice, "nobody");
  assert.deepEqual([who(t, "I was thirty two", { speakerCode: "DCB_se3_ag3_f_01" }).voice, who(t, "I was thirty two", { speakerCode: "DCB_se3_ag3_f_01" }).name], ["own", "DCB_se3_ag3_f_01"]);
});
test("a byline in the file's title names the writer when the header names nobody", () => {
  assert.equal(who("Somebody founded the party in 1912.", "Somebody founded", { header: { title: "The Founder by Chris Saunders" } }).name, "Chris Saunders");
});
test("no author, no byline, no turns: it does not guess", () => {
  assert.equal(who("It is not enough to say that they sold out.", "It is not enough").voice, "unknown");
});
