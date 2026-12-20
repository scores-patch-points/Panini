// score.mjs — the second reading on the fresh messy set: does the giver the clean sentence has come back?
//   each messy sentence read on its own with forWhom handed in; first = the ladder as read; second = the carried second reading's ladder.
//   a labeller that saw only the clean sentences is the truth (eval/second-reading/sets/eng.labels.txt). Run once.
import fs from "node:fs";
import { readDocument } from "../../reader/reading.js";
const set = JSON.parse(fs.readFileSync("eval/second-reading/sets/eng.json", "utf8"));
const labels = fs.readFileSync("eval/second-reading/sets/eng.labels.txt", "utf8").split("\n").map((l) => l.replace(/^\d+\.\s*/, "").trim()).filter(Boolean);
const norm = (x) => String(x ?? "").toLowerCase().replace(/['’]s$/, "").replace(/^(the|a|an|my|our|their|his|her)\s+/, "").replace(/[^\p{L}\p{N} -]/gu, "").trim();
const rows = [];
for (let i = 0; i < set.length; i += 1) {
  const e = await readDocument(set[i].messy, { language: "eng", forWhom: "the owner" });
  const g = e.givers?.[0] ?? {};
  const first = g.ladder?.at(-1)?.who ?? null, second = g.second?.ladder?.at(-1)?.who ?? null;
  rows.push({ n: i + 1, label: labels[i], first, second, right1: norm(first) === norm(labels[i]), right2: norm(second ?? first) === norm(labels[i]) });
}
const right1 = rows.filter((r) => r.right1).length, right2 = rows.filter((r) => r.right2).length;
const recovered = rows.filter((r) => !r.right1 && r.right2).length, lost = rows.filter((r) => r.right1 && !r.right2).length;
for (const r of rows) console.log(`${r.n}. ${r.right1 ? "right" : "miss "} -> ${r.right2 ? "right" : "miss "} | labelled ${r.label} | first ${r.first} | second ${r.second ?? "-"}`);
console.log(`\nfirst ${right1}/${rows.length}, second ${right2}/${rows.length}; recovered ${recovered}, lost ${lost}`);
console.log(recovered >= 4 && lost <= 1 ? "PASS (needed at least 4 recovered, at most 1 lost)" : "FAIL (needed at least 4 recovered, at most 1 lost)");
