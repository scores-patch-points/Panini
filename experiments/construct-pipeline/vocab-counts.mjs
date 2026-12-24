// node vocab-counts.mjs : how often each kept closed-kind word is written, for drawing replacement function words by how common they are (same 600 books as vocab.mjs).
import fs from 'node:fs';import {book,splits,CLOSED} from './lib.mjs';import {low} from './kinds.mjs';
const S=splits(),J=JSON.parse(fs.readFileSync('vocab.json')),keep=new Set(J.closed),c=new Map();for(const [p,f] of S.vocab)for(const R of book(f))for(const r of R){if(!CLOSED.has(r.upos)||r.upos==='PUNCT')continue;const k=r.upos+'|'+low(r.form);if(keep.has(k))c.set(k,(c.get(k)??0)+1)}
fs.writeFileSync('vocab-counts.json',JSON.stringify([...c]));console.log(c.size)
