// translated-grade.mjs — bags of obl roles per sentence, a target language against the same sentence in English (UD PUD). Prints one JSON line.
// A check for languages with no hand-labelled roles; the English reading is the giver and is itself imperfect. Relation subtypes are removed before labelling.
//   env: ZENODOTUS, UD_TREEBANKS, KHORA_PRIORS_DIR;  node translated-grade.mjs <stem> <PUD .conllu> [rotate: misalign the pairing, as a control]
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const need=(k)=>{const v=process.env[k]; if(!v) throw new Error(`set ${k}`); return v;}; const T=need("UD_TREEBANKS");
const {karakaRows,KARAKAS}=await import(pathToFileURL(path.join(need("ZENODOTUS"),"native/adapters/text/karaka-total.mjs")).href);
const [stem,file,rotate="0"]=process.argv.slice(2), ROLES=new Set(KARAKAS.filter(k=>k!=="kartṛ"&&k!=="karman"));
const read=(f,s)=>{const m=new Map(); for(const b of fs.readFileSync(f,"utf8").split("\n\n")){const id=b.match(/# sent_id = (\S+)/)?.[1]; if(!id)continue; const rows=b.split("\n").filter(l=>l&&l[0]!=="#").map(l=>l.split("\t")).filter(x=>/^\d+$/.test(x[0])).map(x=>({id:+x[0],form:x[1],lemma:x[2],upos:x[3],xpos:x[4],feats:x[5],head:+x[6],deprel:x[7].split(":")[0]}));
 const obl=karakaRows(rows,{stem:s}).filter(r=>r.deprel==="obl"); m.set(id,{bag:obl.map(r=>r.karaka).filter(k=>ROLES.has(k)).sort(),obls:obl.length});} return m;};
const en=read(`${T}/UD_English-PUD/en_pud-ud-test.conllu`,"eng"), tg=read(file,stem);
const ids=[...tg.keys()].filter(i=>en.has(i)), enIds=ids.map((_,i)=>ids[(i+ +rotate)%ids.length]);
let hit=0,t=0,e=0,head=0; const bags=[];
ids.forEach((id,i)=>{const a=tg.get(id).bag, b=en.get(enIds[i]).bag, left=[...b]; let h=0; for(const x of a){const j=left.indexOf(x); if(j>=0){left.splice(j,1);h++;}} hit+=h;t+=a.length;e+=b.length; if(left.length&&tg.get(id).obls>a.length)head++; bags.push(a.join(","));});
const p=t?hit/t:0, r=e?hit/e:0; console.log(JSON.stringify({sentences:ids.length,targetRoles:t,englishRoles:e,precision:p,recall:r,f1:p+r?2*p*r/(p+r):0,headroom:head,bags}));
