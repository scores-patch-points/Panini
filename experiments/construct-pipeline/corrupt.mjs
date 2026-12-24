// One seeded fault put into a real sentence. Rows keep their ids and heads; only the order or one written form changes.
import {CLOSED} from './lib.mjs';import {low} from './kinds.mjs';
const pick=(a,r)=>a[Math.floor(r()*a.length)];
export const KINDS=['swap','aan','function','comma'];
export function corrupt(kind,R,r,Vx){
 if(kind==='swap'){const c=[];for(let i=0;i+1<R.length;i++)if(R[i].upos!=='PUNCT'&&R[i+1].upos!=='PUNCT'&&low(R[i].form)!==low(R[i+1].form))c.push(i);if(!c.length)return null;const i=pick(c,r),o=[...R];[o[i],o[i+1]]=[o[i+1],o[i]];return {R:o,at:i}}
 if(kind==='aan'){const c=[];R.forEach((x,i)=>{if(x.upos==='DET'&&low(x.lemma)==='a'&&(low(x.form)==='a'||low(x.form)==='an')&&R[i+1]&&R[i+1].upos!=='PUNCT')c.push(i)});if(!c.length)return null;const i=pick(c,r),o=[...R],w=low(R[i].form)==='a'?'an':'a';o[i]={...R[i],form:/^[A-Z]/.test(R[i].form)?w[0].toUpperCase()+w.slice(1):w};return {R:o,at:i}}
 if(kind==='function'){const c=[];R.forEach((x,i)=>{if(CLOSED.has(x.upos)&&x.upos!=='PUNCT'&&Vx.byKind.get(x.upos)?.some(y=>y[0]===low(x.form)))c.push(i)});if(!c.length)return null;const i=pick(c,r),L=Vx.byKind.get(R[i].upos).filter(y=>y[0]!==low(R[i].form));if(!L.length)return null;const tot=L.reduce((a,y)=>a+y[1],0);let z=r()*tot,w=L[0][0];for(const y of L){z-=y[1];if(z<=0){w=y[0];break}}const o=[...R];o[i]={...R[i],form:w,lemma:w};return {R:o,at:i}}
 if(kind==='comma'){const c=[];R.forEach((x,i)=>{if(x.form===','&&i>0&&i<R.length-1)c.push(i)});if(!c.length)return null;const i=pick(c,r),rest=R.filter((_,j)=>j!==i),spots=[];for(let p=1;p<rest.length;p++){const orig=i;if(p===orig)continue;if(Math.abs(p-orig)>3)continue;if(rest[p-1].upos==='PUNCT'||rest[p].upos==='PUNCT')continue;spots.push(p)}if(!spots.length)return null;const p=pick(spots,r),o=[...rest.slice(0,p),R[i],...rest.slice(p)];return {R:o,at:p}}
 return null}
