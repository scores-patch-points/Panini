// eval/reading-baseline/frozen/stable.mjs: one spelling for a value, so two runs can be compared byte for byte.
// Object keys are sorted, Maps and Sets are written out (JSON would silently write them as {}), elapsed time (`ms`) is left out,
// and the folders a run happens in are replaced by names.
export function stable(value, places = []) {
  const seen = new WeakSet();
  const walk = (v) => {
    if (typeof v === "string") return places.reduce((s, [from, to]) => (from ? s.split(from).join(to) : s), v);
    if (typeof v === "bigint") return `bigint:${v}`;
    if (typeof v === "function") return "function";
    if (v === null || typeof v !== "object") return v;
    if (seen.has(v)) return "cycle";
    seen.add(v);
    let out;
    if (v instanceof Map) out = { map: [...v].map(([k, x]) => [walk(k), walk(x)]) };
    else if (v instanceof Set) out = { set: [...v].map(walk) };
    else if (ArrayBuffer.isView(v)) out = { typed: v.constructor.name, values: Array.from(v) };
    else if (Array.isArray(v)) out = v.map(walk);
    else out = Object.fromEntries(Object.keys(v).filter((k) => k !== "ms" && v[k] !== undefined).sort().map((k) => [walk(k), walk(v[k])]));
    seen.delete(v);
    return out;
  };
  return JSON.stringify(walk(value) ?? null, null, 1) + "\n";
}
