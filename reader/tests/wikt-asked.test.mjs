// What the dictionary was asked is kept as a trail: the answers are the pack's own, used words stay, faded ones go, and damage costs only time.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { brotliCompressSync } from "node:zlib";
const MOD = new URL("../organs/wikt-slim.js", import.meta.url).href, WORDS = Array.from({ length: 40 }, (_, i) => `w${String(i).padStart(2, "0")}`);
function pack(dir) {
  const chunks = [], bufs = []; let off = 8;
  for (let i = 0; i < 40; i += 10) { const ws = WORDS.slice(i, i + 10), b = brotliCompressSync(ws.map((w) => JSON.stringify({ w, e: [{ w, c: "en", p: "noun", s: [{ g: [`gloss\tof "${w}"\nline two`], syn: ["x"] }, { of: "w00", tags: ["plural"] }], t: [["fr", "é"]] }] })).join("\n")); chunks.push({ first: ws[0], last: ws[9], sha256: `c${i}`, bytes: b.length, off }); bufs.push(b); off += b.length; }
  const ix = Buffer.from(JSON.stringify({ chunks })), foot = Buffer.alloc(8); foot.writeUInt32LE(ix.length, 0); foot.writeUInt32LE(0x57534c31, 4); const f = path.join(dir, "p.pack"); fs.writeFileSync(f, Buffer.concat([Buffer.from("WSLMPACK"), ...bufs, ix, foot])); return f;
}
// each ask is its own process, as each read is: the trail is written when it ends
const ask = (f, home, words, o = {}) => { const r = spawnSync(process.execPath, ["--input-type=module", "-e", `const { openSlim } = await import(${JSON.stringify(MOD)}); const d = openSlim(${JSON.stringify(f)}, { askedBytes: ${o.bytes ?? 1e9}, now: () => ${o.now ?? 1e12} }); console.log(JSON.stringify(${JSON.stringify(words)}.map((w) => d.entries("en", w))));`], { env: { ...process.env, FOLD_WIKT_ASKED: home }, encoding: "utf8" }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
const setup = () => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), "asked-")); return { dir, f: pack(dir), home: path.join(dir, "asked"), file: () => path.join(dir, "asked", fs.readdirSync(path.join(dir, "asked"))[0]) }; };
test("unkept, kept and damaged answers are the same", () => {
  const s = setup(); try { const all = [...WORDS, "nowhere"], plain = ask(s.f, "", all); assert.ok(plain.includes("gloss")); assert.equal(ask(s.f, s.home, all), plain); assert.equal(ask(s.f, s.home, all), plain);
    const t = fs.readFileSync(s.file(), "utf8"); fs.writeFileSync(s.file(), t.slice(0, t.length >> 1) + "\n\0junk\n" + t.slice(40, 200)); assert.equal(ask(s.f, s.home, all), plain); } finally { fs.rmSync(s.dir, { recursive: true }); }
});
test("the remembered answer is the one used, and no answer is remembered too", () => {
  const s = setup(); try { ask(s.f, s.home, ["w01", "nowhere"]); const t = fs.readFileSync(s.file(), "utf8"); assert.match(t, /\["en","nowhere"\]\t\d+\tnull/); fs.writeFileSync(s.file(), t.replace("gloss", "trail")); assert.ok(ask(s.f, s.home, ["w01"]).includes("trail")); } finally { fs.rmSync(s.dir, { recursive: true }); }
});
test("past its size the walked paths stay and the faded ones go", () => {
  const s = setup(), H = 3600e3; try { ask(s.f, s.home, WORDS, { now: 1e12 }); const full = fs.statSync(s.file()).size; for (let i = 1; i <= 3; i++) ask(s.f, s.home, ["w35", "w36"], { now: 1e12 + i * H });
    ask(s.f, s.home, ["w20"], { now: 1e12 + 4 * H, bytes: full }); const t = fs.readFileSync(s.file(), "utf8"); assert.ok(t.length <= full / 2 + 1, "it shrank"); for (const w of ["w35", "w36", "w20"]) assert.match(t, new RegExp(`"${w}"\\]\t[\\d,]+\t\\[`)); assert.ok(!t.includes('["en","w39"]'), "a path walked once, long ago, is gone");
    assert.equal(ask(s.f, s.home, WORDS), ask(s.f, "", WORDS)); } finally { fs.rmSync(s.dir, { recursive: true }); }
});
test("a word's listed forms are passed on where the edition has them, and not invented where it has none", () => {
  const s = setup(); try { const b = brotliCompressSync([JSON.stringify({ w: "matar", e: [{ w: "matar", c: "es", p: "verb", s: [{ g: ["quitar la vida"] }], f: ["mata", "mató"] }] }), JSON.stringify({ w: "sol", e: [{ w: "sol", c: "es", p: "noun", s: [{ g: ["estrella"] }] }] })].join("\n")), ix = Buffer.from(JSON.stringify({ chunks: [{ first: "matar", last: "sol", sha256: "x", bytes: b.length, off: 8 }] })), foot = Buffer.alloc(8), f = path.join(s.dir, "es.pack"); foot.writeUInt32LE(ix.length, 0); foot.writeUInt32LE(0x57534c31, 4); fs.writeFileSync(f, Buffer.concat([Buffer.from("WSLMPACK"), b, ix, foot]));
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", `const { openSlim } = await import(${JSON.stringify(MOD)}); const d = openSlim(${JSON.stringify(f)}, { remember: false }); console.log(JSON.stringify([d.entries("es", "matar")[0].forms, "forms" in d.entries("es", "sol")[0]]))`], { encoding: "utf8" }); assert.equal(r.stdout.trim(), '[["mata","mató"],false]', r.stderr); } finally { fs.rmSync(s.dir, { recursive: true }); }
});
