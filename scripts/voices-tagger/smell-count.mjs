// Who keeps whose company, from raw text only. Voices first, then the rest; no court, penal or non-commercial source. Writes the vocabulary and a word × neighbour count table.
import fs from 'node:fs'; import path from 'node:path';
const R = process.env.R, S = process.env.S, Z = `${R}/Zenodotus`;
const { tokenize } = await import(`${R}/Panini/reader/adapters/text/english-parser.js`);
const VOCAB = 40000, CTX = 2000, LIMIT = { voices: 16e6, other: 8e6 };
const front = (t) => { const m = {}; if (!t.startsWith('---')) return [m, t]; const end = t.indexOf('\n---', 3); if (end < 0) return [m, t];
  for (const l of t.slice(3, end).split('\n')) { const i = l.indexOf(':'); if (i > 0 && l[0] !== ' ' && l[0] !== '-') m[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim().replace(/^"|"$/g, ''); } return [m, t.slice(end + 4)]; };
const left = fs.readFileSync(process.argv[2], 'utf8').split('\n').map((l) => l.slice(43).trim()).filter(Boolean);
const barred = (f, m) => left.includes(f) || f.includes('/old-bailey/') || f.includes('/saho-archive/') || f.includes('/dloc-oral-histories/') || f.includes('/ccel/') || m.license_tier === 'nc' || (m.license ?? '').toLowerCase().replaceAll('-', '').replaceAll(' ', '').includes('noncommercial');
const english = (m) => ['en', 'english'].includes((m.language ?? 'en').toLowerCase().split(' ')[0]);
const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.txt')) files.push(path.relative(Z, p)); } };
for (const top of ['20-first-person-voices', '24-global-literature', '21-anti-colonial', '23-healing', '19-organic-community', '18-childrens-books', '02-encyclopedic', '03-textbooks', '01-literature-books', '15-western-canon']) walk(path.join(Z, top));
let a = 7; const rnd = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
for (let i = files.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [files[i], files[j]] = [files[j], files[i]]; }
const norm = (w) => { const c = w.charCodeAt(0); return c >= 48 && c <= 57 ? [...w].map((x) => (x >= '0' && x <= '9' ? '#' : x)).join('').toLowerCase() : w.toLowerCase(); };
const ids = new Map(), words = [], stream = [], used = { voices: 0, other: 0 }, nFiles = { voices: 0, other: 0 };
for (const f of files) {
  const [m, body] = front(fs.readFileSync(path.join(Z, f), 'utf8'));
  const group = f.startsWith('20-first-person-voices/') ? 'voices' : 'other';
  if (used[group] >= LIMIT[group] || barred(f, m) || !english(m)) continue;
  let text = body; const s = text.indexOf('*** START OF'); if (s >= 0) text = text.slice(text.indexOf('\n', s) + 1); const e = text.indexOf('*** END OF'); if (e >= 0) text = text.slice(0, e);
  const room = LIMIT[group] - used[group], seq = [];
  for (const line of text.split('\n')) { for (const t of tokenize(line)) { const w = norm(typeof t === 'string' ? t : t.form ?? t.text ?? ''); if (!w) continue; let id = ids.get(w); if (id === undefined) { id = words.length; ids.set(w, id); words.push(w); } seq.push(id); } if (seq.length >= room) break; }
  stream.push(Int32Array.from(seq)); used[group] += seq.length; nFiles[group] += 1;
}
const freq = new Float64Array(words.length); for (const s of stream) for (const id of s) freq[id] += 1;
const order = [...words.keys()].sort((x, y) => freq[y] - freq[x]);
const row = new Int32Array(words.length).fill(-1); order.slice(0, VOCAB).forEach((id, i) => { row[id] = i; });
const table = new Int32Array(VOCAB * CTX * 2);
for (const s of stream) for (let i = 0; i < s.length; i += 1) {
  const r = row[s[i]]; if (r < 0) continue;
  if (i > 0) { const c = row[s[i - 1]]; if (c >= 0 && c < CTX) table[r * CTX * 2 + c] += 1; }
  if (i + 1 < s.length) { const c = row[s[i + 1]]; if (c >= 0 && c < CTX) table[r * CTX * 2 + CTX + c] += 1; }
}
fs.writeFileSync(`${S}/smell-counts.bin`, Buffer.from(table.buffer));
fs.writeFileSync(`${S}/smell-words.json`, JSON.stringify({ words: order.slice(0, VOCAB).map((id) => words[id]), ctx: CTX, tokens: used, files: nFiles }));
console.log(`tokens: voices ${used.voices} (${nFiles.voices} files), other ${used.other} (${nFiles.other} files); vocabulary kept ${Math.min(VOCAB, words.length)} of ${words.length}`);
