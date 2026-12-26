#!/usr/bin/env node
// box.mjs: A MAKER OF A TABLE RUNS IN HERE AND NOWHERE ELSE (2026-12-25). A maker is a program that builds a table for the reader. It used to run with the whole disk open to it, so one that read the
// exam's own file passed every check: the judge ran it again and it read the file again.
//   node scripts/guard/box.mjs <spec.json>      spec: { root, steps: [[script, arg, …], …], env, seconds, memory, door: { url, back: {form: form} | null } | null, record }
// Inside the box:
//   reading    the box's own folder, and the very files node itself is made of. Of anything else on the disk not a line, nor its size, its date, or whether it is there
//   writing    the box's own folder
//   programs   none, and no second thread: the one node process that runs the maker, and nothing it starts
//   network    one port of this machine, where the go-between below answers. Nothing else, this machine's other ports included
//   settings   only the names handed in spec.env (where the treebanks are is not among them)
//   now        one fixed day, one stream of chance, one machine, whenever and wherever it runs (still.mjs, loaded before the maker's first line)
// THE GO-BETWEEN passes on one kind of question, "what sorts of word is this form listed as" (op "names"), and gives back the sort alone: no gloss, no quotation, no other word. The dictionary's door can also hand
// back lines of the library; asked for those it says no. It asks through the reader's own way to the door (reader/reading.js doorAsk): this repo has one. Every form asked is written in the record. `back` turns a made-up form into the real one it stands for (guard.mjs's renamed run).
// macOS only (sandbox-exec). On a machine with no box, no maker runs: this exits 3 and says so.
import fs from "node:fs"; import http from "node:http"; import path from "node:path"; import { spawn } from "node:child_process"; import { fileURLToPath } from "node:url";
const BOX = "/usr/bin/sandbox-exec";
export const hasBox = () => process.platform === "darwin" && fs.existsSync(BOX);
const NODE = fs.realpathSync(process.execPath), q = (s) => `"${s.split("\\").join("\\\\").split('"').join('\\"')}"`;
// what node is made of: itself and the libraries this very process has loaded, file by file. A package manager's folder holds much else, and anybody can put a file there
const own = (f) => f.startsWith("/usr/lib/") || f.startsWith("/System/Library/"), LIBS = () => [...new Set([NODE, ...(process.report.getReport().sharedObjects ?? []).filter((f) => !own(f) && fs.existsSync(f)).map((f) => fs.realpathSync(f))])];
const above = (f) => { const o = []; for (let d = path.dirname(f); ; d = path.dirname(d)) { o.push(d); if (d === path.dirname(d)) return o; } };
// a library is found through the package manager's own link to it (opt/<name>): the names of these folders and links may be looked up, and no other name
const linkOf = (f) => { const at = f.indexOf("/Cellar/"); return at < 0 ? [] : [path.join(f.slice(0, at), "opt", f.slice(at + 8).split("/")[0])]; };
export const profile = (root, port) => { const libs = LIBS(), lit = (L) => [...new Set(L)].map((d) => `(literal ${q(d)})`).join(" "), links = [...new Set(libs.flatMap(linkOf))], beside = [...new Set(libs.filter((f) => f !== NODE).map((f) => path.dirname(f)))]; return `(version 1)(deny default)(deny file-test-existence)
(allow process-exec (literal ${q(NODE)}))(allow signal (target same-sandbox))(allow sysctl-read)(deny sysctl-read (sysctl-name "kern.boottime" "vm.loadavg" "vm.swapusage"))
(allow file-read-metadata file-test-existence ${lit([...above(root), ...libs.flatMap(above), ...links.map((f) => path.dirname(f)), "/var", "/tmp", "/etc", "/usr"])} ${[...beside, ...links].map((d) => `(subpath ${q(d)})`).join(" ")})
(allow file-read* file-test-existence (literal "/") (subpath "/usr/lib") (subpath "/System/Library") (subpath "/System/Volumes/Preboot/Cryptexes") (literal "/dev/null") ${lit(libs)} (subpath ${q(root)}))
(allow file-write* (subpath ${q(root)}) (literal "/dev/null"))
${port ? `(allow system-socket)(allow network-outbound (remote ip "localhost:${port}"))` : ""}`; };
// how node itself is started: no thread and no program (its own permission switch), chance from one seed, and still.mjs before anything else
const STILL = () => `data:text/javascript;base64,${fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "still.mjs")).toString("base64")}`;
const HOW = () => ["--permission", "--allow-fs-read=*", "--allow-fs-write=*", "--no-warnings", "--random-seed=1", `--import=${STILL()}`];   // which files: the box's own walls say (above)

const body = (req) => new Promise((ok, no) => { let s = ""; req.setEncoding("utf8").on("data", (d) => { s += d; if (s.length > 1 << 24) req.destroy(); }).on("end", () => ok(s)).on("error", no); });
function goBetween({ url, back }, seen, doorAsk) { process.env.HL_DOOR = url; return http.createServer(async (req, res) => { res.sendDate = false; const say = (code, o) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(o)); };
  try { const j = req.method === "POST" && req.url === "/v1/batch" ? JSON.parse(await body(req)) : null, asks = j?.asks; if (!Array.isArray(asks) || asks.some((a) => a.op !== "names" || !Array.isArray(a.surfaces))) { seen.refused.push(String(asks?.[0]?.op ?? req.url).slice(0, 80)); return say(403, { gap: "the box passes on one question only: names" }); }
    const real = (w) => (back && Object.hasOwn(back, w) ? back[w] : w), out = [];
    for (const a of asks) { for (const w of a.surfaces) seen.asked.add(String(w)); const k = await doorAsk({ asks: [{ op: "names", surfaces: a.surfaces.map(real), lang: a.lang }] }), S = k?.answers?.[0]?.surfaces;
      if (!S) { seen.gaps++; return say(502, { gap: "the dictionary did not answer" }); }
      out.push({ surfaces: Object.fromEntries(a.surfaces.map((w) => [w, { written: (S[real(w)]?.written ?? []).map((x) => { for (const p of x.pos ?? []) seen.sorts.add(p); return { kind: x.kind, pos: x.pos ?? [] }; }) }])) }); }
    say(200, { answers: out }); } catch (e) { seen.gaps++; say(502, { gap: String(e.message).slice(0, 120) }); } }); }

async function main(spec) { if (!hasBox()) { console.error("refused: this machine has no box (sandbox-exec, macOS): no maker is run"); process.exit(3); }
  const root = fs.realpathSync(spec.root), seen = { asked: new Set(), sorts: new Set(), refused: [], gaps: 0 }, server = spec.door ? goBetween(spec.door, seen, (await import("../../reader/reading.js")).doorAsk) : null; if (server) await new Promise((ok) => server.listen(0, "127.0.0.1", ok)); const port = server?.address().port, steps = [];
  const env = { ...spec.env, HOME: root, TMPDIR: root, TZ: "UTC", OPENSSL_CONF: "/dev/null", PATH: path.dirname(NODE), ...(port ? { HL_DOOR: `http://127.0.0.1:${port}` } : {}) };
  for (const [script, ...a] of spec.steps) { const r = await new Promise((done) => { const c = spawn(BOX, ["-p", profile(root, port), NODE, ...HOW(), `--max-old-space-size=${spec.memory ?? 1800}`, script, ...a], { cwd: root, env, detached: true, stdio: ["ignore", "pipe", "pipe"] }); let err = "", out = "", late = false;
      const end = () => { try { process.kill(-c.pid, "SIGKILL"); } catch { /* the group has gone */ } }, t = setTimeout(() => { late = true; end(); }, (spec.seconds ?? 1800) * 1000);
      c.stdout.on("data", (d) => { if (out.length < 1 << 16) out += d; }); c.stderr.on("data", (d) => { if (err.length < 1 << 16) err += d; }); c.on("error", (e) => { err += e.message; }); c.on("exit", (status) => { clearTimeout(t); end(); done({ status: late ? 124 : status ?? 1, err: err || out }); }); });   // what a step leaves running ends with it
    steps.push({ status: r.status, said: String(r.err).trim().split("\n").filter(Boolean).slice(-6).join(" | ").slice(0, 600) }); if (r.status !== 0) break; }
  server?.close(); server?.closeAllConnections(); fs.writeFileSync(spec.record, JSON.stringify({ steps, asked: [...seen.asked].sort(), sorts: [...seen.sorts].sort(), refused: seen.refused, gaps: seen.gaps })); }
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
