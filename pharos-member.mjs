// pharos-member.mjs — PANINI ON A SHARED LOG. Whoever runs a tool hands this module to pharos (PHAROS_MEMBERS); pharos calls it when the log is used.
// It answers a `text` entry (body.text, or body.blob holding the bytes, with body.language) by reading it with the front door and writing the EOT records
// of that one read as `panini.read`. The dictionary answers for it, as for every read (HL_DOOR), or the text is not read and the log says why. No language declared: not read, and it says so (never English by default). Nothing is downloaded from here.
export const does = "reads each text entry into EOT records";
export const kinds = ["text"];
const MEMBERS = ["panini", "khora", "janus", "penelope"];
export const accepts = (e) => !MEMBERS.includes(e.by);

export async function react(e, { P, h }) {
  const text = typeof e.body?.text === "string" ? e.body.text : typeof e.body?.blob === "string" ? P.getBlob(h, e.body.blob)?.toString("utf8") : null;
  if (!text?.trim()) return { quiet: "no text string or blob on this entry" };
  const language = e.body.language;
  if (!language) return { quiet: "no language declared: not read (never English by default)" };
  process.env.WIKTIONARY_NO_FETCH ??= "1";
  const { readDocument } = await import("./reader/reading.js");
  const w = await readDocument(text, { language });
  const records = Object.keys(w.eot ?? {}).sort((a, b) => a - b).map((k) => w.eot[k]);
  const gaps = [...new Set((w.gaps ?? []).map((g) => g?.gap ?? g))];
  if (!records.length) return { quiet: `nothing was read: ${gaps.join(", ") || w.skipped || "no record came back"}` };
  if (!P.hasKind(h, "panini.read")) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:panini.read", body: { name: "panini.read", cell: "INS·Figure" } });
  const blob = P.putBlob(h, Buffer.from(JSON.stringify(records)));
  const out = P.weaveUnchained(h, { cell: "INS·Figure", kind: "panini.read", addr: `read:${e.id}`, of: [e.id], body: { source: e.id, language, records: blob, sentences: records.length, gaps } });
  return { wrote: [out], said: `read ${records.length} sentence(s)${gaps.length ? `; gaps: ${gaps.join(", ")}` : ""}` };
}
