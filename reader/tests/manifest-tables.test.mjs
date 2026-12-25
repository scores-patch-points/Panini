// What the repo says is in tables/ is what is there: MANIFEST.json names every table with the bytes it has now (scripts/manifest-tables.mjs writes it).
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { createHash } from "node:crypto";
import { manifestText, tablesHere } from "../../scripts/manifest-tables.mjs";
const at = (f) => new URL(`../../${f}`, import.meta.url), manifest = JSON.parse(readFileSync(at("MANIFEST.json"), "utf8")), tables = tablesHere();
test("every table in tables/ is named once in MANIFEST.json", () => { for (const f of tables) assert.equal(manifest.filter((e) => e.file === f).length, 1, `${f}: run node scripts/manifest-tables.mjs`); });
test("every entry says the bytes of the file that is here", () => { for (const e of manifest) { const raw = readFileSync(at(`tables/${e.file}`)); assert.equal(e.sha256, createHash("sha256").update(raw).digest("hex"), `${e.file} changed: run node scripts/manifest-tables.mjs`); assert.equal(e.bytes, raw.length); } });
test("a table whose header states no licence is entered with none, never a guessed one", () => { for (const e of manifest.filter((x) => x.status === "in-repo")) assert.equal(e.licenceFrom, e.licence ? "the table's own header" : "not stated in the table"); });
test("the manifest is what the script writes", () => assert.equal(readFileSync(at("MANIFEST.json"), "utf8"), manifestText()));
// the online feature tables are found by language code among the released entries (grammar-ud.js): an entry written here must never be taken for one
test("no in-repo entry carries a language code", () => assert.equal(manifest.some((e) => e.status === "in-repo" && "code" in e), false));
