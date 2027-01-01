import fs from "node:fs"; if (!process.env.PHAROS || !process.env.PHAROS.includes("trial")) { console.error("REFUSED: set PHAROS to a trial log (a folder with \"trial\" in its name): a read is written to the log it is handed"); process.exit(2); }
const T=JSON.parse(fs.readFileSync(process.argv[2],"utf8")), lang=process.argv[3]??"eng";
const { readSentences }=await import("../../reader/reading.js"); const R=await readSentences(T,{language:lang,lexicon:"hyperlexicon"});
T.forEach((t,i)=>{ const r=R.rowsOf(i); const rows=Array.isArray(r)?r:r?.rows??[]; console.log(t+"  "+rows.filter(x=>x.upos!=="PUNCT"&&x.deprel!=="det").map(x=>`${x.form}:${x.deprel}${x.karaka?":"+x.karaka:""}${x.upos==="VERB"?"{"+(x.feats??"").replace(/.*VerbForm=(\w+).*/,"$1")+"}":""}`).join(" ")); }); process.exit(0);
