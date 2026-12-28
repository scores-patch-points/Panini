import { openSlim } from "../../reader/organs/wikt-slim.js"; import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { readFileSync, openSync, readSync, statSync } from "node:fs"; import { brotliDecompressSync } from "node:zlib";
const pack=process.env.WIKTIONARY_PACK, N=4, G=["both","two","three","four","all three","all four"], POS=new Set(["num","det","pron","adj"]);
if (isMainThread) { const by=Object.fromEntries(G.map(g=>[g,new Map()])); let left=N;
  for (let i=0;i<N;i++) new Worker(new URL(import.meta.url),{workerData:i}).on("message",(rows)=>{ for (const [g,c,wd] of rows) by[g].set(c,[...(by[g].get(c)??[]),wd]); if(--left===0) done(by); });
} else { const fd=openSync(pack,"r"), size=statSync(pack).size, f=Buffer.alloc(8); readSync(fd,f,0,8,size-8); const len=f.readUInt32LE(0), ix=Buffer.alloc(len); readSync(fd,ix,0,len,size-8-len);
  const cs=JSON.parse(ix).chunks, out=[]; for (let i=workerData;i<cs.length;i+=N) { const b=Buffer.alloc(cs[i].bytes); readSync(fd,b,0,cs[i].bytes,cs[i].off);
    for (const l of brotliDecompressSync(b).toString().split("\n")) { if (!l||!/"(both|two|three|four|all three|all four)[.;]?"/i.test(l)) continue; for (const e of JSON.parse(l).e) { if (e.redirect||!POS.has(e.p)||/\s/.test(e.w)||e.w.startsWith("-")||e.w.endsWith("-")) continue; const seen=new Set();
      for (const s of e.s??[]) for (const g of s.g??[]) { const k=g.trim().replace(/[.;]$/,"").toLowerCase(); if (G.includes(k)&&!seen.has(k)) { seen.add(k); out.push([k,e.c,e.w]); } } } } }
  parentPort.postMessage(out); }
function done(by){ const n=(g)=>by[g].size, sh=(a,b)=>n(a)/n(b); for (const g of G) console.log(g,n(g)); console.log("both/two",sh("both","two").toFixed(4),"all three/three",sh("all three","three").toFixed(4),"all four/four",sh("all four","four").toFixed(4)); console.log("A",sh("both","two")>=5*sh("all three","three")?"PASS":"FAIL");
  console.log("all three:",JSON.stringify([...by["all three"]])); console.log("all four:",JSON.stringify([...by["all four"]])); }
