// slot-surprise.mjs — OUR GRAMMAR'S SLOTS (the absorbed markers, each feature dimension, the role, the word class of the EOT meaning layer) ranked by what
// may need work: R1 surprise; R2 surprise x consequence (swapping the value changes a claim); R3 left undecided x consequence; R4 two empty slots that only
// together close something; R5 information held and unused. EXPLORATORY; typed in: the sizes, the seed, six candidate values.
//   env: ZENODOTUS, JANUS_HOME, UD_TREEBANKS, PHAROS_LIB, FOLD_SUPPORT_AUX, KHORA_PRIORS_DIR, SLOT_OUT (folder for results); SEALED=1 reads the held-back
//   sentences (index ending 9) once, and refuses a second time.   node slot-surprise.mjs <stem> <.conllu with text> [learn] [unseen] [probe]
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const need=(k)=>{const v=process.env[k]; if(!v) throw new Error(`set ${k}`); return v;}; const load=(h,f)=>import(pathToFileURL(path.join(need(h),f)).href);
const T=need("UD_TREEBANKS"), D=need("SLOT_OUT");
const {rowsOfFor}=await load("ZENODOTUS","native/reading.js"), {toEot}=await load("ZENODOTUS","native/kernel/eot-rich.js"), {karakaRows}=await load("ZENODOTUS","native/adapters/text/karaka-total.mjs");
const C=await load("JANUS_HOME","native/organs/clauses.mjs");
const [stem,file,LEARN="600",UNSEEN="200",TRY="100"]=process.argv.slice(2); if(!stem||!file){console.error("usage: node slot-surprise.mjs <stem> <.conllu> [learn] [unseen] [probe]");process.exit(2);}
const NONE="∅";
// which word classes can carry which marker slot
const eligible=(k,h)=>k==="det"||k==="clf"?["NOUN","PROPN"].includes(h.upos):k==="case"?["NOUN","PROPN","PRON","NUM"].includes(h.upos):k==="mark"?["advcl","ccomp","xcomp","acl","csubj"].includes(String(h.deprel).split(":")[0]):k==="cc"?String(h.deprel).split(":")[0]==="conj":true;
const MARKS=["det","case","mark","aux","cop","clf","cc"], base=(d)=>String(d??"").split(":")[0];
const feats=(s)=>Object.fromEntries(String(s??"_").split("|").filter(x=>x.includes("=")).map(x=>{const i=x.indexOf("=");return [x.slice(0,i),x.slice(i+1)]}));
const text=(f)=>Object.entries(f).sort().map(([k,v])=>`${k}=${v}`).join("|")||"_";
// OUR GRAMMAR'S FEATURE VALUES: every dimension and value it holds, per word class (gathered from two annotated languages, not the one under test only)
const VALUES={}; for(const g of ["UD_English-EWT/en_ewt-ud-dev.conllu",fs.readdirSync(`${T}/UD_German-GSD`).filter(f=>f.endsWith(".conllu")).sort().map(f=>"UD_German-GSD/"+f)[0]]) for(const l of fs.readFileSync(`${T}/${g}`,"utf8").slice(0,3e6).split("\n")){const c=l.split("\t"); if(c.length<8||!/^\d+$/.test(c[0]))continue; for(const [k,v] of Object.entries(feats(c[5]))) ((VALUES[c[3]]??={})[k]??=new Set()).add(v);}
const every=fs.readFileSync(file,"utf8").split("\n\n").map(b=>b.match(/# text = (.*)/)?.[1]).filter(Boolean);
const all=every.filter((_,i)=>i%10!==9), held=every.filter((_,i)=>i%10===9), SEALED=process.env.SEALED==="1";
// the held-back sentences are read once: a mark is left, and a second reading is refused
if(SEALED){const mark=`${D}/READ-HELD-${stem}`; if(fs.existsSync(mark)){console.log("REFUSED: held-back sentences of",stem,"were already read");process.exit(2);} fs.writeFileSync(mark,new Date().toISOString()+"\n");}
const p=await rowsOfFor(stem); if(p.gap){console.log("NOT READ",p.gap);process.exit(1);}
const read=(t)=>p.rowsOf(t).map(r=>({id:r.id,form:r.form,lemma:r.lemma,upos:r.upos,xpos:"_",feats:r.feats??"_",head:r.head,deprel:r.deprel,deps:"_",misc:"_",panini:r.panini,karaka:r.karaka,karakaContested:r.karakaContested,karakaVia:r.karakaVia}));
const learn=all.slice(0,+LEARN).map(read), unseen=(SEALED?held.slice(0,+UNSEEN):all.slice(+LEARN,+LEARN+ +UNSEEN)).map(read);
const content=(r)=>r.upos!=="PUNCT"&&!MARKS.includes(base(r.deprel));
function slots(rows){const out=[],byId=new Map(rows.map(r=>[r.id,r])); for(const h of rows){ if(!content(h))continue; const kids=rows.filter(k=>k.head===h.id);
 const mk=(k)=>{const c=kids.find(x=>base(x.deprel)===k); return c?String(c.lemma).toLowerCase():NONE;};
 const ctx=(skip)=>{const m=["case","mark"].filter(k=>"marker:"+k!==skip).map(mk).join("+"); return [`${h.upos}|${base(h.deprel)}|${String(h.lemma).toLowerCase()}|${m}`,`${h.upos}|${base(h.deprel)}|${m}`,`${h.upos}|${base(h.deprel)}`,h.upos];};
 for(const k of MARKS){ const ok=["det","case","cc","mark","clf"].includes(k)?eligible(k,h):["VERB","ADJ","NOUN","PROPN"].includes(h.upos); if(ok) out.push({slot:"marker:"+k,host:h.id,v:mk(k),keys:ctx("marker:"+k),cell:kids.find(x=>base(x.deprel)===k)?.deprel}); }
 const f=feats(h.feats); for(const d of Object.keys(VALUES[h.upos]??{})) out.push({slot:"feat:"+d,host:h.id,v:f[d]??NONE,keys:ctx()});
 if(h.head) out.push({slot:"role",host:h.id,v:h.panini??NONE,keys:ctx()});
 out.push({slot:"class",host:h.id,v:h.upos,keys:[`${base(h.deprel)}|${String(h.lemma).toLowerCase()}`,base(h.deprel),"*"]}); }
 return out;}
// counts, and the surprise of a value given its context: each level's counts interpolated with the level more general (Witten-Bell, no cut-off)
function learnt(list){const t=new Map(), voc=new Map(); for(const x of list){ (voc.get(x.slot)??voc.set(x.slot,new Map()).get(x.slot)).set(x.v,(voc.get(x.slot).get(x.v)??0)+1); for(const k of x.keys){const key=x.slot+"#"+k; const m=t.get(key)??t.set(key,new Map()).get(key); m.set(x.v,(m.get(x.v)??0)+1);} } return {t,voc};}
function bits(M,x){const voc=M.voc.get(x.slot)??new Map(), n=[...voc.values()].reduce((a,b)=>a+b,0); let p=((voc.get(x.v)??0)+1)/(n+voc.size+1); for(let i=x.keys.length-1;i>=0;i--){const m=M.t.get(x.slot+"#"+x.keys[i]); if(!m)continue; const N=[...m.values()].reduce((a,b)=>a+b,0),T=m.size; p=((m.get(x.v)??0)+T*p)/(N+T);} return -Math.log2(p);}
const L=learn.flatMap(slots), M=learnt(L);
let seed=7; const rnd=()=>(seed=(seed*48271)%2147483647)/2147483647; const bySlot=new Map(); for(const x of L)(bySlot.get(x.slot)??bySlot.set(x.slot,[]).get(x.slot)).push(x.v);
for(const v of bySlot.values()) for(let i=v.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[v[i],v[j]]=[v[j],v[i]];}
const at=new Map(); const S=learnt(L.map(x=>{const i=at.get(x.slot)??0; at.set(x.slot,i+1); return {...x,v:bySlot.get(x.slot)[i]};}));
const stat=new Map(); const rec=(s)=>stat.get(s)??stat.set(s,{n:0,bits:0,shuf:0,filled:0,tried:0,moved:0,hung:0,htried:0}).get(s);
for(const rows of unseen) for(const x of slots(rows)){const r=rec(x.slot); r.n++; r.bits+=bits(M,x); r.shuf+=bits(S,x); if(x.v!==NONE)r.filled++;}
// what a consumer gets from a sentence, and what it is left not knowing
function claims(rows){const tok=rows.map(({panini,karaka,karakaContested,karakaVia,...r})=>({...r,panini,karaka})); const rec_=toEot({tokens:tok,lines:[],comments:[],multi:[],empty:[],sentId:null,text:""},{language:stem}); return C.clausesOf(rec_.meaning,stem).map(c=>{const n=new Map(c.meaning.nodes.map(z=>[z.key,z])),root=c.meaning.arcs.find(a=>!a.from).to; return {sig:JSON.stringify([n.get(root).lemma,c.asserted,c.polarity,c.meaning.arcs.filter(a=>a.from===root).map(a=>`${a.panini}:${n.get(a.to).lemma}`).sort()]),gaps:c.gaps.filter(g=>g.gap!=="embedded"&&g.gap!=="support_aux_unmeasured").length};});}
const undecided=(rows)=>rows.filter(r=>content(r)&&r.head&&(r.panini==="kāraka"||r.panini==="aniścita"||r.karakaContested)).length;
const state=(rows)=>{const c=claims(rows); return {sig:c.map(x=>x.sig).sort().join(";"),open:c.reduce((a,x)=>a+x.gaps,0)+undecided(rows)};};
const relabel=(rows)=>karakaRows(rows.map(({panini,karaka,karakaContested,karakaVia,...r})=>r),{stem});
function swap(rows,x,v){ let out=rows.map(r=>({...r})); const h=out.find(r=>r.id===x.host);
 if(x.slot==="role"){h.panini=v===NONE?undefined:v; return out;}
 if(x.slot==="class") h.upos=v;
 else if(x.slot.startsWith("feat:")){const f=feats(h.feats),d=x.slot.slice(5); if(v===NONE)delete f[d]; else f[d]=v; h.feats=text(f);}
 else {const k=x.slot.slice(7),c=out.find(r=>r.head===h.id&&base(r.deprel)===k); if(v===NONE) out=out.filter(r=>r!==c); else if(c){c.lemma=v;c.form=v;} else out.push({id:Math.max(...out.map(r=>r.id))+1,form:v,lemma:v,upos:k==="det"?"DET":k==="case"?"ADP":k==="aux"||k==="cop"?"AUX":k==="cc"?"CCONJ":k==="mark"?"SCONJ":"NOUN",xpos:"_",feats:"_",head:h.id,deprel:k,deps:"_",misc:"_"});}
 return relabel(out);}
const values=(x,rows)=>{ if(x.slot==="role"||x.slot==="class") return [...(M.voc.get(x.slot)??[])].sort((a,b)=>b[1]-a[1]).map(z=>z[0]);
 const learned=[...(M.voc.get(x.slot)??[])].sort((a,b)=>b[1]-a[1]).map(z=>z[0]);
 if(x.slot.startsWith("feat:")) return [...new Set([...learned,...(VALUES[rows.find(r=>r.id===x.host).upos]?.[x.slot.slice(5)]??[])])]; return learned; };
let errors=0;
for(const rows of unseen.slice(0,+TRY)){ let before; try{before=state(rows);}catch{errors++;continue;}
 for(const x of slots(rows)){ const r=rec(x.slot);
  try{ const alt=values(x,rows).find(v=>v!==x.v); if(alt!==undefined){r.tried++; if(state(swap(rows,x,alt)).sig!==before.sig)r.moved++;}
   r.htried++; const me=rows.find(y=>y.id===x.host);
   if(x.slot==="role"){ if(me.panini==="kāraka"||me.panini==="aniścita"||me.karakaContested) r.hung++; }
   else if(x.v===NONE){ if(values(x,rows).filter(v=>v!==NONE).slice(0,6).some(v=>state(swap(rows,x,v)).open<before.open)) r.hung++; }
  }catch{errors++;} } }
const table=[...stat].map(([slot,r])=>({slot,n:r.n,filled:r.filled/r.n,surprise:r.bits/r.n,shuffled:r.shuf/r.n,consequence:r.tried?r.moved/r.tried:0,hunger:r.htried?r.hung/r.htried:0})).filter(x=>x.n>=1);
for(const x of table){x.R1=x.surprise;x.R2=x.surprise*x.consequence;x.R3=x.hunger*x.consequence;x.R5=Math.max(0,x.shuffled-x.surprise)*(1-x.consequence);}
// R4: pairs of EMPTY slots on a word that heads a claim, where the reader left something open
const heads=(rows)=>{const tok=rows.map(r=>({...r})); const rec_=toEot({tokens:tok,lines:[],comments:[],multi:[],empty:[],sentId:null,text:""},{language:stem}); const ids=new Map(Object.entries(rec_.surface.keyOfId).map(([i,k])=>[k,+i])); return C.clausesOf(rec_.meaning,stem).map(c=>ids.get(c.meaning.arcs.find(a=>!a.from).to));};
const pair=new Map(); let nHeads=0;
for(const rows of unseen.slice(0,+TRY)){ let before,hs; try{before=state(rows); if(!before.open)continue; hs=heads(rows);}catch{errors++;continue;}
 for(const id of hs){ const mine=slots(rows).filter(x=>x.host===id&&x.v===NONE&&x.slot!=="role"); if(!rows.find(r=>r.id===id))continue; nHeads++;
  const vals=new Map(mine.map(x=>[x.slot,values(x,rows).filter(v=>v!==NONE).slice(0,6)])); const alone=new Set();
  for(const x of mine) for(const v of vals.get(x.slot)){ try{ if(state(swap(rows,x,v)).open<before.open){alone.add(x.slot);break;} }catch{errors++;} }
  const rest=mine.filter(x=>!alone.has(x.slot)&&vals.get(x.slot).length);
  for(let i=0;i<rest.length;i++) for(let j=i+1;j<rest.length;j++){ const a=rest[i],b=rest[j]; if(!a.slot.startsWith("feat:")||!b.slot.startsWith("feat:"))continue; const key=a.slot+" + "+b.slot; const r=pair.get(key)??pair.set(key,{closes:0,moves:0}).get(key); let closed=false,moved=false;
   for(const va of vals.get(a.slot)){ for(const vb of vals.get(b.slot)){ try{const y=state(swap(swap(rows,a,va),b,vb)); if(y.sig!==before.sig)moved=true; if(y.open<before.open)closed=true;}catch{errors++;} if(closed&&moved)break;} if(closed&&moved)break; }
   if(closed)r.closes++; if(moved)r.moves++; } } }
const pairs=[...pair].map(([k,r])=>({pair:k,closes:r.closes/nHeads,moves:r.moves/nHeads,R4:(r.closes/nHeads)*(r.moves/nHeads)})).sort((a,b)=>b.R4-a.R4);
fs.writeFileSync(`${D}/${stem}-${SEALED?"held":"smoke"}.json`,JSON.stringify({stem,learn:learn.length,unseen:unseen.length,tried:+TRY,heads:nHeads,errors,table,pairs:pairs.slice(0,40)},null,1));
console.log(`== ${stem} learn ${learn.length} unseen ${unseen.length} errors ${errors}`);
console.log("R4 pairs, claim heads with something open:",nHeads); for(const [i,x] of pairs.slice(0,5).entries()) console.log(`  ${i+1} ${x.pair.padEnd(34)} score ${x.R4.toFixed(3)} closes ${(100*x.closes).toFixed(0)}% changes ${(100*x.moves).toFixed(0)}%`);
for(const R of ["R2","R3","R5"]){console.log(R); for(const [i,x] of table.slice().sort((a,b)=>b[R]-a[R]).slice(0,8).entries()) console.log(`  ${i+1} ${x.slot.padEnd(16)} score ${x[R].toFixed(3)} | bits ${x.surprise.toFixed(2)} (shuffled ${x.shuffled.toFixed(2)}) conseq ${(100*x.consequence).toFixed(0)}% hunger ${(100*x.hunger).toFixed(1)}% filled ${(100*x.filled).toFixed(0)}%`);}
for(const s of ["role","feat:Mood","marker:case"]){const x=table.find(y=>y.slot===s); if(x) console.log(`rank of ${s}:`,["R1","R2","R3","R5"].map(R=>`${R}=${table.slice().sort((a,b)=>b[R]-a[R]).indexOf(x)+1}`).join(" "),`of ${table.length}`);}
