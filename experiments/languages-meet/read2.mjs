// one language: the whole Declaration, article by article, through the one door; out come wordless claims, their alias records apart, and a scratch log
import fs from "node:fs"; import os from "node:os"; import { createHash } from "node:crypto";
const E=process.env.PARTS, Z=E+"/Zenodotus", PINS={zenodotus:"1707f6989a13f52664adea78c4444c97d274dfac",panini:"6a6195b9352865446d7fa00c442949126d32c94e",positions:"3bdb42bde30af7318ae35a9cb2a3529f18b644a0"};
const { readDocument, rowsOfFor }=await import(process.env.PANINI_READER+"/reading.js"), { segmentEdition }=await import(Z+"/scripts/udhr-core/segment.mjs");
const { split, join, aliasesOff, write }=await import(E+"/janus/native/organs/aliases.mjs"), { readingPositions }=await import(process.env.PANINI_MAIN+"/reader/adapters/text/clause-positions.js"), Ph=await import(process.env.PHAROS_LIB);
const [lang,file]=process.argv.slice(2), rel="06-government-legal/un-udhr/"+file, buf=fs.readFileSync(Z+"/"+rel), seg=segmentEdition(buf.toString("utf8")), t0=Date.now();
const reader=await rowsOfFor(lang,{priors:process.env.KHORA_PRIORS_DIR}); if(reader.gap){ console.log(lang,"READER GAP",JSON.stringify(reader.gap)); process.exit(1); }
const dir=`hub2/${lang}`; fs.rmSync(dir,{recursive:true,force:true}); fs.mkdirSync(dir,{recursive:true}); const h=Ph.open("reading",{dir,writer:"janus"});
const paras=[], claims=[], canon=(x)=>JSON.stringify(x), stat={sentences:0,wordsOff:0,joined:0,crosses:0,noMeaning:0};
for (const u of seg.units.filter(u=>u.unit.startsWith("article:"))) {
  const start=u.paragraphs[0][0], text=buf.subarray(start,u.range.end).toString("utf8"), w=await readDocument(text,{language:lang,eotRowsOf:reader.rowsOf});
  const byte=(ch)=>start+Buffer.byteLength(text.slice(0,ch)), here=u.paragraphs.map((_,k)=>({ref:`${u.unit}:p:${k+1}`,tokens:0,sentences:0,claims:[],read:[]}));
  for (const r of w.eot??[]) { stat.sentences++; if(!r.meaning){ stat.noMeaning++; continue; }
    const b=byte(r.offset??0), len=Buffer.byteLength(w.sentences[r.order]?.text??""), k=u.paragraphs.findLastIndex(([a])=>b>=a); if(k<0) continue; if(b+len>u.paragraphs[k][1]+2) stat.crosses++;
    const at=`zenodotus@${PINS.zenodotus}:${rel}:${b}`, { claim, aliases }=split(r.meaning,at); stat.wordsOff+=aliasesOff(r.meaning,at)===true; stat.joined+=canon(join(claim,aliases))===canon(r.meaning)||deep(join(claim,aliases),r.meaning);
    claims.push([at,claim]); const p=here[k]; { const role=new Map(claim.arcs.map(a=>[a.to,a.panini??a.karaka??null])), al=new Map(aliases.filter(a=>a.item==="node").map(a=>[a.key,a.lemma])); for (const n of claim.nodes) (p.refs??=[]).push([n.referent,n.upos,role.get(n.key)??null,(()=>{ const l=al.get(n.key); if(l&&l!=="_") return l; const id=Object.keys(r.surface.keyOfId).find(i=>r.surface.keyOfId[i]===n.key), row=r.surface.lines.find(x=>x.split("\t")[0]===id); return row?row.split("\t")[1].toLowerCase():null; })()]); } p.sentences++; p.tokens+=r.surface.lines.length; p.claims.push(claim); p.read.push({record:{...r,sentId:b,source:rel}}); }
  for (const p of here) { const R={},W={},Q={}, add=(o,x)=>{o[x]=(o[x]??0)+1};
    for (const c of p.claims) { const role=new Map(c.arcs.map(a=>[a.to,a.panini??a.karaka??null])); for (const n of c.nodes) add(W,n.upos); for (const m of c.markers) add(W,m.upos);
      for (const a of c.arcs) { const x=a.panini??a.karaka; if(!x) continue; add(R,x); if(a.from) add(R,(role.get(a.from)??"-")+">"+x); } }
    if (p.read.length) { const o=readingPositions(p.read).reading.holds; for (const cut of ["modality","place","number","standpoint","partWhole"]) for (const [v,n] of Object.entries(o[cut]??{})) if(v!=="unsaid") Q[cut+":"+v]=n; }
    paras.push({ref:p.ref,tokens:p.tokens,sentences:p.sentences,refs:p.refs,R,W,Q}); }
}
function deep(a,b){ const s=(x)=>Array.isArray(x)?x.map(s):x&&typeof x==="object"?Object.fromEntries(Object.keys(x).sort().map(k=>[k,s(x[k])])):x; return canon(s(a))===canon(s(b)); }
const snapshot=createHash("sha256").update(canon([PINS,rel,claims])).digest("hex");
fs.writeFileSync(`out2/${lang}.json`,JSON.stringify({lang,file,pins:PINS,parser:reader.model?.split("/").pop(),snapshot,stat,paras})); fs.writeFileSync(`out2/${lang}.claims.jsonl`,claims.map(canon).join("\n")+"\n");
console.log(lang,"ok",Math.round((Date.now()-t0)/1000)+"s",JSON.stringify(stat),"tokens",paras.reduce((s,p)=>s+p.tokens,0),"empty",paras.filter(p=>!p.sentences).length,snapshot.slice(0,12));
