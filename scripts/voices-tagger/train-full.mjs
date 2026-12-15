// The whole model (tagger, then parser on jackknifed tags) with the released lexicon and our own word neighbourhoods, by the trainer's own door.
import fs from 'node:fs'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto';
const R = process.env.R, [trainFile, out, clusterFile] = process.argv.slice(2);
const U = await import(`${R}/Panini/reader/adapters/text/ud-parser.js`);
const { parseConllu } = await import(`${R}/Panini/reader/kernel/eot-rich.js`);
const text = fs.readFileSync(trainFile, 'utf8'), sha = createHash('sha256').update(text).digest('hex');
const all = parseConllu(text).filter((s) => s.tokens.length), sents = all.filter((s) => s.tokens.every((t) => t.head !== null));
const lex = await U.loadLexiconFile(`${R}/janus/priors/unimorph-eng-pos.json.gz`);
const clusters = await U.loadClustersFile(clusterFile), clustersName = 'clusters-eng.json.gz';
fs.writeFileSync(out.slice(0, out.lastIndexOf('/') + 1) + clustersName, zlib.gzipSync(fs.readFileSync(clusterFile)));
const t0 = Date.now(), log = (m) => console.log(`${((Date.now() - t0) / 1000).toFixed(0)}s ${m}`);
log(`${sents.length} sentences (${all.length - sents.length} left out for missing heads), sha256 ${sha.slice(0, 16)}`);
const json = U.train(sents, { iterations: 10, seed: `voices-open#${sha.slice(0, 12)}`, lex, lexSource: 'priors/unimorph-eng-pos.json.gz', clusters, clustersSource: clustersName, log });
json.meta = { ...json.meta, treebank: 'UD_English-EWT + silver sentences, marginalized and global-south voices first; no court or penal sources', trainSha256: sha };
fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(json)));
log(`written ${out}`);
