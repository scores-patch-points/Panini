// THE ROLE DECIDES THE CLASS (ud-parser.js subjectByRole): a question opening with its helper keeps only a reading that gives it a subject.
import test from "node:test";
import assert from "node:assert/strict";
import { rowsOfWithPaniniRoles } from "../reading.js";
import { analyse } from "../adapters/text/ud-parser.js";

const p = await rowsOfWithPaniniRoles("eng"), model = p?.grammar?.model;
const role = (s, word) => { const rows = analyse(model, s.split(" ")), x = rows.find((r) => r.form === word); return { rel: String(x.deprel).split(":")[0], under: rows[x.head - 1]?.form ?? "ROOT" }; };

test("a name in a yes-or-no question is the subject, however it is written", { skip: !model && "no English codec was handed in" }, () => {
  for (const [s, w, of] of [["Is Milo a cat ?", "Milo", "cat"], ["is milo a cat ?", "milo", "cat"], ["Is Kit a bird ?", "Kit", "bird"], ["Is it a cat ?", "it", "cat"], ["Is Milo tired ?", "Milo", "tired"]])
    assert.deepEqual(role(s, w), { rel: "nsubj", under: of }, s);
});

test("a sentence that does not open with its helper is left as it was read", { skip: !model && "no English codec was handed in" }, () => {
  assert.equal(role("Milo is a cat .", "Milo").rel, "nsubj");
  assert.deepEqual(role("Is my cat tired ?", "my"), { rel: "nmod", under: "cat" });
});

test("a helper with nobody to help, before the copula, is read as the subject; a command is left alone", { skip: !model && "no English codec was handed in" }, () => {
  for (const [s, w, of] of [["Will is a baker .", "Will", "baker"], ["May is a nurse .", "May", "nurse"]]) assert.deepEqual(role(s, w), { rel: "nsubj", under: of }, s);
  assert.notEqual(role("Please be brief !", "Please").rel, "nsubj");
});

test("the -s form is no verb of a question that opens with its helper", { skip: !model && "no English codec was handed in" }, () => {
  const rows = analyse(model, "Are they goats ?".split(" "));
  assert.equal(rows[2].upos, "NOUN"); assert.equal(rows[2].lemma, "goat"); assert.equal(analyse(model, "Does Pip run ?".split(" "))[2].upos, "VERB");
});
