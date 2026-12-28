// books.mjs <lang> <libdir> <tokens> <perWork>: a seeded draw of whole-paragraph stretches from many works, read through the one door, words kept apart from the claim
import fs from "node:fs"; import { createHash } from "node:crypto"; const Z=process.env.FOLD_LIBRARY, sha=(s)=>createHash("sha256").update(s).digest("hex");
const { readDocument, rowsOfFor }=await import(process.env.PANINI_READER+"/reading.js"), { split, aliasesOff }=await import(process.env.KHORA_JANUS_HOME+"/native/organs/aliases.mjs");
const [lang,lib,want,per]=[process.argv[2],process.argv[3],+process.argv[4],+process.argv[5]], D=`${Z}/24-global-literature/${lib}/`, PIN="1707f6989a13f52664adea78c4444c97d274dfac", KEEP=new Set(["NOUN","PROPN","VERB","ADJ","PRON","NUM","ADV"]);
const shared=new Set(JSON.parse(fs.readFileSync("shared-authors.json"))), author=(t)=>(t.match(/^author_catalog: (.*)$/m)?.[1]??"").trim();
const files=fs.readdirSync(D).filter(f=>f.endsWith(".txt")).sort((a,b)=>sha("20261228"+a)<sha("20261228"+b)?-1:1), t0=Date.now(), r=await rowsOfFor(lang,{priors:process.env.KHORA_PRIORS_DIR}); if(r.gap){console.log(lang,"GAP",r.gap);process.exit(1)}
const brk=(t,i)=>{ const x=/\r?\n[ \t]*\r?\n/g; x.lastIndex=i; const m=x.exec(t); return m?m.index+m[0].length:-1; };
const out=fs.createWriteStream(`books/${lang}.jsonl`), works=[]; let tokens=0, off=0, sent=0, refused=0;
for (const f of files) { if(tokens>=want) break; const raw=fs.readFileSync(D+f,"utf8"), a=author(raw); if(a&&shared.has(a)) continue; const body=raw.replace(/^---[\s\S]*?\n---\r?\n/,""), shift=raw.length-body.length;
  // from a third of the way in: past the front matter and the giver's notes, before the licence
  let at=brk(body,Math.floor(body.length/3)); if(at<0) continue; let mine=0, n=0;
  while(mine<per&&at<body.length*.9){ let end=brk(body,at+3000); if(end<0) end=body.length; const text=body.slice(at,end); let w; try{ w=await readDocument(text,{language:lang,eotRowsOf:r.rowsOf}); }catch(e){ refused++; if(refused>5&&!tokens) { console.log(lang,"REFUSED",e.message.slice(0,200)); process.exit(1); } break; }
    for (const s of w.eot??[]) { if(!s.meaning) continue; const addr=`zenodotus@${PIN}:24-global-literature/${lib}/${f}:char ${shift+at+(s.offset??0)}`, {claim,aliases}=split(s.meaning,addr), al=new Map(aliases.filter(x=>x.item==="node").map(x=>[x.key,x.lemma])), form=new Map(s.surface.lines.map(l=>l.split("\t")).map(c=>[s.surface.keyOfId?.[c[0]],c[1].toLowerCase()]));
      const name=(k)=>{const l=al.get(k);return l&&l!=="_"?l:form.get(k)??null}, ns=claim.nodes.filter(x=>KEEP.has(x.upos)); sent++; if(sent%50===0) off+=aliasesOff(s.meaning,addr)===true;
      out.write(JSON.stringify([works.length,addr,ns.map(x=>[name(x.key),x.upos,x.referent.slice(0,16)]),claim.arcs.filter(x=>x.from).map(x=>[ns.findIndex(q=>q.key===x.from),ns.findIndex(q=>q.key===x.to),x.panini??x.karaka??null]).filter(([p,q])=>p>=0&&q>=0)])+"\n"); mine+=s.surface.lines.length; }
    at=end; n++; }
  if(mine){ works.push([f,a,mine]); tokens+=mine; } }
await new Promise(d=>out.end(d)); fs.writeFileSync(`books/${lang}.works.json`,JSON.stringify(works)); console.log(lang,"tokens",tokens,"sentences",sent,"works",works.length,"wordsOff",off+"/"+Math.floor(sent/50),"refused",refused,Math.round((Date.now()-t0)/1000)+"s");
