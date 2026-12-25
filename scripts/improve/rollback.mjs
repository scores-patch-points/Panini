#!/usr/bin/env node
// rollback.mjs: TAKE A MOVE BACK. `git revert` of the move's commit on its local branch, with a ledger line. The ledger keeps the move it withdraws.
//   node scripts/improve/rollback.mjs --state=<dir> --claim=<id> --stamp=<the caller's date>
// Newest first: every take rewrites MANIFEST.json, so a move under later moves does not revert cleanly; this says so and changes nothing.
// It never pushes and never touches the work tree (the revert is made in a throwaway work tree that is removed). An INSTALL is rolled back by the hub's own `node evolve.mjs --back`.
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process";
import { ROOT, args, refuse, stateDir, places, ledgerAppend, ledgerRead, relayed } from "./lib.mjs"; import { git } from "./moves.mjs";

const a = args(), state = stateDir(a), P = places(state), id = a.claim ?? refuse("say which move: --claim=<id>"), stamp = typeof a.stamp === "string" ? a.stamp : refuse("hand in the date: --stamp=<date>. No clock is read."), L = ledgerRead(state);
const take = L.find((l) => l.kind === "take" && l.claim === id) ?? refuse(`no taken move is called ${id}`); if (L.some((l) => l.kind === "rollback" && l.claim === id)) refuse(`${id} is already rolled back`);
const head = git(ROOT, ["rev-parse", take.branch]), tmp = path.join(P.state, "better", `revert-${id}`), when = `${stamp}T00:00:00Z`, env = { ...process.env, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when }; fs.rmSync(tmp, { recursive: true, force: true });
git(ROOT, ["worktree", "add", "--detach", tmp, head]); let made = null, why = null;
try { const r = spawnSync("git", ["revert", "--no-edit", take.commit], { cwd: tmp, env, encoding: "utf8" }); if (r.status !== 0) { why = "it does not revert cleanly (later moves rest on it): roll the later moves back first, newest first"; spawnSync("git", ["revert", "--abort"], { cwd: tmp }); } else made = git(tmp, ["rev-parse", "HEAD"]); }
finally { git(ROOT, ["worktree", "remove", "--force", tmp]); }
if (!made) refuse(why, 1);
git(ROOT, ["update-ref", `refs/heads/${take.branch}`, made, head]);
const restored = take.changed.every((f) => { const was = spawnSync("git", ["rev-parse", "-q", "--verify", `${take.parent}:${f}`], { cwd: ROOT, encoding: "utf8" }).stdout.trim(), now = spawnSync("git", ["rev-parse", "-q", "--verify", `${made}:${f}`], { cwd: ROOT, encoding: "utf8" }).stdout.trim(); return head === take.commit ? was === now : true; });
ledgerAppend(state, "rollback", { generation: take.generation, claim: id, commit: take.commit, by: made, branch: take.branch, bytesAsBefore: head === take.commit ? restored : "not checked: later moves stand on top" }); await relayed();
console.log(`rolled back ${id}: ${take.commit.slice(0, 10)} reverted by ${made.slice(0, 10)} on ${take.branch}${head === take.commit ? `; the files are ${restored ? "the same bytes as before the move" : "NOT the bytes they were"}` : ""}`);
