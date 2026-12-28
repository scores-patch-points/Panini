import { openSlim } from "../../reader/organs/wikt-slim.js"; import { writeFileSync } from "node:fs";
const pack=process.env.WIKTIONARY_PACK, w=openSlim(pack,{remember:false});
const G=["both","two","three","four","all three","all four"], POS=new Set(["num","det","pron","adj"]), by=Object.fromEntries(G.map(g=>[g,{}]));
const single=(s)=>s&&!s.includes(" ")&&!s.includes("[[")&&!s.startsWith("-")&&!s.endsWith("-");
for (const r of w.rows()) for (const e of r.e) { if (e.redirect||!POS.has(e.p)||!single(e.w)) continue;
  for (const s of e.s??[]) for (const g of s.g??[]) { const k=g.trim().replace(/[.;]$/,"").toLowerCase(); if (by[k]) (by[k][e.c]??=new Set()).add(e.w); } }
for (const e of w.entries("en","both")??[]) if (POS.has(e.pos)) for (const t of e.translations) if (single(t.word)) (by.both[t.code]??=new Set()).add(t.word);
writeFileSync("words.json",JSON.stringify(Object.fromEntries(G.map(g=>[g,Object.fromEntries(Object.entries(by[g]).map(([c,s])=>[c,[...s]]))]))));
