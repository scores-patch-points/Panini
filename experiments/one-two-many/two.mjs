import { openSlim } from "../../reader/organs/wikt-slim.js"; import { readFileSync, writeFileSync } from "node:fs";
const w=openSlim(process.env.WIKTIONARY_PACK,{remember:false}), W=JSON.parse(readFileSync("words.json"));
for (const p of ["two/translations","both/translations"]) { const es=w.entries("en",p); console.log(p, es?es.map(e=>[e.pos,e.translations.length]):null); for (const e of es??[]) if(["num","det","pron","adj"].includes(e.pos)) for (const t of e.translations) if(t.word&&!/\s|\[/.test(t.word)) { const k=p.split("/")[0]; W[k][t.code]=[...new Set([...(W[k][t.code]??[]),t.word])]; } }
writeFileSync("words2.json",JSON.stringify(W));
for (const c of ["ca","cs","cu","de","en","es","fr","grc","hbo","hi","hu","ko","la","lt","nl","nb","no","pl","ru","tr"]) console.log(c,W.both[c]?.join(","),"|",W.two[c]?.join(","));
for (const [c,x] of [["de","zwei"],["ru","два"],["hu","két"]]) console.log(c,JSON.stringify(w.entries(c,x)?.map(e=>[e.pos,e.senses.slice(0,2).map(s=>s.glosses)])));
