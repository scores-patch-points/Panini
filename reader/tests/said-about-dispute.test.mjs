// a dispute is a dispute of the doing to the asked thing; a heading names, it does not say. Sentences met live, beside ones that must still count. env: UD_CODECS (skips without).
import test from "node:test"; import assert from "node:assert"; import path from "node:path"; import fs from "node:fs";
import { loadModelFile, tokenize, analyse } from "../adapters/text/ud-parser.js";
import { readings, deniesDoing, putsBefore } from "../adapters/text/said-about.js";
const dir = process.env.UD_CODECS, here = dir && fs.existsSync(dir) ? fs.readdirSync(dir).find((x) => x.startsWith("ud-parser-eng-") && x.endsWith(".json.gz")) : null, f = here ? path.join(dir, here) : null;   // the English parser in use, whichever trees it was fitted on (until 2027-01-01 only one fitted on GUM was looked for, so with the parser we ship this never ran)
const have = !!f && fs.existsSync(f), model = have ? await loadModelFile(f) : null;
const rows = (t) => analyse(model, tokenize(t).map((x) => (typeof x === "string" ? x : x.form ?? x.text)));
const skip = have ? false : "set UD_CODECS";
test("a denial counts only when it is about the asked thing", { skip }, () => {
  assert.equal(deniesDoing(rows("Edvard Munch, who painted The Scream did not paint a volcano in the composition."), "paint", "scream", "munch"), false);
  for (const t of ["Columbus never discovered America.", "America was not discovered by Columbus."]) assert.equal(deniesDoing(rows(t), "discover", "america", "columbus"), true, t);
  assert.equal(deniesDoing(rows("Munch did not paint it."), "paint", "scream", "munch"), true);
});
test("'before them' counts only when it is done to or at the asked thing", { skip }, () => {
  assert.equal(putsBefore(rows("A lost play known as the Ur-Hamlet may have existed before Shakespeare's famous version."), "shakespeare", "hamlet"), false);
  for (const t of ["Leif Erikson reached America before Columbus.", "Indigenous peoples had lived in America long before Columbus."]) assert.equal(putsBefore(rows(t), "columbus", "america"), true, t);
});
test("a heading does not say who did it; a sentence does", { skip }, () => {
  const shape = { kind: "who", verb: "paint", words: ["scream"], head: "scream" };
  assert.ok(!readings(rows("Forsøk på en maleteknisk sammeligning = The Two Painted Versions of Scream."), shape).some((r) => r.level === "clause"));
  assert.ok(readings(rows("Edvard Munch painted The Scream in 1893."), shape).some((r) => r.level === "clause" && r.name === "Edvard Munch"));
});
