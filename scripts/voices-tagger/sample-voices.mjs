// More sentences from the voice files: front matter and Gutenberg wrapper cut (file format), the suite's own sentence splitter, the reader's language gate, a seeded draw.
import fs from 'node:fs';
const R = process.env.R, S = process.env.S;
const { sentences } = await import(`${R}/Panini/reader/adapters/text/english-parser.js`);
const Re = await import(`${R}/Zenodotus/native/reading.js`);
const files = JSON.parse(fs.readFileSync(`${S}/voice-files.json`, 'utf8'));
const pool = JSON.parse(fs.readFileSync(`${S}/pool.json`, 'utf8'));
const have = new Set([...pool.voices, ...pool.other].map((x) => x[1]));
const PER = 70;
let a = 20261214; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const out = [];
for (const f of files) {
  let text = fs.readFileSync(`${R}/Zenodotus/${f.file}`, 'utf8');
  if (text.startsWith('---')) { const end = text.indexOf('\n---', 3); if (end > 0) text = text.slice(end + 4); }
  const s = text.indexOf('*** START OF'); if (s >= 0) text = text.slice(text.indexOf('\n', s) + 1);
  const e = text.indexOf('*** END OF'); if (e >= 0) text = text.slice(0, e);
  const cands = sentences(text).map((x) => x.text.split(/\s+/).join(' ')).filter((t) => { const n = t.split(' ').length; return n >= 4 && n <= 60 && !have.has(t); }); // regex-ok: whitespace layout, not language
  for (let i = cands.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }
  let n = 0;
  for (const t of cands) { if (n >= PER) break; const p = await Re.placeLanguage(t); if (p?.language !== 'eng') continue; have.add(t); out.push({ file: f.file, text: t }); n += 1; }
}
fs.writeFileSync(`${S}/voice-new.json`, JSON.stringify(out));
console.log(`${out.length} new sentences from ${new Set(out.map((x) => x.file)).size} voice files`);
