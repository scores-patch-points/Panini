// The installed realizer, called as it is, with handles on each stage so one stage at a time can be given its right answer.
import fs from 'node:fs';import zlib from 'node:zlib';import path from 'node:path';import {pathToFileURL as U} from 'node:url';import {need} from './lib.mjs';
export const env=JSON.parse(fs.readFileSync(need('INSTANCE_ENV')));const at=f=>U(path.join(env.PANINI_HOME,'reader',f)).href;
export const {toEot,annotationFromMeaning,linearize,measureOrder,measurePairs,kendallTau}=await import(at('kernel/eot-rich.js'));
export const {realizeToken,learnForms,normFeats}=await import(at('kernel/eot-realize.js'));
export const grammar=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(env.KHORA_PRIORS_DIR,'ud-grammar-eng.json.gz'))));
export const forms=new Map(Object.entries(grammar.forms));
const cell=x=>x==null||x===''?'_':String(x);
/** the sentence as written, from the rows' own places */
export const textOf=R=>{let t='';R.forEach((r,i)=>{if(i&&(r.start==null||R[i-1].end==null||r.start>R[i-1].end))t+=' ';t+=r.form});return t};
export const record=R=>toEot({lines:R.map(r=>[r.id,r.form,r.lemma,r.upos,'_',r.feats,r.head,r.deprel,'_','_'].map(cell).join('\t')),text:textOf(R),sentId:'s',tokens:R.map(r=>({...r,feats:cell(r.feats),deprel:String(r.deprel),deps:'_'})),empty:[]},{language:'eng'});
/** {rows, order, tok} : the words the meaning holds, the order the grammar gives, the written form of each */
export function realize(R,{params=grammar.order,pairs=null,formTable=forms}={}){const rec=record(R),rows=annotationFromMeaning(rec),order=linearize(rows,params,pairs?{pairs}:{}),tok=new Map(rows.map(r=>[r.key,realizeToken(r,formTable)]));return {rec,rows,order,tok,keyOfId:rec.surface.keyOfId}}
const ATT=new Set(["'s","'","n't","'d","'ve","'ll","'re","'m","’s","’","n’t","’d","’ve","’ll","’re","’m"]);
/** tokens to a line of text the way the installed realizeRecord does: attached endings closed up, first letter raised, the last mark kept */
export function line(tokens,final='.'){let t='';for(const w of tokens){if(ATT.has(w.toLowerCase())||/^[,.;:!?)”’]+$/.test(w)){t=t.replace(/\s+$/,'')+w;continue}if(t&&!/[(“]$/.test(t))t+=' ';t+=w}t=t.trim();if(t)t=t[0].toUpperCase()+t.slice(1);return t?t+final:''}
