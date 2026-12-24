// THE STRICT CHECK (as frozen). Not the parser: it never builds a reading. It asks whether what is written is MISSING WHERE THE LIBRARY WOULD HAVE WRITTEN IT,
// in three learned tables, and says which and where:
//   runs     three neighbouring tokens (closed-kind words and the commonest adverbs as themselves, other words as their kind with form features)
//   order    around each head, neighbouring pairs in the row of its dependents (needs the tree, which construction has from the meaning)
//   forms    a closed-kind lemma that the library writes in more than one form under the same features (a/an, will/'ll/wo, not/n't ...): which form before which next word,
//            and, when that next word is too rare to say, before which first letter
// "Missing where expected": by how often its parts are written, the thing should have been seen E times; it was seen far fewer. Measure = E / (seen + 0.5).
import fs from 'node:fs';import {Counts,Names,V} from './store.mjs';import {vocabOf,formsBefore,depPairs,tokens} from './feats.mjs';
const add=(m,k,c)=>m.set(k,(m.get(k)??0)+c);
export function load(dir,variant='B',vocabFile=`${dir}/vocab.json`){if(!fs.existsSync(vocabFile))vocabFile=new URL('./vocab.json',import.meta.url).pathname;const nm=JSON.parse(fs.readFileSync(`${dir}/names.json`)),T={variant,Vc:vocabOf(JSON.parse(fs.readFileSync(vocabFile))),names:new Names(nm.names),dn:new Names(nm.dep),runs:Counts.load(`${dir}/runs-${variant}3`),dep:Counts.load(`${dir}/dep`),P:new Map(),Sk:new Map(),U:new Map(),N:0,A:new Map(),B:new Map(),H:new Map(),fb:new Map(),fl:new Map()};
 for(const sh of T.runs.s)for(const [k,c] of sh){const cc=k%V,ab=Math.floor(k/V),b=ab%V,a=Math.floor(ab/V);add(T.P,b*V+cc,c);add(T.Sk,a*V+cc,c);add(T.U,cc,c);T.N+=c}
 for(const sh of T.dep.s)for(const [k,c] of sh){const b=k%V,ha=Math.floor(k/V),h=Math.floor(ha/V);add(T.A,ha,c);add(T.B,h*V+b,c);add(T.H,h,c)}
 const put=(M,file)=>{if(!fs.existsSync(file))return false;for(const [k,c] of JSON.parse(fs.readFileSync(file))){const [g,form,next]=k.split('\t'),m=M.get(g+'\t'+next)??M.set(g+'\t'+next,new Map()).get(g+'\t'+next);m.set(form,(m.get(form)??0)+c)}return true};
 put(T.fb,`${dir}/forms-before.json`);if(!put(T.fl,`${dir}/forms-before-letter.json`))for(const [k,m] of T.fb){const [g,next]=k.split('\t'),q=g+'\t'+(next[0]??'$'),z=T.fl.get(q)??T.fl.set(q,new Map()).get(q);for(const [f,c] of m)z.set(f,(z.get(f)??0)+c)}
 return T}
let EACH=null;const worse=(m,s,at,what,seen,exp)=>{if(EACH)EACH(m.k,s,at);if(s>m.s){m.s=s;m.at=at;m.what=what;m.seen=seen;m.exp=exp}};
/** the worst case of each measure in one sentence. R: rows in the order written (id, form, lemma, upos, feats, head, deprel). tree=false: the heads are not to be trusted, order around a head is not judged */
export function look(T,R,{tree=true}={}){const tk=tokens(R,T.Vc,T.variant),names=['^','^',...tk,'$'],ids=names.map(t=>T.names.peek(t)),z=k=>({k,s:0,at:-1,what:'',seen:0,exp:0}),o={pair:z('pair'),mid:z('mid'),side:z('side'),order:z('order'),form:[]},u=x=>T.U.get(x)??0;
 for(let i=2;i<ids.length;i++){const a=ids[i-2],b=ids[i-1],c=ids[i],at=Math.min(i-2,R.length-1);if(b<0||c<0)continue;const bc=T.P.get(b*V+c)??0,e2=u(b)*u(c)/T.N;worse(o.pair,e2/(bc+.5),at,names[i-1]+' '+names[i],bc,e2);if(a<0)continue;
  const abc=T.runs.get((a*V+b)*V+c),ab=T.P.get(a*V+b)??0,w=names.slice(i-2,i+1).join(' '),em=(T.Sk.get(a*V+c)??0)*u(b)/T.N,el=ab*u(c)/T.N,er=u(a)*bc/T.N;worse(o.mid,em/(abc+.5),Math.max(0,at-1),w,abc,em);worse(o.side,el/(abc+.5),at,w,abc,el);worse(o.side,er/(abc+.5),at,w,abc,er)}
 if(tree)for(const x of depPairs(R,T.Vc)){const [h,a,b]=x.key.split(' '),i=T.dn.peek(h),j=T.dn.peek(a),k=T.dn.peek(b);if(i<0||j<0||k<0)continue;const hn=T.H.get(i)??0;if(!hn)continue;const exp=(T.A.get(i*V+j)??0)*(T.B.get(i*V+k)??0)/hn,seen=T.dep.get((i*V+j)*V+k);worse(o.order,exp/(seen+.5),x.at,x.key,seen,exp)}
 for(const x of formsBefore(R,T.Vc)){const say=(m,by)=>{const mine=m.get(x.form)??0;let best=0,bw='';for(const [f,c] of m)if(f!==x.form&&c>best){best=c;bw=f}if(mine*20<best&&(!T.formSeenBelow||mine<T.formSeenBelow))o.form.push({at:x.at,wrote:x.form,library:bw,before:x.next,by,seen:mine,other:best})};
  const m=T.fb.get(x.g+'\t'+x.next),tot=m?[...m.values()].reduce((p,q)=>p+q,0):0;if(tot>=5)say(m,'word');else{const l=T.fl.get(x.g+'\t'+(x.next[0]??'$'));if(l&&[...l.values()].reduce((p,q)=>p+q,0)>=200)say(l,'first letter')}}
 return o}
/** the verdict. S: thresholds {pair, mid, side, order}; a missing or zero one is not used. Returns {ok, why:[{what, at, word, pattern, seen, expected}]} */
export function judge(T,R,S,{tree=true}={}){const L=look(T,R,{tree}),why=[],say=(k,what)=>{if(S[k]&&L[k].s>=S[k])why.push({what,at:L[k].at,word:R[L[k].at]?.form,pattern:L[k].what,seen:L[k].seen,expected:+L[k].exp.toFixed(1)})};
 say('pair','two neighbours never written together');say('mid','a word in a place it is not written');say('side','a run of three not written');if(tree)say('order','order around a head');
 for(const f of L.form)why.push({what:'form',at:f.at,word:R[f.at]?.form,pattern:`"${f.wrote} ${f.before}" seen ${f.seen}; "${f.library}" there ${f.other} (by ${f.by})`,seen:f.seen,expected:f.other});return {ok:!why.length,why,L}}
/** how far a wording is from acceptable, as one number: every place over its threshold adds the log of how far over; a refused form adds 3. 0 = accepted */
export function badness(T,R,S,{tree=true}={}){let b=0;EACH=(k,s)=>{if(S[k]&&s>=S[k])b+=Math.log2(s/S[k])+1};const L=look(T,R,{tree});EACH=null;return b+3*L.form.length}
