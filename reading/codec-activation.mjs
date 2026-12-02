// codec-activation.mjs — THE ACTIVATION CHANNEL: what was just being heard is kept in the shared log, not in a process's memory, so the next reader (this one after a
// restart, or another repo's agent) starts from it. Owner, 2026-12-02: "the track of recent language can be preserved in the activation channel of the pharos".
// The log had no such channel; this declares it: kind `activation`, one deposit per read, append-only. Nothing is erased; an old deposit FADES when read back
// (kernel/stigmergy.js trailWeight, power law, age in seconds as the slope was measured). Shares and counts only, never text.
import { join } from "node:path"; import { pathToFileURL } from "node:url";
export const ADDR = "activation:codec";
export async function channel({ pharosRepo, zenodotus, dir, writer = "panini.reader" }) {
  const P = await import(pathToFileURL(join(pharosRepo, "lib/pharos.mjs")).href), { record } = await import(pathToFileURL(join(pharosRepo, "lib/gate.mjs")).href), { trailWeight } = await import(pathToFileURL(join(zenodotus, "native/kernel/stigmergy.js")).href);
  return {
    /** the latest deposit, faded toward knowing nothing by its age -> { shares, switches, seen, weight, ageSeconds } or null */
    recall(codes, now = Date.now()) {
      const last = P.entries(P.open("pharos-work", { dir, writer })).filter((e) => e.kind === "activation" && e.addr === ADDR).sort((x, y) => x.body.at_ms - y.body.at_ms).at(-1) /* the log orders unchained entries by cause, not by clock: take the newest by its own time */; if (!last) return null;
      const at = Date.parse(last.at), w = trailWeight(at, now, { law: "power" }), u = 1 / codes.length;
      return { shares: Object.fromEntries(codes.map((c) => [c, w * (last.body.shares[c] ?? 0) + (1 - w) * u])), switches: last.body.switches, seen: last.body.seen, weight: w, ageSeconds: (now - at) / 1000 };
    },
    deposit(state, extra = {}) { return record(pharosRepo, { door: "panini:activation", cell: "SIG·Figure", kind: "activation", writer, addr: ADDR, pharosDir: dir, chatterDir: join(dir, "chatter"), body: { shares: Object.fromEntries(Object.entries(state.shares).map(([k, v]) => [k, +v.toFixed(4)])), switches: +state.switches.toFixed(3), seen: state.seen, ...extra, at_ms: Date.now() } }); },
  };
}
