// custody.mjs — a chain of custody for what a read left in the log, as a layer BESIDE the reader.
// Nothing in the reader changes: this reads what the reader wrote, proves which document each entry came from, and
// writes new entries that cite the old ones. A prototype of the alt plan (README.md in the folder above).
//
// pharos is a parameter: pass the loaded pharos module. There is no default path to it.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const KINDS = { "doc.referent": "INS·Figure", "doc.speaker": "INS·Figure", "doc.being": "INS·Figure", "doc.chain": "CON·Figure" };

/** the header claims a file states of itself, as the file states them; a claim no one states is absent */
export function headerOf(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text), claims = {}; // regex-ok: the frontmatter block of a file, a file format, not language
  for (const line of m ? m[1].split(/\r?\n/) : []) { // regex-ok: line breaks of a file format
    const i = line.indexOf(":"); if (i < 1) continue;
    const v = line.slice(i + 1).trim().replace(/^"|"$/g, "").trim(); if (v) claims[line.slice(0, i).trim().toLowerCase()] = v; // regex-ok: quote marks around a header value, a file format
  }
  return claims;
}

/** whose voice, from the first source that exists. Else a typed gap; never a guess */
export function speakerOf(claims, fileName) {
  for (const k of ["author", "interviewee/creator", "interviewee", "who", "speaker"]) if (claims[k]) return { name: claims[k], from: `header.${k}`, kind: "person" };
  if (claims.author_catalog) return { name: claims.author_catalog, from: "header.author_catalog", kind: "person" };
  const code = /^([A-Z]{3}_se\d_ag\d_[mf]_\d+)(_\d+)?$/.exec(path.basename(fileName, ".txt")); // regex-ok: a corpus file-name convention for a speaker code, not language
  if (code) return { name: code[1], from: "file name", kind: "code" };
  if (claims.attribution || claims.source) return { name: claims.attribution ?? claims.source, from: claims.attribution ? "header.attribution" : "header.source", kind: "institution" };
  return { name: null, from: null, kind: "gap", gap: "no_speaker" };
}

const squash = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ""); // regex-ok: compares the characters at a span with a surface, ignoring punctuation; it decides nothing about meaning
/** a being belongs to a document only if the characters at its span, compared without punctuation, are the being's own surface */
export const spanProves = (being, text) => {
  const surfaces = (being.surfaces ?? [being.surface]).map(squash);
  return Array.isArray(being.spans) && being.spans.length > 0 && being.spans.every(([x, y]) => surfaces.includes(squash(text.slice(x, y))));
};

/** the documents in a folder, each with its sha256, found by content: no file name is assumed */
export function documentsIn(dir) {
  const out = [];
  for (const f of fs.readdirSync(dir).sort()) {
    const abs = path.join(dir, f); if (!fs.statSync(abs).isFile()) continue;
    const raw = fs.readFileSync(abs); out.push({ file: f, sha: sha256(raw), text: raw.toString("utf8") });
  }
  return out;
}

const declare = (P, h) => {
  for (const [kind, cell] of Object.entries(KINDS)) if (!P.fold(h, { kind: "kind", addr: `kind:${kind}` }).entries.length) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell } });
};

/** write the chain. Returns counts. Idempotent: an entry that is already there is not written twice */
export function link(P, h, docs) {
  declare(P, h);
  const es = P.entries(h), acts = new Map(es.filter((e) => e.kind === "act").map((a) => [a.addr.replace("sha256:", ""), a]));
  const counts = { documents: 0, speakers: 0, beingsScoped: 0, beingsUnproved: 0, beingsWithoutSpan: 0, linked: 0, documentsWithoutAct: 0 };
  const refs = new Map();
  for (const d of docs) {
    const act = acts.get(d.sha); if (!act) { counts.documentsWithoutAct++; continue; }
    const header = headerOf(d.text), spk = speakerOf(header, d.file);
    const ref = P.weave(h, { cell: "INS·Figure", kind: "doc.referent", addr: `doc:${d.sha}`, of: [act.id], body: { sha256: d.sha, file: d.file, characters: d.text.length, header: { title: header.title ?? null, licence: header.license ?? null, perspective: header.perspective ?? null, source: header.source ?? null } } });
    P.weave(h, { cell: "INS·Figure", kind: "doc.speaker", addr: `doc:${d.sha}/speaker`, of: [ref.id], body: spk });
    refs.set(d.sha, ref); counts.documents++; counts.speakers++;
  }
  // the many entries (a being, a chain link) go in one write where the log library can: pharos's weave reads every entry on each call. Each cites only what is already in the log
  const have = new Set(es.filter((e) => e.kind === "doc.being" || e.kind === "doc.chain").map((e) => e.addr)), inputs = [];
  const add = (input) => { if (!have.has(input.addr)) { have.add(input.addr); inputs.push(input); } };
  const link1 = (from, ref, proof) => { add({ cell: "CON·Figure", kind: "doc.chain", addr: `doc:${ref.body.sha256}/chain:${from.id.slice(0, 12)}`, of: [from.id, ref.id], body: { proof } }); counts.linked++; };
  for (const e of es) {
    if (e.kind === "being" && !e.body?.spans?.length) { counts.beingsWithoutSpan++; continue; } // named, not guessed: no span, no proof of which document
    if (e.kind === "being" && e.body?.spans?.length) {
      const hits = docs.filter((d) => refs.has(d.sha) && spanProves(e.body, d.text));
      if (hits.length !== 1) { counts.beingsUnproved++; continue; }
      const ref = refs.get(hits[0].sha), name = String(e.addr).replace(/^ref:auto:/, ""); // regex-ok: the prefix of an address, an id
      add({ cell: "INS·Figure", kind: "doc.being", addr: `doc:${hits[0].sha}/being:${name}`, of: [e.id, ref.id], body: { name, surface: e.body.surface, spans: e.body.spans, proof: "the characters at the span are the surface" } });
      counts.beingsScoped++;
    } else if (["coref.proposal", "act", "language.loop", "text-marks", "text-referents", "work"].includes(e.kind)) {
      const body = JSON.stringify(e.body ?? {}), sha = [...refs.keys()].find((s) => String(e.addr).includes(s) || String(e.addr).includes(s.slice(0, 16)) || body.includes(s));
      if (sha) link1(e, refs.get(sha), String(e.addr).includes(sha.slice(0, 16)) ? "address" : "named in the entry");
    }
  }
  if (typeof P.weaveMany === "function") P.weaveMany(h, inputs); else for (const input of inputs) P.weave(h, input);
  return counts;
}

/** does every link hold? A document whose bytes no longer match its address breaks the chain, and everything resting on it falls */
export function verify(P, h, docs) {
  const es = P.entries(h), byId = new Map(es.map((e) => [e.id, e])), bySha = new Map(docs.map((d) => [d.sha, d]));
  const refs = es.filter((e) => e.kind === "doc.referent"), report = { documents: [], standing: 0, fallen: 0, byKind: {} };
  // every document an entry rests on, not the first one found: an entry resting on two documents falls if either changes
  const reachAll = (e, seen = new Set(), out = new Set()) => { if (!e || seen.has(e.id)) return out; seen.add(e.id); if (e.kind === "doc.referent") { out.add(e); return out; } for (const id of e.of ?? []) reachAll(byId.get(id), seen, out); return out; };
  const holds = new Map();
  for (const r of refs) { const d = bySha.get(r.body.sha256); holds.set(r.id, !!d); report.documents.push({ file: r.body.file, sha256: r.body.sha256.slice(0, 12), bytesMatchAddress: !!d }); }
  for (const e of es.filter((x) => x.kind.startsWith("doc.") || x.of?.length)) {
    const rs = [...reachAll(e)], kind = e.kind, c = (report.byKind[kind] ??= { reaches: 0, broken: 0, noDocument: 0 });
    if (!rs.length) c.noDocument++; else if (rs.every((r) => holds.get(r.id))) { c.reaches++; report.standing++; } else { c.broken++; report.fallen++; }
  }
  return report;
}
