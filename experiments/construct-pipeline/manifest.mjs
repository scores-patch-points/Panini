// node manifest.mjs : which library books have saved readings, by shelf. Reads only.
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {need} from './lib.mjs';
const env=JSON.parse(fs.readFileSync(need('INSTANCE_ENV')));
const L=JSON.parse(fs.readFileSync(path.join(env.LIBRARY_INDEX,'texts.json')));const texts=L.texts??L;
const dir=need('READS_DIR'),sha=x=>createHash('sha1').update(x).digest('hex');
const out=[],shelf=new Map();
for(const t of texts){const p=t[0],h=sha(p),f=path.join(dir,h.slice(0,2),h+'.gz');let z=0;try{z=fs.statSync(f).size}catch{}const s=p.split('/')[0],e=shelf.get(s)??shelf.set(s,{all:0,read:0,bytes:0}).get(s);e.all++;if(z){e.read++;e.bytes+=z;out.push([p,f,z])}}
fs.writeFileSync('manifest.json',JSON.stringify(out));console.log('texts',texts.length,'with saved readings',out.length);for(const [s,e] of [...shelf].sort())console.log(s.padEnd(28),String(e.read).padStart(6),'/',String(e.all).padStart(6),(e.bytes/1e6).toFixed(0)+' MB');console.log(JSON.stringify(texts[0]).slice(0,200))
