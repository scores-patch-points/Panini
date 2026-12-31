#!/usr/bin/env node
// page-reader.mjs — says which reader of dictionary pages this is, before any page is fetched: a dictionary an older one made is fetched and read again whole, and whoever keeps the library must know that first.
//   node page-reader.mjs        → <wiktionary.home>/page-reader.json { reader }
import fs from "node:fs"; import path from "node:path"; import { READER } from "../scripts/wiktionary/fast-read.mjs"; const D = JSON.parse(process.env.INSTANCE_CONFIG_JSON).wiktionary.home, f = path.join(D, "page-reader.json");
fs.mkdirSync(D, { recursive: true }); fs.writeFileSync(f + ".tmp", JSON.stringify({ reader: READER })); fs.renameSync(f + ".tmp", f); console.log(`dictionary pages are read by reader ${READER}`);
