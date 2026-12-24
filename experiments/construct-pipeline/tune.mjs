// node tune.mjs <tables dir> <variants> : on development books only. For each variant, the share of real sentences accepted and of each corruption refused, over a grid of thresholds.
import fs from 'node:fs';import {load,look} from './check-first-tries.mjs';import {evalset} from './evalset.mjs';import {KINDS} from './corrupt.mjs';
const [dir,vs]=process.argv.slice(2),E=evalset('dev',30,'dev');console.log('development sentences',E.length,'with corruption:',KINDS.map(k=>k+' '+E.filter(e=>e.bad[k]).length).join(', '));
const CS=[1,2,3,5,8,12,20,30,50,80],CDS=[0,1,2,3,5,10,20,40],best=[];
for(const v of vs.split(',')){const T=load(dir,v[0],+v[1]),real=E.map(e=>look(T,e.R)),bad=Object.fromEntries(KINDS.map(k=>[k,E.filter(e=>e.bad[k]).map(e=>look(T,e.bad[k].R))]));
 const ok=(L,C,CD)=>L.minRun>=C&&(CD===0||L.minDep>=CD)&&!L.form.length;
 console.log(`\n== ${v}   (form-before alone refuses ${(100*real.filter(L=>L.form.length).length/real.length).toFixed(2)}% of real sentences, ${(100*bad.aan.filter(L=>L.form.length).length/bad.aan.length).toFixed(1)}% of a/an swaps)`);
 for(const C of CS)for(const CD of CDS){const acc=real.filter(L=>ok(L,C,CD)).length/real.length,rej=KINDS.map(k=>bad[k].filter(L=>!ok(L,C,CD)).length/bad[k].length),mean=rej.reduce((a,b)=>a+b,0)/4;best.push({v,C,CD,acc,rej,mean})}
 for(const C of CS){const row=best.filter(b=>b.v===v&&b.C===C&&[0,2,5,20].includes(b.CD)).map(b=>`CD${b.CD}: acc ${(100*b.acc).toFixed(1)} rej ${b.rej.map(x=>(100*x).toFixed(0)).join('/')}`);console.log(` C${String(C).padEnd(3)} ${row.join('  |  ')}`)}}
const okB=best.filter(b=>b.acc>=.96).sort((a,b)=>b.mean-a.mean);console.log('\nbest with at least 96% of real development sentences accepted (refused: swap/a-an/function/comma):');for(const b of okB.slice(0,12))console.log(` ${b.v} C${b.C} CD${b.CD}  accepted ${(100*b.acc).toFixed(1)}%  refused ${b.rej.map(x=>(100*x).toFixed(0)).join('/')}  mean ${(100*b.mean).toFixed(1)}`);
fs.writeFileSync(`tune-${dir.replace(/\W/g,'')}.json`,JSON.stringify(best))
