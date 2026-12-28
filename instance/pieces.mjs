#!/usr/bin/env node
// pieces.mjs — what the pieces of a word may stand for, learned here from this instance's own dictionary (Panini reader/scripts/learn-pieces.mjs), for the words she has never met. Nothing is drawn by chance: the same
// dictionary and reader give the same bytes, so no seed is needed and nothing learned is shipped. Made again only when the words or the script changed. A reader too old to have the script needs none.
//   node pieces.mjs
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { spawnSync } from "node:child_process"; const cfg = JSON.parse(process.env.INSTANCE_CONFIG_JSON);
const D = cfg.wiktionary.home, base = JSON.parse(fs.readFileSync(path.join(D, "base.json"), "utf8")), R = path.join(import.meta.dirname, "../reader"), script = path.join(R, "scripts/learn-pieces.mjs"), dir = path.join(D, "pieces"), out = path.join(dir, "pieces-eng.json"), mark = path.join(dir, "of.json");
if (!fs.existsSync(script)) { console.log("this reader takes no word apart: nothing to learn"); process.exit(0); }
const of = crypto.createHash("sha256").update(base.sha256).update(fs.readFileSync(script)).update(fs.readFileSync(path.join(R, "organs/pieces.js"))).digest("hex"), was = fs.existsSync(mark) ? JSON.parse(fs.readFileSync(mark, "utf8")) : null;
if (was?.of === of && fs.existsSync(out)) { console.log("the pieces of words are this dictionary's own"); process.exit(0); }
fs.mkdirSync(dir, { recursive: true }); const put = (f, s) => { fs.writeFileSync(f + ".tmp", s); fs.renameSync(f + ".tmp", f); }; // replaced whole, never written into: a trial shares the files of the one in use
const r = spawnSync(process.execPath, [script, "--lang", "eng", "--out", out + ".new"], { stdio: "inherit", env: { ...process.env, KHORA_PRIORS_DIR: cfg.priors, WIKTIONARY_PACK: path.join(D, base.pack), WIKTIONARY_READER: path.join(process.env.ZENODOTUS, "scripts/wiktionary/lookup.mjs") } });
if (r.status !== 0) { console.error("the pieces of words were not learned"); process.exit(1); } fs.renameSync(out + ".new", out); put(mark, JSON.stringify({ of }));
