// Shared pieces: seeded draws, reading a book's saved rows (read only), the splits.
import fs from 'node:fs';import zlib from 'node:zlib';import path from 'node:path';
export const HERE=path.dirname(new URL(import.meta.url).pathname);
/** a folder or file this work is HANDED by whoever runs it; with none it refuses (a repo never locates another) */
export const need=n=>{const v=process.env[n];if(!v)throw new Error(`${n} is not set. Hand it in: INSTANCE_ENV = the env.json of an instance that starts whole; READS_DIR = the folder of its saved readings; VOICE_RUN_DIR = the folder of the voice run`);return v};
const h32=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
export const rng=name=>{let a=h32('construct-1/'+name);return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
export const shuffle=(A,r)=>{const a=[...A];for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
/** every sentence of a book as rows [{id,form,lemma,upos,feats,head,deprel}] */
export function book(file){const out=[];let t;try{t=zlib.gunzipSync(fs.readFileSync(file)).toString('utf8')}catch{return out}for(const l of t.split('\n')){if(!l)continue;try{out.push(JSON.parse(l.slice(17)))}catch{}}return out}
export const base=r=>String(r.deprel).split(':')[0];
export const CLOSED=new Set(['DET','ADP','CCONJ','SCONJ','PRON','AUX','PART','PUNCT']); // the parse's own closed kinds
/** a sentence fit to test on: one root, 5 to 40 words, heads inside, begins with a word */
export function fit(R){const W=R.filter(r=>r.upos!=='PUNCT');if(W.length<5||W.length>40)return false;if(R[0].upos==='PUNCT')return false;if(R.filter(r=>r.head===0).length!==1)return false;for(const r of R){if(r.head<0||r.head>R.length||r.head===r.id)return false;if(r.form==='_'||/[_|<>{}=\[\]]/.test(r.form))return false}const last=R.at(-1);return last.upos==='PUNCT'}
export const splits=()=>JSON.parse(fs.readFileSync(path.join(HERE,'splits.json')));
