// build-closed-forms.mjs [lang=en] — every form the dictionary files as a pronoun or a determiner of a language, read off the whole pack once (about half a minute). negators.mjs asks the dictionary whether a word denies
// only through such an entry, so a word that is not here cannot: it need not be looked up (a lookup opens a megabyte). Holds for the one pack it names; with another pack the reader looks every word up, as before.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { packPath } from "../reader/adapters/text/wiktionary-pack.js"; import { Dictionary } from "./wiktionary/lookup.mjs";
const lang = process.argv[2] ?? "en", pack = packPath(); if (!pack) throw new Error("REFUSED: no Wiktionary pack here");
const d = new Dictionary({ pack, learned: "/dev/null", changed: "/dev/null", delta: "/dev/null", cacheChunks: 1 }), forms = [];
for (const c of d.manifest.chunks) for (const l of d.loadChunk(c)) { if (!l.includes('"pron"') && !l.includes('"det"')) continue; const r = JSON.parse(l); if (r.e.some((e) => e.c === lang && ["pron", "det"].includes(e.p))) forms.push(r.w); }
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "tables", `closed-forms-${lang}.json`);
// A form too many here costs one lookup and changes nothing; a form too few would hide a denial. So the table still serves an older pack all of whose forms are in it: those packs are named under `also`.
let old = null; try { old = JSON.parse(fs.readFileSync(out, "utf8")); } catch { /* the first table */ } const has = new Set(forms), also = old && old.pack !== path.basename(pack) && old.forms.every((f) => has.has(f)) ? [old.pack, ...(old.also ?? [])] : old?.pack === path.basename(pack) ? old.also ?? [] : [];
fs.writeFileSync(out, JSON.stringify({ schema: "ClosedForms@1", giver: "Wiktionary (CC BY-SA 4.0)", pack: path.basename(pack), also, lang, forms }) + "\n"); console.log(out, forms.length, "forms; also serves", also.join(", ") || "no other pack");
