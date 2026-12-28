// both / two / all in every language, from the pinned Wiktionary only. No word is typed here but the three English doors.
import { openSlim } from "../../reader/organs/wikt-slim.js";
import { writeFileSync } from "node:fs";
const pack=process.env.WIKTIONARY_PACK;
const w=openSlim(pack,{remember:false}), POS=new Set(["num","det","pron","adj"]), out={snapshot:w.snapshot,pack:"wiktionary-slim-2026-12-27"};
for (const door of ["both","two","all","three"]) { const by={};
  for (const e of w.entries("en",door)??[]) { console.error(door,e.pos,e.translations.length); if(!POS.has(e.pos)) continue; for (const t of e.translations) (by[t.code]??=new Set()).add(t.word); }
  by.en=new Set([door]); out[door]=Object.fromEntries(Object.entries(by).map(([k,v])=>[k,[...v]])); }
writeFileSync("words.json",JSON.stringify(out,null,1));
console.log(out.snapshot, Object.keys(out.both).length, Object.keys(out.two).length);
for (const c of "ar cs cu got grc hbo he sa sl lt en de fr es it pt ru pl uk fi hu tr hi ja zh cmn ko la ro nl sv eu ka hy lv".split(" ")) console.log(c,"|",(out.both[c]??[]).join(", "),"|",(out.two[c]??[]).slice(0,8).join(", "));
