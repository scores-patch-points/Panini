#!/usr/bin/env node
// audit.mjs: THE VAULT, OPENED BY A PERSON. It asks one thing: were the gains seen on select real?
//   VAULT_OPEN=<claim> node scripts/improve/audit.mjs --state=<dir> --claim=<id> --person=<who opens it> [--priors=<label>=<dir>,...]
//   <id> is a taken claim, or gen-<n> for everything generation n took and still holds.
// Env, no defaults: UD_TREEBANKS, KHORA_PRIORS_DIR, HL_DOOR, and VAULT_OPEN, which must spell the claim. The loop never sets VAULT_OPEN; nothing else reads the vault.
// For each move audited it reads the vault of the language moved, before and after, and puts the vault's gain beside select's:
//   real          the vault's gain has the lower end of its 95% interval above zero
//   flat          the vault's gain is not above zero AND is shown smaller than select's (whole 95% interval of vault minus select below zero): select was fitted to. HALT is written.
//   cannot tell   neither: the vault is too small to say (its size is printed)
// The vault's sentences are marked opened in VAULT.tsv BEFORE they are read, and are never a vault again: a second opening is refused. (Drawing the next vault from a fold is not built.)
import fs from "node:fs"; import path from "node:path";
import { ROOT, TYPED, args, need, refuse, stateDir, priorsArms, places, readJson, readTsv, ledgerAppend, ledgerRead, relayed, seedOf } from "./lib.mjs"; import { exportTree } from "./moves.mjs"; import { scoreRun, compare, brief, pct } from "./judge.mjs"; import { takePart } from "../../eval/scoreboard/splits.mjs";

const a = args(), state = stateDir(a), P = places(state), id = a.claim ?? refuse("say what to audit: --claim=<id> or --claim=gen-<n>");
if (process.env.VAULT_OPEN !== id) refuse(`the vault is sealed. A person opens it for one claim: VAULT_OPEN=${id} node scripts/improve/audit.mjs --claim=${id} --person=<who>`); if (typeof a.person !== "string" || !a.person.trim()) refuse("the vault is sealed. A person opens it, and says who: --person=<who>");
need("UD_TREEBANKS", "folders of UD_* treebanks"); need("HL_DOOR", "the dictionary door"); const arms = priorsArms(a), L = ledgerRead(state), back = new Set(L.filter((l) => l.kind === "rollback").map((l) => l.claim));
const takes = L.filter((l) => l.kind === "take" && !back.has(l.claim) && (id.startsWith("gen-") ? `gen-${l.generation}` === id : l.claim === id)); if (!takes.length) refuse(`nothing taken and still held is called ${id}`);
const rows = readTsv(P.vault), stems = [...new Set(takes.map((t) => L.find((l) => l.kind === "candidate" && l.claim === t.claim).stem))].sort();
for (const s of stems) { const r = rows.find((x) => x[0] === s); if (!r || r[5] !== "sealed") refuse(`the vault of ${s} is ${r ? r[5] : "not drawn"}: its sentences are retired and cannot audit again`); if (!+r[2]) refuse(`${s} has no vault (too few held-out sentences): it cannot be audited`); }
try { process.env.BOARD_TICKET = takePart(`improve:${id}`, stems.map((s) => `vault/${s}`), { person: a.person }); } catch (e) { refuse(e.message); }   // written on the scoreboard's one list first
fs.writeFileSync(P.vault, rows.map((r) => (stems.includes(r[0]) ? [...r.slice(0, 5), `opened by ${id}`] : r).join("\t")).join("\n") + "\n");
const found = [], only = stems.join(","); let flat = false;
try { for (const t of takes) { const c = L.find((l) => l.kind === "candidate" && l.claim === t.claim), [stem, measure] = c.target.split(":"), base = exportTree(ROOT, t.parent, path.join(P.exports, t.parent)), cand = exportTree(ROOT, t.commit, path.join(P.exports, t.commit));
    for (const arm of arms) { const sel = compare(scoreRun({ state, checkout: base, arm, split: "select", only }), scoreRun({ state, checkout: cand, arm, split: "select", only }), c.seed ?? TYPED.seed, `${t.claim}:audit-select`)[stem].measures[measure];
      const va = compare(scoreRun({ state, checkout: base, arm, split: "vault", only }), scoreRun({ state, checkout: cand, arm, split: "vault", only }), c.seed ?? TYPED.seed, `${t.claim}:audit-vault`)[stem], v = va.measures[measure];
      const diff = Array.from(v.draws, (x, i) => x - sel.draws[i]).sort((x, y) => x - y), hi = diff[Math.floor((1 - (1 - TYPED.interval) / 2) * diff.length) - 1], finding = v.lo > 0 ? "real" : sel.gain > 0 && hi < 0 ? "flat" : "cannot tell"; if (finding === "flat") flat = true;
      found.push({ claim: t.claim, stem, measure, arm: arm.label, select: brief(sel), vault: brief(v), vaultSentences: va.sentences, vaultMinusSelectHigh: pct(hi), finding }); } }
} catch (e) { console.error(`the audit stopped (the vault of ${only} is opened all the same): ${e.message}`); process.exit(2); }
if (flat) fs.writeFileSync(P.halt, `the audit of ${id} found select up and the vault flat: the loop was fitting select. Roll the moves back or draw new parts before it runs again.\n`);
ledgerAppend(state, "audit", { claim: id, opened: stems, found, halted: flat }); await relayed();
for (const f of found) console.log(`${f.claim} ${f.stem} ${f.measure} [${f.arm}]: select ${f.select.gain >= 0 ? "+" : ""}${f.select.gain} (${f.select.low} to ${f.select.high}); vault ${f.vault.gain >= 0 ? "+" : ""}${f.vault.gain} (${f.vault.low} to ${f.vault.high}) on ${f.vaultSentences} sentences: ${f.finding}`);
console.log(flat ? `HALT written: ${P.halt}` : "no halt"); process.exit(0);
