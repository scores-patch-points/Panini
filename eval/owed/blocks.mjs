// a treebank file as sentences beside their own lines (the lines hold the empty nodes readConllu leaves out). A file with no "# text" lines has its text made from its words and their SpaceAfter marks, as the format defines it
import { readConllu } from "../roles/lib.mjs";
const texted = (b) => { const L = b.split("\n"); if (!L.some((l) => l && l[0] !== "#") || L.some((l) => l.startsWith("# text = "))) return b; let t = "", until = 0;
  for (const l of L) { if (!l || l[0] === "#") continue; const c = l.split("\t"); if (c[0].includes(".")) continue; if (c[0].includes("-")) until = +c[0].split("-")[1]; else if (+c[0] <= until) continue; t += c[1] + (String(c[9]).split("|").includes("SpaceAfter=No") ? "" : " "); } return `# text = ${t.trimEnd()}\n${b}`; };
export const blocksOf = (text) => String(text).split("\n\n").map(texted).map((b) => ({ s: readConllu(b)[0], b })).filter((x) => x.s?.text);
