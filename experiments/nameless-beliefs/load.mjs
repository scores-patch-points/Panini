// the texts, both pairings and our readings -> places on one log.   node load.mjs <logdir> <all|train|test>
import fs from "node:fs"; const D=new URL("..",import.meta.url).pathname,N=process.env.HOME+"/nexus/marked-sources/own/nt/frozen/",J=(f)=>JSON.parse(fs.readFileSync(D+f)),P=await import(process.env.PHAROS_LIB);
const {placesOf,setDown}=await import(N+"Panini/chain/word-places.mjs"),{sources}=await import(N+"Panini/chain/marked.mjs"); const [dir,which]=process.argv.slice(2),S=J("nt/split.json");
const EWT=sources().find(s=>/english-ewt/i.test(s.id)).id,V={clear:{text:"bsb",pair:"clear-sblgnt-bsb",dir:"nt/bsb/",count:"nt/bsb/count.json"},strong:{text:"kjv",pair:"kjv-strongs",dir:"nt/kjv/",count:"nt/kjv/count.json"}},reader=process.env.READER;
const h=P.open("reading",{dir,writer:"panini"}); if(!P.hasKind(h,"panini.marks_source"))P.weave(h,{cell:"DEF·Figure",kind:"kind",addr:"kind:panini.marks_source",body:{name:"panini.marks_source",cell:"INS·Figure"}});
const have=new Set(P.entries(h).filter(e=>e.kind==="panini.marks_source").map(e=>e.body.id)); for(const s of sources().filter(s=>["bsb","clear-sblgnt-bsb","kjv","kjv-strongs","macula-greek",EWT].includes(s.id)))if(!have.has(s.id))P.weave(h,{cell:"INS·Figure",kind:"panini.marks_source",addr:`marks_source:${s.id}`,body:s});
let n=0; for(const [v,x] of Object.entries(V)){ const c=J(x.count); for(const full of Object.keys(S).sort()){ const b=full.slice(0,2),t=S[full]==="test"; if(which!=="all"&&(which==="test")!==t)continue;
 const text=fs.readFileSync(`${D}${x.dir}text/${b}.txt`,"utf8"),words=v==="clear"?J(`nt/bsb/text/${b}.at.json`):J(`nt/kjv/words-${b}.json`),rows=placesOf({text,read:J(`${x.dir}read/${b}.json`),words,pairs:J(`nt/pairs/${v}/${b}.json`),rare:(w)=>c[w]??0,passage:(p)=>p.slice(0,8)});
 if(process.env.CHECK){fs.mkdirSync(D+"js",{recursive:true});fs.writeFileSync(`${D}nt/js/${v}-${b}.json`,JSON.stringify(rows));}
 n+=rows.length; if(dir!=="none")setDown({P,dir,text:`${x.text}/${full}`,voice:x.pair,sources:[x.text,x.pair,"macula-greek",EWT],reader,rows}); }}
console.log(which,"places",n);
