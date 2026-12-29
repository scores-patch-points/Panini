// one whole book through the one full door; keep the parse, the pointing words and the gaps. A missing capacity fails the book.
import fs from "node:fs"; const P=process.env.PANINI_READER, D=new URL(".",import.meta.url).pathname;
const {readDocument}=await import(P+"/reading.js"), {capacitiesOf}=await import(P+"/the-fold/pharos-gate.mjs");
for(const b of process.argv.slice(2)){ const t0=Date.now(), w=await readDocument(fs.readFileSync(`${D}kjv/text/${b}.txt`,"utf8"),{language:"eng"});
 const c=capacitiesOf(w), miss=c.available.filter(x=>!c.used.includes(x)), g={}; for(const x of w.gaps??[]) g[x.gap??x]=(g[x.gap??x]??0)+1;
 console.log(b,((Date.now()-t0)/1000|0)+"s",w.sentences.length,"sentences",`${c.used.length}/${c.available.length}`,"dictionary",w.aliasReport?.words?.asked,w.aliasReport?.words?.known,w.aliasReport?.gap,JSON.stringify(g));
 if(miss.length||w.error||w.aliasReport?.gap){ console.log("FAILED",b,miss,w.error); process.exitCode=1; continue; }
 fs.writeFileSync(`${D}kjv/read/${b}.json`,JSON.stringify({sentences:w.sentences,lines:w.eot.map(e=>[e.sentId,e.surface.lines]),links:w.wordLinks.map(l=>[l.word,l.at,l.to,l.toWord,l.belief,l.guess]),gaps:g})); }
