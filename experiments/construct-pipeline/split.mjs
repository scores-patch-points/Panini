// node split.mjs : the books of each set, by seed. Books with the same saved size as a test book are kept out of training (the library holds some books twice).
import fs from 'node:fs';import {rng,shuffle,need} from './lib.mjs';
const M=JSON.parse(fs.readFileSync('manifest.json')).filter(x=>!x[0].startsWith('11-multi-language')&&x[0].endsWith('.txt')&&x[2]>2000);
const V=need('VOICE_RUN_DIR')+'/',voice=new Set([...JSON.parse(fs.readFileSync(V+'fresh-books.js')),...JSON.parse(fs.readFileSync(V+'source-books.js'))].map(x=>x[2]));
const is=(re)=>M.filter(x=>re.test(x[0]));
const dialect=is(/slave-narratives-wpa\/|Work-Projects-Administration-Slave-Narratives/),early=is(/folger-shakespeare\/|Complete_Works_of_Shakespeare|marlowe\//);
const taken=new Set([...dialect,...early].map(x=>x[0]));for(const x of M)if(voice.has(x[0]))taken.add(x[0]);
const kind=p=>/^(01-literature-books|15-western-canon)\//.test(p)?'fiction':/^20-first-person-voices\//.test(p)?'accounts':/^(05-academic-papers|06-government-legal)\//.test(p)?'papers-law':null;
const pool=shuffle(M.filter(x=>!taken.has(x[0])),rng('books'));
const part1=[],part3=[],per={fiction:0,accounts:0,'papers-law':0},per3={fiction:0,accounts:0,'papers-law':0};
for(const x of pool){const k=kind(x[0]);if(!k||x[2]<20000)continue;if(k==='fiction'?per[k]<30:per[k]<70){per[k]++;part1.push([...x,k]);taken.add(x[0])}else if(k==='fiction'?per3[k]<25:per3[k]<60){per3[k]++;part3.push([...x,k]);taken.add(x[0])}}
const rest=pool.filter(x=>!taken.has(x[0])),held=rest.slice(0,300),dev=rest.slice(300,400);for(const x of [...held,...dev])taken.add(x[0]);
const testSizes=new Set([...dialect,...early,...part1,...part3,...held,...dev,...M.filter(x=>voice.has(x[0]))].map(x=>x[2]));
const train=rest.slice(400).filter(x=>!testSizes.has(x[2]));
const S={part1,part3,held,dev,dialect,early,train,vocab:train.slice(0,600),tune:train.slice(0,1000)};
fs.writeFileSync('splits.json',JSON.stringify(S));for(const [k,v] of Object.entries(S))console.log(k.padEnd(8),String(v.length).padStart(5),'books',(v.reduce((a,x)=>a+x[2],0)/1e6).toFixed(0),'MB');console.log('voice books left out',[...voice].filter(p=>M.some(x=>x[0]===p)).length,'; same-size twins dropped from training',rest.slice(400).length-train.length)
