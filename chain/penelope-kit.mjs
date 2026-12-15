// chain/penelope-kit.mjs — penelope holds no kernel: she is handed one (her organs/outside.mjs, PENELOPE_KIT). These scripts are what put the checkouts
// together, so they write the kit from the reader checkout they were already given (ZENODOTUS). A kit the caller names is left as it is.
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export function penelopeKit(zenodotus = process.env.ZENODOTUS) {
  if (process.env.PENELOPE_KIT) return process.env.PENELOPE_KIT;
  const at = (file) => JSON.stringify(pathToFileURL(join(zenodotus, file)).href);
  const kit = join(mkdtempSync(join(tmpdir(), "penelope-kit-")), "kit.mjs");
  writeFileSync(kit, [["bayesSurprise", "native/kernel/bayes-surprise.js"], ["perspective", "native/kernel/perspective.js"]].map(([name, file]) => `export * as ${name} from ${at(file)};`).join("\n"));
  return (process.env.PENELOPE_KIT = kit);
}
