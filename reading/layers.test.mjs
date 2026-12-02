// layers.test.mjs — needs ZENODOTUS, FOLD_FEATCTX_DIR, KHORA_PRIORS_DIR; skips, saying so, without them.   node --test reading/layers.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
const need = ["ZENODOTUS", "FOLD_FEATCTX_DIR", "KHORA_PRIORS_DIR"].filter((k) => !process.env[k]);
test("one read laid out by layer, gaps named", { skip: need.length ? `set ${need.join(", ")}` : false }, async () => {
  const { readLayers, summary } = await import("./layers.mjs");
  const r = await readLayers("The dogs were chased by the man who lives here. He did not catch them.", { language: "eng" });
  assert.equal(r.sentences.length, 2); assert.equal(r.layerCountOpen, true);
  const [a] = r.sentences;
  assert.ok(a.clause.some((c) => c.relation === "relative"), "the relative clause is its own clause");
  assert.ok(a.phrase.some((p) => p.text === "The dogs"));
  assert.equal(a.roles.find((x) => x.id === 2).panini, "karman", "the passive subject is the thing done to");
  assert.ok(a.morpheme.some((m) => m.id === 3 && m.features.length), "a function word keeps its features");
  const s = summary(r); assert.ok(s.gaps.includes("no_morpheme_cut") && s.gaps.includes("no_anaphora_table"));
  assert.ok(!JSON.stringify(s).includes("dogs"), "the summary that goes to the shared log holds no text");
});
test("a language with a learned cue table gets pronoun proposals, never merges", { skip: need.length ? `set ${need.join(", ")}` : false }, async () => {
  const { readLayers } = await import("./layers.mjs");
  const r = await readLayers("El presidente visitó la ciudad. Él habló con los vecinos.", { language: "spa" });
  const [p] = r.discourse.pronounProposals;
  assert.ok(p && p.to && p.to.sentence === 0 && typeof p.score === "number");
  assert.ok(r.gaps.some((g) => g.gap === "pronouns_only_coreference"));
});
