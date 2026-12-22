// adapters/text/pages-in-parallel.mjs — SEVERAL PAGES PARSED AT ONCE. A sentence's tree depends on that sentence alone, so lines go to a pool of workers and come back to their place. The rows are the ones rowsOfPage gives; only the wait changes.
//   const pool = openPagePool({ workers }); await pool.rowsOfPages([text], { near: names }) -> [items]; await pool.close()
// The pool stays open between questions: a worker's cost is loading the parser, once. A worker that dies refuses the read; it is never a page with fewer sentences.
import os from "node:os"; import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads"; import { fileURLToPath } from "node:url"; import { linesNear } from "./page-referents.js";
const CHUNK = 6000;                                                       // characters a job, cut at a line's end
export function chunksOf(text) { const out = []; let at = 0, from = 0; for (const line of String(text).split("\n")) { const end = at + line.length + 1; if (end - from > CHUNK && at > from) { out.push([from, at]); from = at; } at = end; } if (from < text.length) out.push([from, text.length]); return out; }
export function openPagePool({ workers = Math.max(1, Math.min(4, (os.availableParallelism?.() ?? os.cpus().length) - 2)), stem = "eng" } = {}) {
  const jobs = [], idle = [], waiting = new Map(); let n = 0, dead = null;
  const next = () => { while (idle.length && jobs.length) { const w = idle.pop(), j = jobs.shift(); w.postMessage(j); } };
  const fail = (e) => { dead = e instanceof Error ? e : new Error(String(e)); for (const { rej } of waiting.values()) rej(dead); waiting.clear(); };
  const all = Array.from({ length: workers }, () => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { stem, pagePool: true } });
    w.on("message", (m) => { if (m.ready) { idle.push(w); next(); return; } const p = waiting.get(m.id); waiting.delete(m.id); idle.push(w); next(); if (p) (m.error ? p.rej(new Error(m.error)) : p.res(m.items)); }); w.on("error", fail); w.on("exit", (c) => { if (c) fail(`a page reader stopped (${c})`); }); w.unref(); return w; });
  const run = (text) => new Promise((res, rej) => { if (dead) return rej(dead); const id = ++n; waiting.set(id, { res, rej }); jobs.push({ id, text }); next(); });
  return { workers, close: () => Promise.all(all.map((w) => w.terminate())),
    async rowsOfPages(texts, { near = null } = {}) { for (const w of all) w.ref(); try { return await Promise.all(texts.map(async (t) => { const cuts = near ? linesNear(t, near).flatMap(([a, b]) => chunksOf(t.slice(a, b)).map(([x, y]) => [a + x, a + y])) : chunksOf(t), got = await Promise.all(cuts.map(([a, b]) => run(t.slice(a, b)))); return got.flatMap((items, i) => items.map((it) => ({ ...it, offset: it.offset + cuts[i][0] }))); })); } finally { for (const w of all) w.unref(); } } };
}
if (!isMainThread && workerData?.pagePool) {
  const { rowsOfWithPaniniRoles } = await import("../../reading.js"), { rowsOfPage } = await import("./page-referents.js"), R = await rowsOfWithPaniniRoles(workerData.stem);
  parentPort.on("message", ({ id, text }) => { try { parentPort.postMessage({ id, items: rowsOfPage(text, R.rowsOf).items }); } catch (e) { parentPort.postMessage({ id, error: String(e?.message ?? e) }); } }); parentPort.postMessage({ ready: true });
}
