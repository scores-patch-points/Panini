// a treebank file as sentences beside their own lines (the lines hold the empty nodes readConllu leaves out)
import { readConllu } from "../roles/lib.mjs";
export const blocksOf = (text) => String(text).split("\n\n").map((b) => ({ s: readConllu(b)[0], b })).filter((x) => x.s?.text);
