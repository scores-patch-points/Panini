// node learn.mjs <set> <variants e.g. A3,A4,B3,B4> : count what is attested in the saved readings of a set of training books. Reads only; writes tables-<set>/.
import fs from 'node:fs';import {book,splits} from './lib.mjs';import {Counts,Names} from './store.mjs';import {vocabOf,runs,formsBefore,depPairs,tokens} from './feats.mjs';
const [set,vs]=process.argv.slice(2),variants=vs.split(','),S=splits(),Vc=vocabOf(JSON.parse(fs.readFileSync('vocab.json'))),out=`tables-${set}`;fs.mkdirSync(out,{recursive:true});
const names=new Names(['^','$']),T=Object.fromEntries(variants.map(v=>[v,new Counts()])),fb=new Map(),fl=new Map(),dp=new Map(),dn=new Names(),DP=new Counts();let sents=0,toks=0;const t0=Date.now();
for(const [p,f] of S[set]){for(const R of book(f)){if(R.length<3)continue;sents++;toks+=R.length;const tk={A:null,B:null};for(const v of variants){const tt=tk[v[0]]??=tokens(R,Vc,v[0]);for(const x of runs(tt,+v[1],names,true))T[v].inc(x.key)}
  for(const x of formsBefore(R,Vc)){const k=x.g+'\t'+x.form+'\t'+x.next;fb.set(k,(fb.get(k)??0)+1);const k2=x.g+'\t'+x.form+'\t'+(x.next[0]??'$');fl.set(k2,(fl.get(k2)??0)+1)}
  for(const x of depPairs(R,Vc)){const [h,a,b]=x.key.split(' ');DP.inc((dn.id(h)*8192+dn.id(a))*8192+dn.id(b))}}
 if(names.l.length>=8192||dn.l.length>=8192)throw new Error('too many token names')}
const sizes={};for(const v of variants)sizes[v]=T[v].save(`${out}/runs-${v}`);sizes.dep=DP.save(`${out}/dep`);
fs.writeFileSync(`${out}/names.json`,JSON.stringify({names:names.l,dep:dn.l}));fs.writeFileSync(`${out}/forms-before.json`,JSON.stringify([...fb].filter(x=>x[1]>=2)));fs.writeFileSync(`${out}/forms-before-letter.json`,JSON.stringify([...fl]));
const info={set,books:S[set].length,sents,toks,seconds:(Date.now()-t0)/1000,peakMB:Math.round(process.resourceUsage().maxRSS/1024),tokenNames:names.l.length,depNames:dn.l.length,distinct:sizes,formsBefore:fb.size};fs.writeFileSync(`${out}/info.json`,JSON.stringify(info));console.log(JSON.stringify(info))
