// An asking pronoun is marked with what it asks after (reading.js asksAfter, grammar-packs.js `asks`).
import test from "node:test";
import assert from "node:assert/strict";
import { rowsOfFor } from "../reading.js";

const eng = await rowsOfFor("eng");
const animacy = (text) => eng.rowsOf(text).filter((r) => String(r.feats).includes("PronType=Int")).map((r) => String(r.feats).split("|").find((f) => f.startsWith("Animacy="))?.slice(8) ?? null);

test("who asks after a person, what after what is not one", { skip: eng.gap ?? false }, () => {
  assert.deepEqual(animacy("Who is a baker ?"), ["Hum"]);
  assert.deepEqual(animacy("What is a lantern ?"), ["Nhum"]);
});
