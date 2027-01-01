// word-table.mjs: WORDS AND WHAT EACH HAS, HELD CLOSE TOGETHER (2027-01-01). A Map of half a million words is half a million strings and their slots: English's word-form list took 33 MB held so, and was held twice; the word
// counts of every language, 98 MB. Here the letters stand in one array and the values, which are few and repeat, are kept once each. It answers as a Map does (get, has, size, and the pairs in the order given) and is never written to.
// ONE COPY OF A FILE'S TABLE IN A PROCESS: wordTableOf(key, build) builds it the first time and hands the same one to whoever asks after.
const hash = (w) => { let h = 0x811c9dc5; for (let i = 0; i < w.length; i++) h = Math.imul(h ^ w.charCodeAt(i), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; };
export class WordTable {
  #letters; #ends; #slots; #mask; #vals; #val;
  /** pairs: [word, value] each, a word once or its last value standing, as in a Map */
  constructor(pairs) {
    const all = pairs instanceof Map ? pairs : new Map(pairs); let room = 0; for (const w of all.keys()) room += w.length;
    const n = all.size; let cap = 8; while (cap < n * 1.6) cap *= 2;
    const letters = (this.#letters = new Uint16Array(room)), ends = (this.#ends = new Uint32Array(n + 1)), slots = (this.#slots = new Int32Array(cap)), mask = (this.#mask = cap - 1), vals = (this.#vals = []), val = (this.#val = new Uint32Array(n)), known = new Map();
    let i = 0, at = 0;
    for (const [w, v] of all) {
      for (let k = 0; k < w.length; k++) letters[at++] = w.charCodeAt(k); ends[i + 1] = at;
      let id = known.get(v); if (id === undefined) { id = vals.length; vals.push(v); known.set(v, id); } val[i] = id;
      let s = hash(w) & mask; while (slots[s]) s = (s + 1) & mask; slots[s] = ++i;
    }
  }
  #find(w) {
    if (typeof w !== "string") return -1; const L = this.#letters, E = this.#ends, S = this.#slots, m = this.#mask, n = w.length;
    for (let s = hash(w) & m; S[s]; s = (s + 1) & m) { const i = S[s] - 1, a = E[i]; if (E[i + 1] - a !== n) continue; let k = 0; while (k < n && L[a + k] === w.charCodeAt(k)) k++; if (k === n) return i; }
    return -1;
  }
  get size() { return this.#val.length; }
  has(w) { return this.#find(w) >= 0; }
  get(w) { const i = this.#find(w); return i < 0 ? undefined : this.#vals[this.#val[i]]; }
  *keys() { for (const [w] of this) yield w; }
  *[Symbol.iterator]() { for (let i = 0; i < this.size; i++) { let w = ""; for (let a = this.#ends[i]; a < this.#ends[i + 1]; a += 4096) w += String.fromCharCode(...this.#letters.subarray(a, Math.min(a + 4096, this.#ends[i + 1]))); yield [w, this.#vals[this.#val[i]]]; } }
}
const HELD = new Map();
export function wordTableOf(key, build) { let t = HELD.get(key); if (!t) HELD.set(key, (t = new WordTable(build()))); return t; }
