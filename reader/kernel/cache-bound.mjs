// cache-bound.mjs — the folder of compiled copies stays bounded (2026-12-27: it had grown to 8.3 GB, every change of a prior leaving the copy before it behind).
// After a copy is written, only the newest few of ITS OWN family are kept; a copy that is read is touched, so what is in use stays. A family is told by the
// file's name; anything else in the folder is never looked at. Every file here is made again from the priors when it is wanted.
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
