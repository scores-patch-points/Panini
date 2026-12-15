// eval/reading-baseline/frozen/nonet.mjs: preloaded into every freeze worker. No network during a freeze run, so two runs cannot differ by what a server said; every attempt is named on stderr.
globalThis.fetch = async (u) => {
  process.stderr.write(`NET-BLOCKED ${String(u?.url ?? u).slice(0, 120)}\n`);
  throw new Error("network blocked in a freeze run");
};
