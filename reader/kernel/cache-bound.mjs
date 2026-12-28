// cache-bound.mjs — the folder of compiled copies stays bounded (2026-12-27: it had grown to 8.3 GB, every change of a prior leaving the copy before it behind).
// After a copy is written, only the newest few of ITS OWN family are kept; a copy that is read is touched, so what is in use stays. A family is told by the
// file's name; anything else in the folder is never looked at. Every file here is made again from the priors when it is wanted.
// All the families together are held under one size as well, since every language has its own: past it the copies longest unread go first. Measured 2026-12-27: one copy of 80
// parser indexes is 1.6 GB and English is 33 MB (6 s to make again, 0.05 s to read); Ancient Greek is 273 MB (42 s, 1.4 s); counts are 19 MB (14 s, 0.4 s).
export const LIMIT = 2 ** 30;
const ANY = /^(word-weights\.[a-z-]+\.[0-9a-f]{24}\.bin|language-loop-counts-\d+\.[0-9a-f]{24}\.bin|.+\.\d+-\d+\.ud-index-\d+(\.tagger)?\.bin)$/;
// written = the copies just made, which stay whatever their size
export function cap(fs, path, dir, written, limit = LIMIT) {
  try {
    const now = new Set(written.map((f) => path.basename(f)));
    const all = fs.readdirSync(dir).filter((f) => ANY.test(f)).flatMap((f) => { try { const s = fs.statSync(path.join(dir, f)); return [[f, s.size, now.has(f) ? Infinity : s.mtimeMs]]; } catch { return []; } });
    let held = 0;
    for (const [f, size, at] of all.sort((a, b) => b[2] - a[2])) if (at === Infinity || held + size <= limit) held += size; else try { fs.unlinkSync(path.join(dir, f)); } catch { /* another reader took it */ }
  } catch { /* a folder that cannot be listed is left as it is */ }
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const countsFamily = (kept) => new RegExp(`^${esc(kept)}\\.[0-9a-f]{24}\\.bin$`);
export const indexFamily = (model, tagger) => new RegExp(`^${esc(model)}\\.\\d+-\\d+\\.ud-index-\\d+${tagger ? "\\.tagger" : ""}\\.bin$`);
export function bound(fs, path, dir, family, keep) {
  try {
    const mine = fs.readdirSync(dir).filter((f) => family.test(f)).flatMap((f) => { try { return [[f, fs.statSync(path.join(dir, f)).mtimeMs]]; } catch { return []; } });
    for (const [f] of mine.sort((a, b) => b[1] - a[1]).slice(keep)) try { fs.unlinkSync(path.join(dir, f)); } catch { /* another reader took it */ }
  } catch { /* a folder that cannot be listed is left as it is */ }
}
export function touch(fs, file) { try { const t = new Date(); fs.utimesSync(file, t, t); } catch { /* read-only is fine */ } }
