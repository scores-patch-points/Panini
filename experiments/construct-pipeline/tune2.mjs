// node tune2.mjs <tables dir> : development books only; the "missing where expected" rule. Chooses variant, window and thresholds.
import fs from 'node:fs';import {load2,look2} from './check-first-tries.mjs';import {evalset} from './evalset.mjs';import {KINDS} from './corrupt.mjs';
const dir=process.argv[2],E=evalset('dev',30,'dev'),TH=[0,3,5,8,12,20,30,50,80,120,200,350,600,1000,2000,5000],all=[];console.log('development sentences',E.length);
for(const v of ['A','B']){const T=load2(dir,v,[3,4]),real=E.map(e=>look2(T,e.R)),bad=Object.fromEntries(KINDS.map(k=>[k,E.filter(e=>e.bad[k]).map(e=>look2(T,e.bad[k].R))]));
 const ok=(L,t3,t4,td)=>!(t3&&L.run[3].s>=t3)&&!(t4&&L.run[4].s>=t4)&&!(td&&L.dep.s>=td)&&!L.form.length;
 for(const t3 of TH)for(const t4 of TH)for(const td of TH){const acc=real.filter(L=>ok(L,t3,t4,td)).length/real.length;if(acc<.9)continue;const rej=KINDS.map(k=>bad[k].filter(L=>!ok(L,t3,t4,td)).length/bad[k].length);all.push({v,t3,t4,td,acc,rej,mean:rej.reduce((a,b)=>a+b,0)/4})}
 const one=(name,f)=>{console.log(`\n${v} ${name} alone: threshold -> accepted, refused swap/a-an/function/comma`);for(const t of TH.slice(1)){const acc=real.filter(L=>f(L,t)).length/real.length,rej=KINDS.map(k=>bad[k].filter(L=>!f(L,t)).length/bad[k].length);console.log(`  ${String(t).padStart(5)}  ${(100*acc).toFixed(1)}  ${rej.map(x=>(100*x).toFixed(0)).join('/')}`)}};
 one('runs of 3',(L,t)=>L.run[3].s<t);one('runs of 4',(L,t)=>L.run[4].s<t);one('order around a head',(L,t)=>L.dep.s<t)}
const good=all.filter(b=>b.acc>=.96).sort((a,b)=>b.mean-a.mean);console.log('\nbest with at least 96% of real development sentences accepted:');for(const b of good.slice(0,15))console.log(` ${b.v} t3 ${b.t3} t4 ${b.t4} td ${b.td}  accepted ${(100*b.acc).toFixed(1)}%  refused ${b.rej.map(x=>(100*x).toFixed(0)).join('/')}  mean ${(100*b.mean).toFixed(1)}`);
fs.writeFileSync(`tune2-${dir.replace(/\W/g,'')}.json`,JSON.stringify(good.slice(0,200)))
