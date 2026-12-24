// The seeded draw of test sentences from a book set, the same way for Part 1 and Part 3.
import {rng,shuffle,book,fit} from './lib.mjs';import {textOf} from './realize.mjs';import {splits,CLOSED} from './lib.mjs';import fs from 'node:fs';import {low} from './kinds.mjs';
const KEPT=new Set(JSON.parse(fs.readFileSync(new URL('./vocab.json',import.meta.url).pathname)).closed);
/** learned test of being English: a quarter of the words are closed-kind words the library keeps */
export const english=R=>{const W=R.filter(r=>r.upos!=='PUNCT');return W.filter(r=>CLOSED.has(r.upos)&&KEPT.has(r.upos+'|'+low(r.form))).length/W.length>=.25};
export function draw(set,prefix,each,{onlyEnglish=false}={}){const S=splits(),got={fiction:0,accounts:0,'papers-law':0},sample=[];for(const pass of [4,12,40])for(const [p,f,z,k] of S[set]){if(got[k]>=each)continue;const B=book(f).filter(fit).filter(R=>!onlyEnglish||english(R)),pick=shuffle(B,rng(prefix+'/'+p)).slice(0,pass);for(const R of pick){if(got[k]>=each)break;if(sample.some(s=>s.R===R||s.t===textOf(R)))continue;got[k]++;sample.push({p,k,R,t:textOf(R)})}}return sample}
