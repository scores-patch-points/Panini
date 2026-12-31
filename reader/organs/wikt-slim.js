// wikt-slim.js — read the SLIM English Wiktionary (every language English Wiktionary covers, one fixed snapshot) on this machine, for the
// meaning check's glossary (wikt-gloss.js) and relation definitions (relation-defs.js). The format is the slim build's (workspace
// wiktionary-watch/build-slim.mjs and lookup.mjs; on hyphae under /mnt/work/wiktionary/slim): manifest.json lists brotli chunks by their first
// and last word; each chunk is sorted JSONL rows { w, e: [slim entries] }; a slim entry is { w, c (language code), n, p (part of speech),
// s: [{ g: [glosses], tags } | { of: form-of target, tags }], t: [[code, word]] }. This reader only reads: it learns nothing and writes nothing.
//   openSlim(dir) → { entries(lang, word) → wiktextract-shaped entries [{ word, lang_code, pos, senses: [{ glosses, form_of, tags }] }] | null }
import { readFileSync, existsSync, openSync, readSync, statSync, realpathSync, mkdirSync, appendFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path"; import { homedir } from "node:os"; import { createHash } from "node:crypto";
import { brotliDecompressSync } from "node:zlib"; import { trailWeight, TRAIL_WINDOW } from "../kernel/stigmergy.js";

// TYPED GAP: how large the remembered file may grow before what has faded is dropped. It decides only speed, never an answer; not measured.
export const ASKED_BYTES = 32e6;
export const TOLD_IN = "en"; // the language this edition of the dictionary explains every word in, by its own code: a fact of the snapshot, said here once

// openSlim(path): a slim DIRECTORY (manifest.json + chunks/<sha256>.br) or the released single PACK (Zenodotus scripts/wiktionary/pack-slim.mjs:
// "WSLMPACK", the chunks back to back, the manifest as JSON with each chunk's byte offset, then u32 index length and the u32 footer 0x57534c31)
function askedFile(dir, on) {
  const home = on === false ? "" : process.env.FOLD_WIKT_ASKED ?? join(homedir(), ".cache", "fold", "wikt-asked"); if (!home) return null;
  try { const f = realpathSync(dir), s = statSync(f); if (!s.isFile()) return null; return join(home, createHash("sha256").update(`asked-2|${f}|${s.size}|${s.mtimeMs}`).digest("hex").slice(0, 24) + ".jsonl"); } catch { return null; }
}
export function openSlim(dir, { cacheChunks = 16, remember = true, askedBytes = ASKED_BYTES, now = Date.now } = {}) {
  let manifest, blobOf;
  if (existsSync(join(dir, "manifest.json"))) {
    manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
    blobOf = (c) => readFileSync(join(dir, "chunks", `${c.sha256}.br`));
  } else if (existsSync(dir) && statSync(dir).isFile()) {
    const fd = openSync(dir, "r"), size = statSync(dir).size, foot = Buffer.alloc(8);
    readSync(fd, foot, 0, 8, size - 8);
    if (foot.readUInt32LE(4) !== 0x57534c31) throw new Error(`not a wiktionary-slim pack (bad footer): ${dir}`);
    const len = foot.readUInt32LE(0), ix = Buffer.alloc(len); readSync(fd, ix, 0, len, size - 8 - len);
    manifest = JSON.parse(ix.toString("utf8"));
    blobOf = (c) => { const b = Buffer.alloc(c.bytes); readSync(fd, b, 0, c.bytes, c.off); return b; };
  } else throw new Error(`no slim Wiktionary at ${dir}`);
  const cache = new Map();
  const chunkFor = (w) => { const cs = manifest.chunks; let lo = 0, hi = cs.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (w < cs[m].first) hi = m - 1; else if (w > cs[m].last) lo = m + 1; else return cs[m]; } return null; };
  const lines = (c) => {
    let ls = cache.get(c.sha256); if (ls) return ls;
    ls = brotliDecompressSync(blobOf(c)).toString("utf8").split("\n").filter(Boolean);
    cache.set(c.sha256, ls); if (cache.size > cacheChunks) cache.delete(cache.keys().next().value);
    return ls;
  };
  const row = (w) => { const c = chunkFor(w); if (!c) return null; const ls = lines(c); let lo = 0, hi = ls.length - 1; while (lo <= hi) { const m = (lo + hi) >> 1, r = JSON.parse(ls[m]); if (w < r.w) hi = m - 1; else if (w > r.w) lo = m + 1; else return r.e; } return null; };
  // WHAT WAS ASKED BEFORE IS REMEMBERED, AS A TRAIL (owner, 2026-12-23: "use activation history to only do as needed"; "remember to use pheromone trails"). Finding one word unpacks its whole page
  // (9 ms); the answer is kept in a derived file named after this very snapshot. A line is `word TAB when TAB answer`, or `word TAB when` for a later use: one deposit a word a run. Past `askedBytes` the
  // paths that have faded most (kernel/stigmergy.js trailWeight, the measured power law) are dropped and the strongest half stays. It holds only the snapshot's own answers: another snapshot is another
  // file, a dropped or damaged line is asked of the pack again, and deleting the file changes nothing but time. Two readers may write at once: a lost line is only slower.
  const memo = new Map(), asked = askedFile(dir, remember), trail = new Map(), walked = new Set(); let fresh = [], bytes = 0;
  if (asked) try {
    const kept = readFileSync(asked, "utf8"); bytes = kept.length;
    for (const l of kept.split("\n")) { const [k, at, v] = l.split("\t"); if (!at || !/^\d+(,\d+)*$/.test(at)) continue; /* regex-ok: a time stamp, not language */ if (v && (v === "null" || v.endsWith("]"))) memo.set(k, v); trail.set(k, (trail.get(k) ? trail.get(k) + "," : "") + at); }
  } catch { /* nothing asked yet */ }
  const lay = (k, line) => { fresh.push(line); walked.add(k); if (fresh.length >= 200) keep(); };
  const keep = () => { if (!fresh.length) return; const b = fresh.join("\n") + "\n"; fresh = []; bytes += b.length; try { mkdirSync(join(asked, ".."), { recursive: true }); appendFileSync(asked, b); } catch { /* only slower next time */ } };
  const fade = () => {
    keep(); if (bytes <= askedBytes) return;
    const t = now(), strength = (k) => (trail.get(k) ?? "").split(",").reduce((x, at) => x + (at ? trailWeight(+at, t, { law: "power" }) : 0), 0), out = []; let n = 0;
    for (const [k] of [...memo.keys()].map((k) => [k, strength(k)]).sort((a, b) => b[1] - a[1])) { const l = `${k}\t${(trail.get(k) || String(t)).split(",").slice(-TRAIL_WINDOW).join(",")}\t${memo.get(k)}`; if (n + l.length > askedBytes / 2) break; n += l.length + 1; out.push(l); }
    try { const tmp = `${asked}.${process.pid}`; writeFileSync(tmp, out.join("\n") + "\n"); renameSync(tmp, asked); } catch { /* only slower next time */ }
  };
  if (asked) process.once("exit", fade);
  // the v2 build's word lists (per sense: syn, ant, hyper, hypo; per entry, from a page's sections: rel): a word is a string or [word, qualifier];
  // a pointer to a Thesaurus page is not a word
  const words = (xs) => (xs ?? []).map((x) => (Array.isArray(x) ? { word: x[0], q: x[1] ?? null } : { word: x, q: null })).filter((x) => x.word && !/^Thesaurus:/.test(x.word));
  const rels = (o) => { const r = {}; for (const k of ["syn", "ant", "hyper", "hypo"]) if (o?.[k]?.length) r[k] = words(o[k]); return r; };
  return {
    licence: manifest.licence, snapshot: manifest.snapshot ?? null, entriesTotal: manifest.entriesKept ?? manifest.entries ?? null,
    /** every chunk's rows, in order (for building indexes over the whole snapshot) */
    *rows(near = null) {
      if (near instanceof RegExp) { // the marks to look for are looked for in a whole page at once, byte by byte, and only a line that has one is made into text: half the time of making text of all of it
        const door = new RegExp(Buffer.from(near.source, "utf8").latin1Slice(), near.flags.includes("g") ? near.flags : `${near.flags}g`); // regex-ok: which lines of the file to open, not what they say
        for (const c of manifest.chunks) { const page = brotliDecompressSync(blobOf(c)), s = page.latin1Slice(); door.lastIndex = 0; for (let m; (m = door.exec(s));) { const from = s.lastIndexOf("\n", m.index) + 1, end = s.indexOf("\n", m.index), to = end < 0 ? s.length : end; door.lastIndex = to + 1; yield JSON.parse(page.utf8Slice(from, to)); } } return; }
      for (const c of manifest.chunks) for (const l of brotliDecompressSync(blobOf(c)).toString("utf8").split("\n")) if (l && (!near || near(l))) yield JSON.parse(l); }, // near: which lines are worth opening, as a pattern or a test of the line
    /** a word's entries in one language just as they were packed, with everything the page said of it (terrains.mjs lays them out); [] when there are none */
    whole(lang, word) { return (row(word) ?? []).filter((e) => e.c === lang && !e.redirect); },
    /** how the dictionary sorts its own labels: label → { sort, is }; empty for a pack made before that was kept */
    labels: new Map(Object.entries(manifest.labels ?? {}).map(([k, [sort, is]]) => [k, { sort, is: is ?? k }])),
    /** a word's entries in one language (its code: en, es, ja …), in the wiktextract shape; null when the snapshot has none */
    entries(lang, word) {
      const k = JSON.stringify([lang, word]), had = memo.get(k);
      if (had !== undefined) { if (asked && !walked.has(k)) { const at = String(now()); trail.set(k, trail.get(k) ? `${trail.get(k)},${at}` : at); lay(k, `${k}\t${at}`); } try { return JSON.parse(had); } catch { memo.delete(k); /* damaged: asked again */ } }
      const es = (row(word) ?? []).filter((e) => e.c === lang && !e.redirect).map((e) => ({ word: e.w, lang_code: e.c, pos: e.p,
        senses: (e.s ?? []).map((s) => ({ glosses: s.g, form_of: s.of ? [{ word: s.of }] : undefined, tags: s.tags, ...rels(s) })),
        translations: (e.t ?? []).map(([code, word]) => ({ code, word })), rel: e.rel ? rels(e.rel) : null, ...(e.f?.some((x) => typeof x === "string") ? { forms: e.f.filter((x) => typeof x === "string") /* an edition's own list; a pack that keeps the page's inflection templates there has none */ } : {}) }));
      const v = JSON.stringify(es.length ? es : null); memo.set(k, v); if (asked) { const at = String(now()); trail.set(k, at); lay(k, `${k}\t${at}\t${v}`); } return JSON.parse(v);
    },
  };
}
