// node voice-draw.mjs : 80 of the voice run's reworded sentences by seed (40 from try five, 40 from try six), shown alone for marking before the check sees them.
import fs from 'node:fs';import {rng,shuffle,need} from './lib.mjs';const V=need('VOICE_RUN_DIR')+'/',out=[];
for(const f of ['try5-pairs.json','try6-pairs.json']){const P=JSON.parse(fs.readFileSync(V+f)).map(([t,why])=>{const [src,re]=t.split('\n');return {f,src,re,why}}).filter(x=>x.re&&x.re!==x.src);const seen=new Set(),U=P.filter(x=>!seen.has(x.re)&&seen.add(x.re));out.push(...shuffle(U,rng('voice/'+f)).slice(0,40))}
fs.writeFileSync('voice-80.json',JSON.stringify(out));fs.writeFileSync('voice-80-blind.txt',out.map((x,i)=>`${i+1}. ${x.re}`).join('\n')+'\n');console.log(out.length)
