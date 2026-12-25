// codec-is-enough.test.mjs: a language whose codec is held and whose word-class prior is not filed is a known language (the-fold/prior-source.mjs posFromCodec, language-grammar.js stemOf).
// Read from the priors on this machine; skipped where none holds such a codec.
import { test } from "node:test"; import assert from "node:assert/strict";
import { priorNames, priorJson, posFromCodec, codecOf } from "../the-fold/prior-source.mjs"; import { stemOf, availableStems } from "../the-fold/language-grammar.js"; import { priorsFor } from "../the-fold/read-core.mjs";
const names = priorNames(), codecs = [...new Set(names.filter((f) => f.startsWith("ud-parser-") && f.endsWith(".json.gz")).map((f) => f.split("-")[2]))], bare = codecs.filter((s) => !names.includes(`pos-${s}.json`)), filed = codecs.filter((s) => names.includes(`pos-${s}.json`));
const skip = bare.length ? false : "no codec without a filed word-class prior is on this machine";
test("such a language has a stem, and a word-class prior read off its codec that says so", { skip }, () => {
  for (const s of bare) { assert.equal(stemOf(s), s); assert.ok(availableStems().includes(s)); const p = posFromCodec(s); assert.equal(p.schema, "POSPrior@1"); assert.equal(p.provenance.fromCodec, codecOf(s)); assert.ok(Object.keys(p.forms).length > 0);
    for (const c of Object.values(p.forms).slice(0, 50)) for (const v of Object.values(c)) assert.equal(v, 1);
    const pr = priorsFor(s); assert.ok(pr.posPrior); assert.ok(pr.gaps.some((g) => g.gap === "pos_prior_from_codec" && g.detail.includes(codecOf(s)))); assert.ok(!pr.gaps.some((g) => g.gap === "no_pos_prior")); }
});
test("a language with a filed prior reads the filed one, and a stem with neither is still unknown", { skip: filed.length ? false : "no filed prior here" }, () => {
  const s = filed[0]; assert.equal(priorsFor(s).posPrior.provenance?.fromCodec, undefined); assert.ok(priorJson(`pos-${s}.json`)); assert.equal(stemOf("zzq"), null); assert.equal(posFromCodec("zzq"), null);
});
