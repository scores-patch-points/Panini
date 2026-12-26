# job.sh: everything up to the decision, on fitting and select sentences only, inside a farm job (sh /dictionary/with-dictionary sh eval/owed/job.sh). Nothing held-out is read.
export KHORA_PRIORS_DIR=/data/priors FOLD_UD_CODECS=/data/priors WIKTIONARY_PACK=/data/wiktionary/wiktionary-slim-2026-10-01-v2.pack WIKTIONARY_READER=/data/wiktionary/lookup.mjs WIKTIONARY_NO_FETCH=1
export PANINI_HOME=$PWD PANINI_READER=$PWD/reader FOLD_FEATCTX_DIR=$PWD/tables FOLD_SUPPORT_AUX=$PWD/tables/support-aux.json UD_TREEBANKS=/data/ud NODE_OPTIONS=--max-old-space-size=2600
O=owed-out; R=$O/rows; mkdir -p $R; L=$(node -e 'const fs=require("fs");const c=JSON.parse(fs.readFileSync("/data/priors/ud-codecs.json")).codecs;const h=new Set(fs.readdirSync("/data/ud"));console.log(Object.keys(c).filter(s=>h.has(c[s].treebank)).sort().join(","))'); echo "languages $L"
[ -d rows-in ] && cp -r rows-in/* $R/
for s in select fit; do node eval/owed/rows.mjs $s $R/$s --cap=${CAP:-3000} --languages=$L > $O/rows-$s.txt 2>&1; tail -20 $O/rows-$s.txt; done
for f in t x; do node eval/owed/marks.mjs fit $R/fit $R/select $O/params-$f.json --field=$f > $O/fit-$f.txt 2>&1; tail -15 $O/fit-$f.txt
  node eval/owed/marks.mjs score $R/fit $R/select $R/select $O/params-$f.json $O/select-$f.json --field=$f > $O/score-$f.txt 2>&1; tail -3 $O/score-$f.txt
  node eval/owed/marks.mjs score $R/fit $R/select $R/select $O/params-$f.json $O/select-$f-without-three.json --field=$f --leave=eng,spa,cat > $O/score-$f-without.txt 2>&1; done
node eval/owed/hide.mjs select $R/fit $R/select $O/params-t.json $O/hide.jsonl > $O/hide.txt 2>&1; tail -3 $O/hide.txt
node eval/owed/hide-score.mjs $O/hide.jsonl $R/fit $O/params-t.json $O/hide.json > $O/hide-score.txt 2>&1; tail -3 $O/hide-score.txt
node eval/owed/kinds.mjs $R/fit $R/select $O/params-t.json $O/kinds.json > $O/kinds.txt 2>&1; tail -3 $O/kinds.txt
sha256sum $O/*.json; exit 0
