#!/usr/bin/env node
// better-build.mjs: one entry for scripts/better.mjs, made and questioned by scripts/guard/guard.mjs, printed as JSON { why, entry, also }. A program of its own because better.mjs waits for each step and the guard does not.
import { check, openTrees } from "./guard/guard.mjs";
const o = JSON.parse(process.argv[2]), r = await check({ ...o, trees: openTrees(o.trees) }); process.stdout.write(JSON.stringify({ why: r.why, entry: r.first?.entry ?? null, also: r.first?.also ?? {} }));
