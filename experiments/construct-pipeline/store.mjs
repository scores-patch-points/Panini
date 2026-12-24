// A count per numeric key, in 256 shards so no one Map grows past what the engine holds; saved as raw keys and counts.
import fs from 'node:fs';
export class Counts{constructor(){this.s=Array.from({length:256},()=>new Map())}
 inc(k){const m=this.s[k%256];m.set(k,(m.get(k)??0)+1)} get(k){return this.s[k%256].get(k)??0}
 get size(){let n=0;for(const m of this.s)n+=m.size;return n}
 save(file,min=1){let n=0;for(const m of this.s)for(const v of m.values())if(v>=min)n++;const K=new Float64Array(n),C=new Uint32Array(n);let i=0;for(const m of this.s)for(const [k,v] of m)if(v>=min){K[i]=k;C[i++]=v}const o=K.map((_,j)=>j).sort((a,b)=>K[a]-K[b]);fs.writeFileSync(file+'.keys',Buffer.from(Float64Array.from(o,j=>K[j]).buffer));fs.writeFileSync(file+'.counts',Buffer.from(Uint32Array.from(o,j=>C[j]).buffer));return n}
 static load(file){const c=new Counts(),kb=fs.readFileSync(file+'.keys'),cb=fs.readFileSync(file+'.counts'),K=new Float64Array(kb.buffer,kb.byteOffset,kb.length/8),C=new Uint32Array(cb.buffer.slice(cb.byteOffset,cb.byteOffset+cb.length));for(let i=0;i<K.length;i++)c.s[K[i]%256].set(K[i],C[i]);return c}}
/** string -> small whole number, growing as met */
export class Names{constructor(list=[]){this.m=new Map(list.map((x,i)=>[x,i]));this.l=[...list]} id(x){let i=this.m.get(x);if(i===undefined){i=this.l.length;this.m.set(x,i);this.l.push(x)}return i} has(x){return this.m.has(x)} peek(x){return this.m.get(x)??-1}}
export const V=8192;
