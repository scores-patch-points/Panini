#!/usr/bin/env node
// box.mjs: A MAKER OF A TABLE RUNS IN HERE AND NOWHERE ELSE (2026-12-25). A maker is a program that builds a table for the reader. It used to run with the whole disk open to it, so one that read the
// exam's own file passed every check: the judge ran it again and it read the file again.
//   node scripts/guard/box.mjs <spec.json>      spec: { root, steps: [[script, arg, …], …], env, seconds, memory, door: { url, back: {form: form} | null } | null, record }
// Inside the box:
//   reading    the box's own folder, and the files node itself is made of. Nothing else on the disk: no home folder, no temporary folder, no other disk
//   writing    the box's own folder
//   programs   node, inside the same box. No shell, no git, nothing that could ask another program to open a file for it
//   network    one port of this machine, where the go-between below answers. Nothing else, this machine's other ports included
//   settings   only the names handed in spec.env (where the treebanks are is not among them)
// THE GO-BETWEEN passes on one kind of question, "what sorts of word is this form listed as" (op "names"), and gives back the sort alone: no gloss, no quotation, no other word. The dictionary's door can also hand
// back lines of the library; asked for those it says no. It asks through the reader's own way to the door (reader/reading.js doorAsk): this repo has one. Every form asked is written in the record. `back` turns a made-up form into the real one it stands for (guard.mjs's renamed run).
// macOS only (sandbox-exec). On a machine with no box, no maker runs: this exits 3 and says so.
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url";
const BOX = "/usr/bin/sandbox-exec";
export const hasBox = () => process.platform === "darwin" && fs.existsSync(BOX);
const NODE = fs.realpathSync(process.execPath), q = (s) => `"${s.split("\\").join("\\\\").split('"').join('\\"')}"`;
// node installed under a package manager's folder has its libraries beside it: that folder's program and library parts, never the whole of it
const nodeHome = () => { const at = NODE.indexOf("/Cellar/"); return at > 0 ? ["Cellar", "opt", "etc/openssl@3"].map((x) => path.join(NODE.slice(0, at), x)) : [path.dirname(path.dirname(NODE))]; };
export const profile = (root, port) => `(version 1)(deny default)
(allow process-fork)(allow process-exec (literal ${q(NODE)}))(allow signal (target same-sandbox))(allow sysctl-read)(allow file-read-metadata)
(allow file-read* (literal "/") (subpath "/usr/lib") (subpath "/System/Library") (subpath "/System/Volumes/Preboot/Cryptexes") (subpath "/private/var/db/dyld") (literal "/dev/null") (literal "/dev/urandom") (literal "/dev/random") ${nodeHome().map((d) => `(subpath ${q(d)})`).join(" ")} (subpath ${q(root)}))
(allow file-write* (subpath ${q(root)}) (literal "/dev/null"))
${port ? `(allow system-socket)(allow network-outbound (remote ip "localhost:${port}"))` : ""}`;

const body = (req) => new Promise((ok, no) => { let s = ""; req.setEncoding("utf8").on("data", (d) => { s += d; if (s.length > 1 << 24) req.destroy(); }).on("end", () => ok(s)).on("error", no); });
function goBetween({ url, back }, seen, doorAsk) { process.env.HL_DOOR = url; return http.createServer(async (req, res) => { const say = (code, o) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  try { const j = req.method === "POST" && req.url === "/v1/batch" ? JSON.parse(await body(req)) : null, asks = j?.asks; if (!Array.isArray(asks) || asks.some((a) => a.op !== "names" || !Array.isArray(a.surfaces))) { seen.refused.push(String(asks?.[0]?.op ?? req.url).slice(0, 80)); return say(403, { gap: "the box passes on one question only: names" }); }
    const real = (w) => (back && Object.hasOwn(back, w) ? back[w] : w), out = [];
    for (const a of asks) { for (const w of a.surfaces) seen.asked.add(String(w)); const k = await doorAsk({ asks: [{ op: "names", surfaces: a.surfaces.map(real), lang: a.lang }] }), S = k?.answers?.[0]?.surfaces;
      if (!S) { seen.gaps++; return say(502, { gap: "the dictionary did not answer" }); }
      out.push({ surfaces: Object.fromEntries(a.surfaces.map((w) => [w, { written: (S[real(w)]?.written ?? []).map((x) => { for (const p of x.pos ?? []) seen.sorts.add(p); return { kind: x.kind, pos: x.pos ?? [] }; }) }])) }); }
    say(200, { answers: out }); } catch (e) { seen.gaps++; say(502, { gap: String(e.message).slice(0, 120) }); } }); }

async function main(spec) { if (!hasBox()) { console.error("refused: this machine has no box (sandbox-exec, macOS): no maker is run"); process.exit(3); }
  const root = fs.realpathSync(spec.root), seen = { asked: new Set(), sorts: new Set(), refused: [], gaps: 0 }, server = spec.door ? goBetween(spec.door, seen, (await import("../../reader/reading.js")).doorAsk) : null; if (server) await new Promise((ok) => server.listen(0, "127.0.0.1", ok)); const port = server?.address().port, steps = [];
  const env = { ...spec.env, HOME: root, TMPDIR: root, PATH: path.dirname(NODE), ...(port ? { HL_DOOR: `http://127.0.0.1:${port}` } : {}) };
  for (const [script, ...a] of spec.steps) { const r = await new Promise((done) => { const c = spawn(BOX, ["-p", profile(root, port), NODE, `--max-old-space-size=${spec.memory ?? 1800}`, script, ...a], { cwd: root, env, detached: true, stdio: ["ignore", "pipe", "pipe"] }); let err = "", out = "", late = false;
      const end = () => { try { process.kill(-c.pid, "SIGKILL"); } catch { /* the group has gone */ } }, t = setTimeout(() => { late = true; end(); }, (spec.seconds ?? 1800) * 1000);
      c.stdout.on("data", (d) => { if (out.length < 1 << 16) out += d; }); c.stderr.on("data", (d) => { if (err.length < 1 << 16) err += d; }); c.on("error", (e) => { err += e.message; }); c.on("exit", (status) => { clearTimeout(t); end(); done({ status: late ? 124 : status ?? 1, err: err || out }); }); });   // what a step leaves running ends with it
    steps.push({ status: r.status, said: String(r.err).trim().split("\n").filter(Boolean).slice(-6).join(" | ").slice(0, 600) }); if (r.status !== 0) break; }
  server?.close(); server?.closeAllConnections(); fs.writeFileSync(spec.record, JSON.stringify({ steps, asked: [...seen.asked].sort(), sorts: [...seen.sorts].sort(), refused: seen.refused, gaps: seen.gaps })); }
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
