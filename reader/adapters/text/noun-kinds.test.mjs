// noun-kinds.test.mjs — another language's own time nouns tell its place-or-time marker; English asks as before. Synthetic givers and words.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setPriorSource } from "../../the-fold/prior-source.mjs";
import { karakaRows } from "./karaka-total.mjs";

const scripts = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "scripts");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "noun-kinds-"));

test("the builder: a noun is a time or a place only by a strict plurality of its synsets", () => {
  const make = `
import zipfile,sys
t=sys.argv[1]
with zipfile.ZipFile(t+"/wn.zip","w") as z:
    z.writestr("wordnet/data.noun","00000001 28 n\\n00000002 28 n\\n00000003 15 n\\n00000004 06 n\\n")
    z.writestr("wordnet/lexnames","06\\tnoun.artifact\\t1\\n15\\tnoun.location\\t1\\n28\\tnoun.time\\t1\\n")
with zipfile.ZipFile(t+"/omw.zip","w") as z:
    z.writestr("m.tab","# Test wordnet\\txxx\\turl\\tCC BY 3.0\\n"+"".join(f"{s}-n\\tlemma\\t{w}\\n" for s,w in [("00000001","tum"),("00000002","tum"),("00000004","tum"),("00000003","lok"),("00000001","mix"),("00000004","mix")]))
`;
  execFileSync("python3", ["-I", "-c", make, tmp]);
  execFileSync("python3", ["-I", path.join(scripts, "build-noun-kinds.py"), `${tmp}/wn.zip`, `${tmp}/omw.zip`, "m.tab", "xxx", `${tmp}/k.json`]);
  const k = JSON.parse(fs.readFileSync(`${tmp}/k.json`, "utf8"));
  assert.deepEqual(k.kinds, { lok: "place", tum: "time" }, "mix is a tie: neither");
  assert.match(k.giver, /CC BY 3\.0/u); assert.ok(k.source.sha256);
});

test("the lookup keeps the ADP markers of the treebank and shapes a reply's definitions, markup removed", () => {
  const run = `
import sys,json,importlib.util
s=importlib.util.spec_from_file_location("f",sys.argv[1]); f=importlib.util.module_from_spec(s); s.loader.exec_module(f)
m=f.markers(["1\\tEn\\ten\\tADP\\t_\\t_\\t2\\tcase\\t_\\t_","2\\tx\\tx\\tNOUN\\t_\\t_\\t0\\troot\\t_\\t_"])
e=f.entries("en",m["en"],{"es":[{"partOfSpeech":"Preposition","definitions":[{"definition":"<style>.a{}</style><a href=x>in</a>, at"},{"definition":""}]},{"partOfSpeech":"Noun","definitions":[{"definition":"no"}]}]},"es")
print(json.dumps([dict(m),e]))
`;
  const [m, e] = JSON.parse(execFileSync("python3", ["-I", "-c", run, path.join(scripts, "fetch-adposition-glosses.py")]).toString());
  assert.deepEqual(m, { en: 1 });
  assert.deepEqual(e, [{ word: "en", pos: "prep", wiktionaryPos: "Preposition", uses: 1, senses: [{ glosses: ["in, at"] }] }]);
});

test("the labeller: a filed time noun makes an ambiguous marker time; without a filing, and in English, as before", () => {
  const priors = { "vibhakti-qqq.json": { case: { en: ["adhikaraṇa", "kāla"] } }, "vibhakti-qqr.json": { case: { en: ["adhikaraṇa", "kāla"] } }, "noun-kinds-qqq.json": { kinds: { tum: "time", lok: "place" } } };
  setPriorSource({ read: (name) => priors[name] ?? null, list: () => Object.keys(priors) });
  const rows = (noun) => [{ id: 1, form: "en", lemma: "en", upos: "ADP", head: 2, deprel: "case", feats: "_" }, { id: 2, form: noun, lemma: noun, upos: "NOUN", head: 3, deprel: "obl", feats: "_" }, { id: 3, form: "v", lemma: "v", upos: "VERB", head: 0, deprel: "root", feats: "_" }];
  const role = (noun, stem) => karakaRows(rows(noun), { stem })[1].karaka;
  assert.equal(role("tum", "qqq"), "kāla"); assert.equal(role("lok", "qqq"), "adhikaraṇa"); assert.equal(role("tum", "qqr"), "adhikaraṇa", "nothing filed");
  setPriorSource(null);
});
