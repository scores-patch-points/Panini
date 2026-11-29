// the-fold/fold-coref.mjs: THE BEINGS A TEXT NAMES, FOLDED FROM ITS MARKS (2026-11-28). Not a read: it takes the rows a reading already left
// (pharos-reading.mjs readingRows, or the same rows unpacked from their marks by reading-pack.mjs) and says which tokens name a being and
// which names are one being. Nothing is tokenized, parsed or searched for: a mention is the tokens the parse gave a name, and its place is
// those tokens' own addresses, so no text is scanned (rows unpacked from marks take their forms from the text AT their addresses:
// reading-pack.mjs unpackRows(pack, text); rows unpacked with no text have no lemma for a name, and are refused). One pass over the rows.
//   beingsFromRows(rows) -> { beings: [{ ref, key, names, spans: [[at, end]...] }], mentions: [{ being, at, end, s }], counts }
// THE NAME SIGNAL (the read admits a being only by a name): a token the codec tagged PROPN, with the PROPN tokens joined to it as parts of
// one name (deprel flat, flat:name or compound, as the codec labelled them), taken as one contiguous run.
// ONE NAME, ONE BEING, on the codec's lemmas, never on a spelling: the same lemmas in the same order are the same being; a name whose lemmas
// are a contiguous run inside exactly ONE longer name already met is that being ("Petrova" after "Anna Petrova"), and a longer name that
// holds exactly one shorter being's name takes it over. A name that fits two beings is NOT joined to either: it is its own being and is
// counted (`ambiguous`), a line held open for whoever judges identity (penelope), not a guess.
// What it is: khora's NOMINATION of the named beings. Pronouns and descriptions are not bound here: janus lists every candidate
// (janus organs/binding-evidence.mjs) and penelope commits or holds (penelope organs/anaphor-commit.mjs).
// `names: "whole"` (2026-11-28, OFF by default; EXPLORATORY): beingsFromRows(rows, { names: "whole", language | nameParts }) keys a being by its WHOLE name instead (the-fold/fold-names.mjs, which says what a whole name
// is) and adds `aliases`. Absent, nothing here changes. MEASUREMENT SWITCH (not an interface): with no `names` option given, the environment FOLD_NAMES=whole turns it on and FOLD_NAMES_LANG (e.g. en) names the
// language whose name-parts prior is read, so a harness that calls beingsFromRows(rows) through pharos-fold.mjs can be scored with it; unset, the output is what it was.
import crypto from "node:crypto"; import { wholeNameBeings } from "./fold-names.mjs";
const PART = new Set(["flat", "flat:name", "compound"]);
const sha16 = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex").slice(0, 16);
const runIn = (short, long) => { for (let i = 0; i + short.length <= long.length; i++) { let ok = true; for (let j = 0; j < short.length; j++) if (short[j] !== long[i + j]) { ok = false; break; } if (ok) return true; } return false; };

// eachSentenceRuns(rows, cb): the name runs of each sentence, in the order beingsFromRows admits them (by the name's head token): cb(sent, [{ head, toks, lo, hi }]) with lo..hi the run's first and last token ids.
function eachSentenceRuns(rows, cb) {
  let i = 0;
  while (i < rows.length) {                                   // one sentence at a time: rows of a sentence are contiguous and their ids count from 1
    let j = i; while (j < rows.length && rows[j].s === rows[i].s) j++;
    const sent = rows.slice(i, j), taken = new Set(), runs = [];
    const partOf = (r) => { const h = r.head > 0 ? sent[r.head - 1] : null; return r.upos === "PROPN" && PART.has(r.deprel) && h?.upos === "PROPN" ? h : null; };
    const top = (r) => { let c = r; for (let n = 0; n < 32; n++) { const h = partOf(c); if (!h) break; c = h; } return c; };
    for (const r of sent) {
      if (r.upos !== "PROPN" || taken.has(r.id) || top(r) !== r) continue;
      let lo = r.id, hi = r.id;                                 // the contiguous run of this name's own parts around its head
      while (lo > 1 && sent[lo - 2].upos === "PROPN" && top(sent[lo - 2]) === r) lo--;
      while (hi < sent.length && sent[hi].upos === "PROPN" && top(sent[hi]) === r) hi++;
      const toks = sent.slice(lo - 1, hi); for (const t of toks) taken.add(t.id);
      runs.push({ head: r, toks, lo, hi });
    }
    cb(sent, runs); i = j;
  }
}
export function beingsFromRows(rows, opts = undefined) {
  if (!Array.isArray(rows)) throw new TypeError("beingsFromRows: rows must be the reader's rows");
  const names = opts?.names ?? (typeof process !== "undefined" ? process.env?.FOLD_NAMES : undefined) ?? null;
  if (names === "whole") return wholeNameBeings(rows, { nameParts: opts?.nameParts ?? null, language: opts?.language ?? (opts?.names ? null : process.env?.FOLD_NAMES_LANG ?? null), eachSentenceRuns, sha16, runIn });
  if (names != null && names !== "") throw new TypeError('beingsFromRows: names is "whole" or absent');
  const beings = [], byKey = new Map(), mentions = []; let ambiguous = 0, unaddressed = 0;
  const admit = (lemmas, at, end, s) => {
    const key = lemmas.join("\u0001"); let b = byKey.get(key);
    if (!b) {
      const inside = beings.filter((x) => x.names.some((n) => n.length > lemmas.length && runIn(lemmas, n)));          // this name is part of a longer one already met
      const holds = inside.length ? [] : beings.filter((x) => x.names.every((n) => n.length < lemmas.length) && x.names.some((n) => runIn(n, lemmas)));   // or holds a shorter one
      const one = inside.length === 1 ? inside[0] : holds.length === 1 ? holds[0] : null;
      if (!one && (inside.length > 1 || holds.length > 1)) ambiguous++;
      b = one ?? { ref: `ref:name:${sha16(key)}`, key, names: [], spans: [] }; if (!one) beings.push(b);
      b.names.push(lemmas); byKey.set(key, b);
    }
    b.spans.push([at, end]); mentions.push({ being: b.ref, at, end, s });
  };
  eachSentenceRuns(rows, (sent, runs) => { for (const { head: r, toks } of runs) {
    if (toks.some((t) => t.at == null)) { unaddressed++; continue; }
    if (toks.some((t) => t.lemma == null)) throw new TypeError("beingsFromRows: a name has no lemma: rows unpacked from marks need the text they point into (unpackRows(pack, text))");
    admit(toks.map((t) => String(t.lemma ?? "")), toks[0].at, toks.at(-1).end, r.s);
  } });
  return { beings: beings.map((b) => ({ ref: b.ref, key: b.key, names: b.names, spans: b.spans })), mentions, counts: { beings: beings.length, mentions: mentions.length, ambiguous, unaddressed } };
}

// ── MORE KINDS OF REFERENT, FROM THE SAME ROWS (2026-11-28, PREREG-ROUND34) ─────────────────────────────────────────────────────────────
// THE REFERENT RULE (CLAUDE.md): the giver counts every mention; the read admits a being only by a name, so most of what is counted is not
// a referent. Each kind below is read off the codec's rows (part of speech, features, relation, lemma), never off a spelling, in one pass.
//   speakersFromRows(rows)   the speaker and the addressee: a PRON row with PronType=Prs and Person=1 (singular: ref:speaker; plural:
//                            ref:speakers) or Person=2 (ref:addressee). One referent of each per document: round 30 measured that one
//                            referent for all first-person mentions scores as well as the quotation structure (44.74 against 43.75).
//   nominalsFromRows(rows, { rule })  common-noun referents. A mention is a NOUN row that is not a modifier inside another noun's name
//                            (compound) and not a name part; its KEY is its lemma, its number and the lemmas of its own modifiers
//                            (compound, amod, flat, nummod: the words that say WHICH one). Rules, each a declared arm:
//                              "strict"    the same key is the same referent
//                              "definite"  strict, and a later mention with a definite or demonstrative determiner and no modifier of its
//                                          own joins the most recent referent with its lemma and number ("a red car ... the car")
//                              "head"      the same lemma and number is the same referent (the widest; the control for precision)
//                            A referent with one mention is kept in the result and marked `single`; the caller decides whether to write it.
//   neuterFromRows(rows, mentions, { window })  it / they (PRON, PronType=Prs, Person=3, no Gender or Gender=Neut): the most recent
//                            mention before it, within `window` sentences, that agrees in number and is not a person-class referent
//                            the caller excludes; a subject first. Nominated, never committed.
const feats = (s) => { const m = new Map(); if (typeof s !== "string" || !s || s === "_") return m; for (const part of s.split("|")) { const i = part.indexOf("="); if (i > 0) m.set(part.slice(0, i), part.slice(i + 1)); } return m; };
const baseRel = (d) => { const x = String(d ?? ""), i = x.indexOf(":"); return i < 0 ? x : x.slice(0, i); };
const sentencesOf = (rows) => { const out = []; let i = 0; while (i < rows.length) { let j = i; while (j < rows.length && rows[j].s === rows[i].s) j++; out.push(rows.slice(i, j)); i = j; } return out; };
// speakersFromRows(rows, { blocks }) (PREREG-ROUND36): when the document DECLARES whose turn a block is (a block with `who`, and `whom` when it says so), a first-person singular pronoun in it is THAT speaker
// (ref:speaker:<who>) and a second-person pronoun is the one addressed (ref:speaker:<whom> when the block names exactly one, so a "you" said to Dan is the Dan whose "I" comes next). A block that declares no speaker,
// and a text with no blocks, keep the one-per-document referents. The who and whom are the document's own labels, compared exactly as identifiers; no pronoun's spelling is read.
export function speakersFromRows(rows, { blocks = null } = {}) {
  if (blocks?.some((b) => b.who)) { const mentions = []; let bi = 0;
    for (const r of rows) { if (r.upos !== "PRON" || r.at == null) continue; const f = feats(r.feats); if (f.get("PronType") !== "Prs") continue; const p = f.get("Person"); if (p !== "1" && p !== "2") continue;
      while (bi + 1 < blocks.length && blocks[bi + 1].at <= r.at) bi++; const b = blocks[bi] && blocks[bi].at <= r.at && r.at < blocks[bi].end ? blocks[bi] : null, who = b?.who ?? null, whom = b?.whom ?? null;
      mentions.push({ being: p === "1" ? (f.get("Number") === "Plur" ? (who ? `ref:speakers:${who}` : "ref:speakers") : who ? `ref:speaker:${who}` : "ref:speaker") : whom ? `ref:speaker:${whom}` : who ? `ref:addressee:${who}` : "ref:addressee", at: r.at, end: r.end, s: r.s }); }
    return { mentions, byTurn: true }; }
  const mentions = [];
  for (const r of rows) { if (r.upos !== "PRON" || r.at == null) continue; const f = feats(r.feats); if (f.get("PronType") !== "Prs") continue; const p = f.get("Person"); if (p === "1") mentions.push({ being: f.get("Number") === "Plur" ? "ref:speakers" : "ref:speaker", at: r.at, end: r.end, s: r.s }); else if (p === "2") mentions.push({ being: "ref:addressee", at: r.at, end: r.end, s: r.s }); }
  return { mentions };
}
const WHICH = new Set(["compound", "amod", "flat", "nummod"]), DEFINITE = (k) => { const f = feats(k.feats); return baseRel(k.deprel) === "det" && (f.get("Definite") === "Def" || f.get("PronType") === "Dem"); };
export function nominalsFromRows(rows, { rule = "strict", compounds = false } = {}) {   // compounds (PREREG-ROUND35): a NOUN that modifies another noun ("car park": car) is a mention too, as the giver counts it
  if (!["strict", "definite", "head", "headnew"].includes(rule)) throw new TypeError("nominalsFromRows: rule is strict, definite, head or headnew");   // headnew (PREREG-ROUND35): head, but a mention with an INDEFINITE article opens a new referent for its lemma and number, which later mentions then join ("a car ... the car ... a car": two cars)
  const byKey = new Map(), byHead = new Map(), referents = [], mentions = [];
  for (const sent of sentencesOf(rows)) for (const r of sent) {
    if (r.upos !== "NOUN" || r.at == null || r.lemma == null || (baseRel(r.deprel) === "compound" && !compounds) || baseRel(r.deprel) === "flat") continue;
    const kids = sent.filter((k) => k.head === r.id), which = kids.filter((k) => WHICH.has(baseRel(k.deprel))).map((k) => String(k.lemma ?? "")), number = feats(r.feats).get("Number") ?? "", headKey = `${r.lemma}\u0001${number}`, key = rule === "head" || rule === "headnew" ? headKey : `${headKey}\u0001${which.join("\u0001")}`;
    let ref = byKey.get(key);
    if (ref && rule === "headnew" && kids.some((k) => baseRel(k.deprel) === "det" && feats(k.feats).get("Definite") === "Ind")) { ref = { ref: `ref:nominal:${sha16(`${key}\u0001${r.at}`)}`, key, lemma: r.lemma, number, spans: [] }; referents.push(ref); byKey.set(key, ref); }
    if (!ref && rule === "definite" && !which.length && kids.some(DEFINITE)) ref = byHead.get(headKey) ?? null;
    if (!ref) { ref = { ref: `ref:nominal:${sha16(key)}`, key, lemma: r.lemma, number, spans: [] }; referents.push(ref); byKey.set(key, ref); }
    byHead.set(headKey, ref); ref.spans.push([r.at, r.end]); mentions.push({ being: ref.ref, at: r.at, end: r.end, s: r.s, number, subject: baseRel(r.deprel) === "nsubj" });
  }
  return { referents: referents.map((x) => ({ ...x, single: x.spans.length === 1 })), mentions };
}
export function neuterFromRows(rows, mentions, { window = 2, exclude = new Set(), gendered = null, groupOf = null } = {}) {   // groupOf (PREREG-ROUND36): (row or mention) -> the block or episode it lies in; a candidate outside the pronoun's own is not offered   // gendered (PREREG-ROUND35): the addresses of he/she pronouns the presence rung left with no answer; they are nominated the same way
  const ms = mentions.filter((m) => !exclude.has(m.being)).sort((a, b) => a.at - b.at), out = []; let hi = 0; const live = [];
  for (const r of rows) {
    if (r.at == null) continue; while (hi < ms.length && ms[hi].end <= r.at) live.push(ms[hi++]);
    if (r.upos !== "PRON") continue; const f = feats(r.feats); if (f.get("PronType") !== "Prs" || f.get("Person") !== "3") continue; const g = f.get("Gender"); if ((g === "Masc" || g === "Fem") && !gendered?.has(r.at)) continue;
    const number = f.get("Number") ?? "", cands = []; const g0 = groupOf ? groupOf(r) : null; for (let i = live.length - 1; i >= 0 && r.s - live[i].s <= window; i--) if ((!number || !live[i].number || live[i].number === number) && (!groupOf || groupOf(live[i]) === g0)) cands.push(live[i]);
    const pick = cands.find((c) => c.subject) ?? cands[0]; if (pick) out.push({ at: [r.at, r.end], ref: pick.being, s: r.s });
  }
  return { bindings: out };
}

// ── WHAT THE PARSE ITSELF SAYS IS ONE REFERENT (2026-11-28, PREREG-ROUND35) ───────────────────────────────────────────────────────────────
// Two constructions state identity in the rows, with no agreement to weigh and no distance to rank (the multi-pass sieve's "precise constructs": Raghunathan et al. 2010; Lee et al. 2013):
//   a relative pronoun   a PRON with PronType=Rel inside a clause that modifies a noun (the clause's head has relation acl:relcl): the pronoun is that noun ("the man who left": who = man)
//   an apposition        a NOUN or PROPN with relation appos is its head ("Anna, the baker": baker = Anna)
// constructsFromRows(rows) -> { relatives: [{ at, end, nounAt, s }], appositions: [{ at, headAt, s }] }: token addresses only; the caller knows which referent stands at an address.
export function constructsFromRows(rows) {
  const relatives = [], appositions = [];
  for (const sent of sentencesOf(rows)) { const byId = new Map(sent.map((r) => [r.id, r]));
    for (const r of sent) { if (r.at == null) continue;
      if (r.upos === "PRON" && feats(r.feats).get("PronType") === "Rel") { let c = r, noun = null; for (let n = 0; n < 8 && c && c.head > 0; n++) { if (c.deprel === "acl:relcl") { noun = byId.get(c.head); break; } c = byId.get(c.head); } if (noun && noun.at != null && (noun.upos === "NOUN" || noun.upos === "PROPN")) relatives.push({ at: r.at, end: r.end, nounAt: noun.at, s: r.s }); }
      if ((r.upos === "NOUN" || r.upos === "PROPN") && baseRel(r.deprel) === "appos") { const h = byId.get(r.head); if (h && h.at != null && (h.upos === "NOUN" || h.upos === "PROPN")) appositions.push({ at: r.at, headAt: h.at, s: r.s }); } } }
  return { relatives, appositions };
}

// NAMES INSIDE NAMES (PREREG-ROUND35): a name's run of tokens can hold another being's whole name ("the New York City Council": New York City). nestedNames(rows, B) -> [{ being, at, end, s }]: for each name mention of two
// tokens or more, every shorter contiguous run of its lemmas that is, exactly, a name of a DIFFERENT being of this text (so it stands on its own somewhere) is a mention of that being. Lemmas compared, addresses kept.
export function nestedNames(rows, B) {
  const byKey = new Map(); for (const b of B.beings) for (const n of b.names) byKey.set(n.join("\u0001"), b.ref); const rowAt = new Map(rows.filter((r) => r.at != null).map((r) => [r.at, r])), order = rows.filter((r) => r.at != null), ix = new Map(order.map((r, i) => [r.at, i])), out = [];
  for (const m of B.mentions) { const i0 = ix.get(m.at); if (i0 === undefined) continue; const toks = []; for (let i = i0; i < order.length && order[i].end <= m.end; i++) toks.push(order[i]); if (toks.length < 2) continue;
    for (let len = toks.length - 1; len >= 1; len--) for (let a = 0; a + len <= toks.length; a++) { const ref = byKey.get(toks.slice(a, a + len).map((t) => String(t.lemma ?? "")).join("\u0001")); if (ref && ref !== m.being) out.push({ being: ref, at: toks[a].at, end: toks[a + len - 1].end, s: m.s }); } }
  return out;
}
