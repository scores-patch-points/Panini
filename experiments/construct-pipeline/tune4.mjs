// node tune4.mjs <tables dir> : development books only. Chooses the variant and the four thresholds: most corruptions refused with at least 96% of real development sentences accepted.
import fs from 'node:fs';import {load,look} from './check.mjs';import {evalset} from './evalset.mjs';import {KINDS} from './corrupt.mjs';
const dir=process.argv[2],E=evalset('dev',30,'dev'),TH=[0,20,40,80,150,300,600,1200,2500,5000],TD=[0,20,30,50,80,120,200,350,600,1000],all=[];console.log('development sentences',E.length);
for(const v of ['A','B']){const T=load(dir,v),real=E.map(e=>look(T,e.R)),bad=Object.fromEntries(KINDS.map(k=>[k,E.filter(e=>e.bad[k]).map(e=>look(T,e.bad[k].R))]));
 console.log(`${v}: form table alone refuses ${(100*real.filter(L=>L.form.length).length/real.length).toFixed(2)}% of real, ${(100*bad.aan.filter(L=>L.form.length).length/bad.aan.length).toFixed(1)}% of a/an swaps`);
 const ok=(L,S)=>!(S.pair&&L.pair.s>=S.pair)&&!(S.mid&&L.mid.s>=S.mid)&&!(S.side&&L.side.s>=S.side)&&!(S.order&&L.order.s>=S.order)&&!L.form.length;
 for(const pair of TH)for(const mid of TH)for(const side of TH)for(const order of TD){const S={pair,mid,side,order},acc=real.filter(L=>ok(L,S)).length/real.length;if(acc<.96)continue;const rej=KINDS.map(k=>bad[k].filter(L=>!ok(L,S)).length/bad[k].length);all.push({v,S,acc,rej,mean:rej.reduce((a,b)=>a+b,0)/4})}}
all.sort((a,b)=>b.mean-a.mean||b.acc-a.acc);console.log('best (refused: swap/a-an/function/comma):');for(const b of all.slice(0,10))console.log(` ${b.v} ${JSON.stringify(b.S)}  accepted ${(100*b.acc).toFixed(1)}%  refused ${b.rej.map(x=>(100*x).toFixed(0)).join('/')}  mean ${(100*b.mean).toFixed(1)}`);
for(const v of ['A','B']){const b=all.find(x=>x.v===v);if(b)console.log(`best ${v}: ${JSON.stringify(b.S)} accepted ${(100*b.acc).toFixed(1)} refused ${b.rej.map(x=>(100*x).toFixed(0)).join('/')}`)}
fs.writeFileSync(`tune4-${dir.replace(/\W/g,'')}.json`,JSON.stringify(all.slice(0,50)))
