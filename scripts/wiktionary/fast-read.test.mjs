// The lines are the shapes Wiktionary's own pages have for a meaning with an explanation beside it.
import test from "node:test"; import assert from "node:assert/strict"; import { readGloss, readPage } from "./fast-read.mjs";
test("an explanation in brackets stays in brackets, so where the meaning ends is not lost", () => {
  assert.deepEqual(readGloss("{{lb|de|transitive}} to [[drink]] {{gloss|to drink liquids (in bottles, glasses) by mouth}}"), { text: "to drink (to drink liquids (in bottles, glasses) by mouth)", tags: ["transitive"], of: null, gaps: 0, unread: [] });
  assert.equal(readGloss("[[before]] {{gl|earlier than}}").text, "before (earlier than)"); assert.equal(readGloss("[[dog]] {{gloss|}}").text, "dog"); assert.equal(readGloss("{{n-g|Used to ask}}").text, "Used to ask");
});
test("a meaning borrowed from the English word's own page is that word, and says it was not all read", () => {
  const g = readGloss("{{tcl|es|dog|id=animal}}"); assert.equal(g.text, "dog"); assert.equal(g.gaps, 1);
  assert.deepEqual(readPage("perro", "==Spanish==\n===Noun===\n{{es-noun}}\n# {{tcl|es|dog|id=animal}}\n")[0].s, [{ g: ["dog"], gaps: 1 }]);
});
