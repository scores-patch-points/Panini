// clause-respects-score.mjs <pairs.json> <labels2.json> <new.json> <old.json>: the marks of CLAUSE-RESPECTS-PREREG.md, over verdicts already made
import { readFileSync } from "node:fs";
const [pairs, second, now, was] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, "utf8"))), want = { force: "force", frame: "frame", many: "many", denial: "denied" };
const agreed = pairs.filter((p) => second[p.id] === p.kind), unread = pairs.filter((p) => !now[p.id]).map((p) => p.id);
console.log(`labellers agree ${agreed.length}/${pairs.length}; not read by the chain: ${unread.length} ${unread}`);
for (const [name, set] of [["AGREED (headline)", agreed], ["ALL", pairs]]) {
  const of = (k) => set.filter((p) => p.kind === k), v = (p, w) => now[p.id]?.[w] ?? { v: "unread", respects: null }, right = (p) => v(p, "FULL").v === "not same" && String(v(p, "FULL").respects) === want[p.kind];
  console.log(`\n${name}, n=${set.length}`);
  for (const k of ["force", "frame", "many", "denial"]) { const s = of(k), n = s.filter(right).length; console.log(`${k === "denial" ? "R4" : "R1"} ${k}: ${n}/${s.length} ${n / s.length >= 0.75 ? "PASS" : "FAIL"}   [OLD: ${["same", "not same", "cannot tell"].map((x) => `${x} ${s.filter((p) => v(p, "OLD").v === x).length}`).join(", ")}]`); }
  const para = of("paraphrase"), wrong = para.filter((p) => v(p, "FULL").v === "not same").length, had = para.filter((p) => v(p, "OLD").v === "same"), lost = had.filter((p) => v(p, "FULL").v !== "same").length;
  console.log(`R2 paraphrase: "not same" ${wrong}/${para.length}, "same" lost ${lost}/${had.length} ${wrong <= 1 && lost <= 1 ? "PASS" : "FAIL"}`);
  const moved = set.filter((p) => { const a = now[p.id]?.OLD, b = was[p.id]?.OLD; return a?.v !== b?.v || a?.why !== b?.why; }); console.log(`R3 OLD unchanged: ${set.length - moved.length}/${set.length} ${moved.length ? "FAIL " + moved.map((p) => p.id) : "PASS"}`);
  let bad = 0, n = 0; for (const r of ["force", "frame", "many"]) for (const p of set.filter((x) => ["force", "frame", "many"].includes(x.kind) && x.kind !== r)) { n++; if (v(p, `ONE-${r}`).v === "not same") bad++; } console.log(`R5 for whom: ${bad}/${n} ${bad / n <= 0.1 ? "PASS" : "FAIL"}`);
  const c = of("content"); console.log(`content (no mark): FULL ${["same", "not same", "cannot tell"].map((x) => `${x} ${c.filter((p) => v(p, "FULL").v === x).length}`).join(", ")}; a corner named ${c.filter((p) => v(p, "FULL").respects).length}`);
}
console.log("\nmisses:"); for (const p of pairs) { const x = now[p.id]?.FULL, ok = want[p.kind] ? x?.v === "not same" && String(x.respects) === want[p.kind] : p.kind === "paraphrase" ? x?.v !== "not same" : x?.v !== "same"; if (!ok) console.log(`${p.id} ${p.kind}: ${p.a} | ${p.b}\n     ${x?.v} ${x?.respects ?? ""} ${String(x?.why).slice(0, 170)}`); }
