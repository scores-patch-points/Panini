// THE WAY BACK AS STAGES. meaning -> words and forms -> order -> surface -> strict check -> (next candidate) . Read-back is done by the caller with the real reader.
// Each stage leaves a line in `trail`, so the wording can be walked back down.
import fs from 'node:fs';import zlib from 'node:zlib';import {record,annotationFromMeaning,linearize,realizeToken,grammar,forms as installedForms,normFeats,line} from './realize.mjs';import {judge,badness,look} from './check.mjs';
export const library=()=>JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('./grammar-library.json.gz',import.meta.url).pathname)));
const slim=f=>(f??'').split('|').filter(x=>/^(VerbForm|Tense|Degree|Number|Case|PronType|Poss)=/.test(x)).sort().join('|');
/** stage FORM: the library's own form for this word under these features, then under the features that decide a form, then the installed rules */
export function formOf(row,G){const lemma=String(row.lemma??'');if(G){const a=G.forms[`${row.upos}|${lemma}|${row.feats}`];if(a!==undefined)return [a,'library form'];const b=G.formsBack[`${row.upos}|${lemma}|${slim(row.feats)}`];if(b!==undefined)return [b,'library form, fewer features']}return [realizeToken(row,installedForms),'installed']}
/** rows in a given order as the check reads them */
const asRows=(rows,order,tok,num,final)=>{const by=new Map(rows.map(r=>[r.key,r])),R=order.map(k=>{const r=by.get(k);return {id:num.get(k),form:tok.get(k),lemma:r.lemma,upos:r.upos,feats:r.feats||'_',head:r.head?num.get(r.head):0,deprel:r.deprel??'root'}});if(final){const root=R.find(r=>r.head===0);R.push({id:rows.length+1,form:final,lemma:final,upos:'PUNCT',feats:'_',head:root?root.id:0,deprel:'punct'})}return R};
/** per head: its dependents and itself in the order they stand */
function rowsOfHeads(rows,order){const pos=new Map(order.map((k,i)=>[k,i])),H=new Map();for(const r of rows){if(!r.head)continue;(H.get(r.head)??H.set(r.head,[r.head]).get(r.head)).push(r.key)}for(const [h,a] of H)a.sort((x,y)=>pos.get(x)-pos.get(y));return H}
function flat(H,root){const out=[],go=k=>{const a=H.get(k);if(!a){out.push(k);return}for(const x of a)x===k?out.push(k):go(x)};go(root);return out}
/** construct(R as read, {G, T, F, fixForms, fixOrder}) -> {text, tokens, order, accepted, trail} */
export function construct(Rread,{G=null,T=null,F=null,fixForms=true,fixOrder=true,steps=8}={}){const rec=record(Rread),rows=annotationFromMeaning(rec),trail=[],num=new Map(rows.map((r,i)=>[r.key,i+1])),tok=new Map();
 for(const r of rows){const [w,how]=fixForms?formOf(r,G):[realizeToken(r,installedForms),'installed'];tok.set(r.key,w);if(how!=='installed')trail.push({stage:'form',word:w,how})}
 const lastRow=Rread.at(-1),final=lastRow.upos==='PUNCT'&&/^[.!?…]+$/.test(lastRow.form)?lastRow.form:'.',root=rows.find(r=>!r.head)?.key;
 const C=[['installed order',linearize(rows,grammar.order)]];if(G&&fixOrder){C.unshift(['library order with pairs',linearize(rows,G.order,{pairs:G.pairs})],['library order',linearize(rows,G.order)]);C.push(['installed order, library pairs',linearize(rows,grammar.order,{pairs:G.pairs})])}
 let pick=null;const fixA=R=>{if(!T||!fixForms)return R;const L=look(T,R,{tree:true});for(const f of L.form){const cap=/^\p{Lu}/u.test(R[f.at].form);R[f.at]={...R[f.at],form:cap?f.library[0].toUpperCase()+f.library.slice(1):f.library};trail.push({stage:'form before next word',wrote:f.wrote,now:f.library,before:f.before,by:f.by})}return R};
 if(!T){pick={name:C[0][0],order:C[0][1],R:asRows(rows,C[0][1],tok,num,final),accepted:null}}
 else{const tried=[];for(const [name,order] of C){const R=fixA(asRows(rows,order,tok,num,final)),b=badness(T,R,F.S);tried.push({name,order,R,b});trail.push({stage:'order',candidate:name,badness:+b.toFixed(2)});if(b===0)break}
  let best=tried.reduce((a,x)=>x.b<a.b?x:a);
  if(best.b>0&&fixOrder&&root){let cur=best;for(let s=0;s<steps&&cur.b>0;s++){const H=rowsOfHeads(rows,cur.order);let nx=null;for(const [h,a] of H)for(let i=0;i+1<a.length;i++){const a2=[...a];[a2[i],a2[i+1]]=[a2[i+1],a2[i]];const H2=new Map(H);H2.set(h,a2);const order=flat(H2,root);if(order.length!==cur.order.length)continue;const R=fixA(asRows(rows,order,tok,num,final)),b=badness(T,R,F.S);if(b<(nx?.b??cur.b))nx={name:cur.name+' + a swap the check asked for',order,R,b}}if(!nx)break;trail.push({stage:'order repair',badness:+nx.b.toFixed(2)});cur=nx}best=cur}
  const j=judge(T,best.R,F.S);pick={...best,accepted:j.ok,why:j.why}}
 const words=pick.R.filter(r=>r.upos!=='PUNCT').map(r=>r.form);return {text:line(words,final),order:pick.order,tok:new Map(pick.R.filter(r=>r.upos!=='PUNCT').map(r=>[[...num].find(([k,n])=>n===r.id)[0],r.form])),accepted:pick.accepted,why:pick.why??[],chosen:pick.name,trail,rec,rows}}
