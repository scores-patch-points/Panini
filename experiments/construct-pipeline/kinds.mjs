// What a token is to the check: the written word itself for the parse's closed kinds (when it is common enough to have been seen), else its kind with its form features.
import {CLOSED,base} from './lib.mjs';
export const low=w=>String(w).toLowerCase().replace(/[’‘]/g,"'").replace(/[“”]/g,'"');
const feat=(f,n)=>{const i=f.indexOf(n+'=');if(i<0)return '';const j=f.indexOf('|',i);return f.slice(i+n.length+1,j<0?undefined:j)};
export function kindOf(r){const f=r.feats??'';switch(r.upos){case 'NOUN':case 'PROPN':return r.upos+(feat(f,'Number')==='Plur'?'.p':'');case 'VERB':case 'AUX':return r.upos+'.'+feat(f,'VerbForm')+'.'+feat(f,'Tense')+(feat(f,'Person')==='3'&&feat(f,'Number')==='Sing'?'.3':'');case 'ADJ':case 'ADV':{const d=feat(f,'Degree');return r.upos+(d&&d!=='Pos'?'.'+d:'')}default:return r.upos}}
/** variant A: closed kinds as words. variant B: also the commonest adverbs as words */
export const tokA=(r,V)=>CLOSED.has(r.upos)&&V.closed.has(r.upos+'|'+low(r.form))?low(r.form):kindOf(r);
export const tokB=(r,V)=>r.upos==='ADV'&&V.adv.has(low(r.form))?low(r.form):tokA(r,V);
/** a dependent as its head sees it: its relation, and the word itself when it is a kept word */
export const depTok=(r,V)=>{const t=tokB(r,V);return base(r)+(t===low(r.form)?'='+t:'/'+r.upos)};
