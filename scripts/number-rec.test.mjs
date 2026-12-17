import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { numberRec, release } from "./number-rec.mjs";

// A small stand-in for the ranker, standing where the learned one stands: it is asked about one anaphor and the earlier mentions, and says how much
// each bears. Exact agreement of number weighs most, a number-ambiguous one less, a clash against; nearer is better; "someone new" weighs nothing.
// (The organ is handed the ranker and never reads its inside; this one is only a witness.)
const AGREE = (a, b) => (!a || !b ? 0 : a === b ? 4 : String(a).split(",").some((v) => String(b).split(",").includes(v)) ? 1.5 : -6);
const score = (a, cands) => ({ logs: cands.map((c) => AGREE(a.number, c.b.number) - 0.5 * (a.order - c.b.order)), none: 0 });
function hold({ order, offers, score: s }) {
  const pointer = new Map(), by = new Map(order.map((m) => [m.entry, m]));
  const root = (e) => { let k = 0; while (pointer.get(e) && k++ < 99) e = pointer.get(e); return e; };
  for (const a of order) {
    const offs = offers.get(a.entry); if (!offs) continue;
    const cands = offs.map((e) => ({ b: by.get(e), being: order.filter((m) => root(m.entry) === root(e) && m.order <= a.order && m !== a) }));
    const { logs, none } = s(a, cands, (e) => [by.get(e)]); let best = -1, v = none;
    logs.forEach((l, i) => { if (l > v) { v = l; best = i; } });
    if (best >= 0) pointer.set(a.entry, cands[best].b.entry);
  }
  return pointer;
}
/** a text as one list of sentences, each a list of "Name" (a singular name), "they", "he", "Plural noun" */
function text(sentences) {
  const order = [], offers = new Map(), anaphors = new Set();
  sentences.forEach((s, o) => s.forEach((w, i) => {
    const m = { entry: `${o}.${i}`, order: o, written: true };
    if (w === "they") Object.assign(m, { upos: "PRON", word: "they", number: "Plur" });
    else if (w === "he") Object.assign(m, { upos: "PRON", word: "he", number: "Sing" });
    else if (w.startsWith("*")) Object.assign(m, { upos: "NOUN", word: w.slice(1), number: "Plur" });
    else if (w.startsWith("_")) Object.assign(m, { upos: "PROPN", word: w.slice(1), number: null });
    else Object.assign(m, { upos: "PROPN", word: w, number: "Sing" });
    if (m.upos === "PRON") { offers.set(m.entry, order.map((x) => x.entry).reverse()); if (m.number === "Plur") anaphors.add(m.entry); }
    order.push(m);
  }));
  return { order, offers, anaphors, score, hold };
}
const run = (s) => numberRec(text(s));
const said = (r) => [...r.conceded.keys()];

test("a name taken as 'they' twice, in two sentences, is conceded at the second; once is only opened", () => {
  const twice = run([["NES"], ["they"], ["they"]]);
  assert.deepEqual(said(twice), ["NES"]);
  assert.deepEqual(twice.events.map((e) => [e.kind, e.name, e.order]), [["DEF", "NES", 1], ["REC", "NES", 2]]);
  const once = run([["NES"], ["they"]]);
  assert.deepEqual(said(once), []);
  assert.deepEqual(once.events.map((e) => e.kind), ["DEF"], "opened, never conceded: stays exactly as held");
});

test("negative control: a person is not conceded because a group nearby is called 'they'", () => {
  const people = run([["*committee"], ["Kim"], ["they"], ["Kim"], ["they"]]);
  assert.deepEqual(said(people), [], "the committee is a being that agrees; letting go of Kim's singular changes nothing that matters");
  const he = run([["Kim"], ["he"], ["he"], ["he"]]);
  assert.deepEqual(said(he), [], "a singular anaphor is not evidence against a singular");
  const between = run([["*committee"], ["they"], ["Kim"], ["they"], ["Kim"], ["they"]]);
  assert.deepEqual(said(between), []);
});

test("other wordings, not the ones it was built from", () => {
  for (const name of ["Acme", "Riverside", "Metrobus", "Hartwell"]) assert.deepEqual(said(run([["Someone"], [name], ["they"], ["they"], ["they"]])), [name], name);
  assert.deepEqual(said(run([["Paris"], ["they"]])), [], "a place named once with one 'they' stays");
});

test("it is the singular that is let go, not the name's number: he/she/it still agree", () => {
  const r = run([["NES"], ["they"], ["they"]]);
  const o = release(text([["NES"], ["they"], ["they"]]).order, r.conceded);
  assert.equal(o[0].number, "Sing,Plur");
  assert.equal(AGREE("Sing", o[0].number) > 0, true);
  assert.equal(AGREE("Plur", o[0].number) > 0, true);
  assert.equal(text([["NES"]]).order[0].number, "Sing", "the input is not changed");
});

test("left to right: cutting the text after a sentence leaves every concession made by then unchanged", () => {
  const s = [["NES"], ["they"], ["Kim"], ["they"], ["he"], ["they"], ["Acme"], ["they"], ["they"]];
  const full = run(s).events;
  for (let k = 0; k < s.length; k++) {
    const cut = run(s.slice(0, k + 1)).events, was = full.filter((e) => e.order <= k);
    assert.deepEqual(cut, was, `up to sentence ${k}`);
  }
});

test("the same text gives the same concessions", () => {
  const s = [["NES"], ["they"], ["they"], ["Acme"], ["they"], ["they"]];
  assert.deepEqual(run(s).events, run(s).events);
});

test("a reading with no number marks concedes nothing and says why", () => {
  const t = text([["_NES"], ["they"], ["they"]]); for (const m of t.order) m.number = null;
  const r = numberRec(t);
  assert.deepEqual(said(r), []);
  assert.equal(r.gap, "no_number_mark");
});

test("no typed number or threshold in the organ", () => {
  const src = fs.readFileSync(new URL("./number-rec.mjs", import.meta.url), "utf8")
    .replace(/\/\/.*$/gm, "").replace(/"[^"\n]*"|'[^'\n]*'|`[^`\n]*`/g, '""'); // regex-ok: the organ's own source text, not language
  assert.equal(/[^\w.]([2-9]\d*|\d+\.\d+)(?![\w])/.test(src), false, "a number other than 0 or 1 appears in the organ"); // regex-ok: the organ's own source text
});
