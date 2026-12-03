// habits-store.mjs — what was learned, kept: one gzipped file per habit under <PANINI_HABITS_DIR>/<corpus>/, and a MANIFEST.json naming for each its giver
// (treebank, file, licence), the documents held out of its learning, and its sha256. A load checks the sha256. A habit learned from a non-commercial
// treebank is marked withheld and never goes into tables/ or a release (the repository's licence rule): PANINI_HABITS_DIR lies outside the repository.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { createHash } from "node:crypto";
const sha = (b) => createHash("sha256").update(b).digest("hex");
const COMMERCIAL = ["CC0", "CC BY 4.0", "CC BY 3.0", "CC BY-SA 4.0", "CC BY-SA 3.0"];
export function store(root, corpus) {
  const dir = path.join(root, path.basename(corpus)), manifest = path.join(dir, "MANIFEST.json");
  const read = () => (fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest, "utf8")) : []);
  /** the licence the corpus's own README states, or null (unknown is withheld) */
  const licence = () => { const l = fs.readFileSync(path.join(corpus, "README.md"), "utf8").split("\n").find((x) => x.startsWith("License:")); return l ? l.slice(8).trim() : null; };
  return {
    dir,
    save(habit, value, { train, heldOut, from, code = null, parsedBy = null }) {
      fs.mkdirSync(dir, { recursive: true });
      const bytes = zlib.gzipSync(JSON.stringify(value)), file = `${habit}.json.gz`, l = licence();
      fs.writeFileSync(path.join(dir, file), bytes);
      const entry = { habit, file, ...(code ? { code } : {}), treebank: path.basename(corpus), ...(parsedBy ? { parsedBy } : {}), train, heldOut, learnedFrom: from, licence: l, licenceFrom: "README", status: COMMERCIAL.includes(l) ? "releasable" : "withheld", sha256: sha(bytes), bytes: bytes.length };
      fs.writeFileSync(manifest, JSON.stringify(read().filter((e) => e.habit !== habit).concat(entry), null, 1) + "\n");
      return entry;
    },
    load(habit) {
      const e = read().find((x) => x.habit === habit); if (!e) throw new Error(`no saved habit ${habit} in ${dir}: run who-learn.mjs`);
      const bytes = fs.readFileSync(path.join(dir, e.file)); if (sha(bytes) !== e.sha256) throw new Error(`${e.file}: sha256 differs from the manifest`);
      return { value: JSON.parse(zlib.gunzipSync(bytes).toString("utf8")), entry: e };
    },
    manifest: read,
  };
}
