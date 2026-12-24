// organs/where-by-claim.js — "WHERE …?" ANSWERED BY A CLAIM. The question is a claim with a hole (eot-clauses.js), each page is read into its referents (page-referents.js), and a page answers only where one of its own claims
// says the same thing OF THE SAME REFERENT. Places are then counted over independent hosts. Nothing here compares the asked name with a string in a sentence, and no model is asked anything. EXPLORATORY (eval/where-by-claim/PREREG.md).
//   whereByClaim({ question, pages: [{ url, host, text, items? }], rowsOf, eot, placeOf, equivalents }) -> { answer, within, beside, support, evidence, rivals, gap, why }
import { heldIn, BESIDE_CASE } from "./void-hunt.js";
import { foldToken } from "../adapters/text/name-spans.js";
import { isTimeNoun } from "../adapters/text/karaka-total.mjs";
import { readPage, askedOn, namedAlso, itemsFor, ASKED } from "../adapters/text/page-referents.js";
const low = (s) => String(s ?? "").toLowerCase();

/** The places a phrase names, finest first, each held by the next: "the village of Mvezo in Umtata" -> Mvezo, Umtata. Read off the rows between `a` and `b` (addresses in the sentence). A stretch with no name in it names no place. */
export function placesIn(rows, [a, b]) {
  const inIt = rows.filter((r) => r.start >= a && r.end <= b), parts = [[]], seps = [null];
  for (const r of inIt) { const cut = r.upos === "PUNCT" || r.upos === "VERB" || r.upos === "SCONJ" || (r.upos === "ADV" && r.deprel === "advmod" && String(r.feats).includes("PronType")) || (r.upos === "ADP" && low(r.form) !== "of") || r.upos === "CCONJ"; if (cut) { parts.push([]); seps.push(low(r.form)); } else parts.at(-1).push(r); }
  const out = []; let open = true;
  parts.forEach((p, i) => {
    if (!p.length || p.every((r) => r.upos === "DET")) return;                                               // "Goro, in the province": two marks in a row, not a place with no name
    if (!open || !p.some((r) => r.upos === "PROPN" && !isTimeNoun(r))) { if (out.length) open = false; return; }
    if (out.length && ![",", "in", "("].includes(seps[i])) { open = false; return; }
    let q = p; const of = p.findIndex((r) => low(r.form) === "of");
    if (of > 0 && !p.slice(0, of).some((r) => r.upos === "PROPN")) q = p.slice(of + 1);                       // "the village of Mvezo", "the chancel of Holy Trinity Church": the name is after the "of"
    const i0 = q.findIndex((r) => r.upos === "PROPN" || (r.upos === "ADJ" && r.form[0] !== low(r.form)[0])); if (i0 < 0) return; q = q.slice(i0);
    const last = q.findLastIndex((r) => r.upos === "PROPN" || (r.upos === "NOUN" && r.form[0] !== low(r.form)[0])); q = q.slice(0, last + 1); if (!q.length || q.every((r) => isTimeNoun(r))) return;
    if (q.length === 1 && p.some((r) => r.upos === "NUM" && (r.head === q[0].id || q[0].head === r.id))) return;      // "415 CE", "44 BCE": one word tied to a number dates or measures; it is not a place
    out.push({ start: q[0].start, end: q.at(-1).end });
  });
  return out;
}
const caseOf = (rows, at) => { const inIt = rows.filter((r) => r.start >= at[0] && r.end <= at[1]), ids = new Set(inIt.map((r) => r.id)), head = inIt.find((r) => !ids.has(r.head)); return head ? low(rows.find((r) => r.head === head.id && r.deprel === "case")?.form) : ""; };

/** THE QUESTION AS THE CLAIM IT LEAVES OPEN. "Where was Shakespeare buried?" is read by the parser with Shakespeare as the one who buries; "Smith was buried." is read right, and it is the same claim. So the reader reads the
 *  statement, with one plain surname standing for whatever is named (a name of several words breaks the reading round it: void-hunt.js readNamed), and the place is the hole. -> { v, names } | { gap } */
const STAND_IN = "Smith";
export function askedClaim(question, rowsOf, eot) {
  const w = String(question).trim().split("?").join("").split(" ").filter(Boolean), cap = (x) => !!x && [...x][0] !== [...x][0].toLowerCase(); if (low(w[0]) !== "where" || w.length < 4) return { gap: "not a question that asks where something was done" };
  const a = low(w[2]) === "the" ? 3 : 2, end = w.findLastIndex((x, i) => i >= a && cap(x)); if (end < a || !cap(w[a])) return { gap: "the question names nobody and nothing by name" };
  const name = w.slice(a, end + 1); if (name.some((x) => x.endsWith("'s") || x.endsWith("’s"))) return { gap: "it asks about a thing named only through its owner" };
  const tail = w.slice(end + 1); if (!tail.length) return { gap: "no doing is asked about" };
  const said = `${STAND_IN} ${low(w[1])} ${tail.join(" ")}.`, rows = rowsOf(said), c = eot(() => [{ sentence: said, rows, refOf: (r) => (r.form === STAND_IN ? ASKED : null) }]).clauses(said).find((x) => Object.values(x.roles).some((y) => y?.ref === ASKED));
  if (!c) return { gap: `no claim came out of “${said}”` };
  return { v: { pred: c.pred, hole: "where", slot: "adhikaraṇa", roles: { ...c.roles, adhikaraṇa: null } }, names: name };
}

/** @param placeIds (name) -> [id]: two answers that share one are one place said two ways */
export async function whereByClaim({ question, pages, rowsOf, eot, placeOf = async () => null, placeIds = () => [], placeAsked = () => true, equivalents = null }) {
  const none = (kind, detail) => ({ answer: null, gap: { kind, detail }, evidence: [], rivals: [], support: 0, links: [] }), asked0 = askedClaim(question, rowsOf, eot); if (asked0.gap) return none("no_void", asked0.gap);
  const byText = new Map(), E = eot((x) => (typeof x === "string" ? byText.get(x) ?? [] : x)), { v, names } = asked0, subj = Object.entries(v.roles).find(([, x]) => x?.ref === ASKED), trail = [];
  const read = pages.map((p) => { const page = p.read ?? readPage(p.text, { rowsOf, items: p.items }); return { p, page, asked: askedOn(page, names) }; });
  // a name one page declares for them is their name on the others too ("was born Augusta Ada Byron"): whole names only, and only names a page itself joined
  const also = read.flatMap(({ page, asked }) => namedAlso(page, asked));
  for (const r of read) { r.asked = [...new Set([...r.asked, ...askedOn(r.page, names, also)])]; r.items = r.asked.length ? itemsFor(r.page, r.asked) : []; trail.push({ host: r.p.host, asked: r.asked.length, beings: r.page.beings.length }); }
  for (const r of read) for (const it of r.items) if (!byText.has(it.sentence)) byText.set(it.sentence, [it]);
  const says = (items, links) => { const verbs = new Set([v.pred, ...links.map((l) => l.from)]); return items.filter((it) => it.rows.some((r) => verbs.has(low(r.lemma)))); };
  const claims = (links) => read.flatMap(({ p, items: all }) => { const items = says(all, links); return E.fillAll(v, items, links).flatMap((f) => { const it = items[f.order], named = it.rows.some((r) => r.upos === "PROPN" && it.refOf(r) === ASKED); return f.candidates.filter((c) => c.at).sort((a, b) => a.at[0] - b.at[0]).map((c) => {
    const chain = placesIn(it.rows, c.at).map((s) => it.sentence.slice(s.start, s.end)); return { host: p.host, url: p.url, named, sentence: it.sentence, at: it.offset, beside: BESIDE_CASE.includes(caseOf(it.rows, c.at)) ? caseOf(it.rows, c.at) : null, chain }; }).filter((c) => c.chain.length); }); });
  let links = [], got = claims(links);
  if (!got.length && equivalents) {                                                                            // "killed" asked, "murdered" written: a giver nominates and the dictionary licenses (verb-equivalents.js), and only when the exact verb said nothing
    const pool = [...new Set(read.flatMap(({ items }) => E.clauses(items.filter((it) => it.rows.some((r) => it.refOf(r) === ASKED))).filter((c) => c.roles[subj[0]]?.ref === ASKED).map((c) => c.pred)))].filter((x) => x !== v.pred);
    try { links = (await equivalents(v.pred, pool)).map((x) => ({ from: x.verb, to: v.pred, by: x.because })); } catch (e) { trail.push({ equivalents: String(e?.message ?? e).slice(0, 80) }); }
    if (links.length) got = claims(links);
  }
  const whys = () => { const n = {}; for (const { items, asked } of read) { const w = asked.length ? E.why(v, says(items, links), links) : "not_named_here"; n[w] = (n[w] ?? 0) + 1; } return n; };
  if (!got.length) return { ...none("no_claim", "no page says it of them"), why: whys(), trail };
  // the places, over independent hosts. `holds`: which place the pages put inside which
  const at = new Map(), holds = new Map(), said = (k, t) => (at.get(k) ?? at.set(k, { key: k, text: t, hosts: new Set(), first: new Set(), ev: [], near: new Map() }).get(k));
  for (const c of got) c.chain.forEach((t, i) => { const k = foldToken(t), x = said(k, t); x.hosts.add(c.host); if (!i) { x.first.add(c.host); if (c.beside) x.near.set(c.beside, (x.near.get(c.beside) ?? 0) + 1); } x.ev.push(c); if (i) (holds.get(foldToken(c.chain[i - 1])) ?? holds.set(foldToken(c.chain[i - 1]), new Set()).get(foldToken(c.chain[i - 1]))).add(k); });
  // which of these places holds which, as the pages say it anywhere ("London, England"): one vote a sentence, and the way round said most often stands
  const votes = new Map(); for (const { page } of read) for (const it of page.items) { let n = 0; const t = foldToken(it.sentence); for (const k of at.keys()) if (t.includes(k)) n++; if (n > 1) for (const [a, b] of heldIn(it.rows, isTimeNoun)) { const x = foldToken(a), y = foldToken(b); if (at.has(x) && at.has(y) && x !== y) votes.set(`${x}\u0001${y}`, (votes.get(`${x}\u0001${y}`) ?? 0) + 1); } }
  for (const [k, n] of votes) { const [x, y] = k.split("\u0001"); if (n > (votes.get(`${y}\u0001${x}`) ?? 0)) (holds.get(x) ?? holds.set(x, new Set()).get(x)).add(y); }
  for (const x of at.values()) { x.kind = await placeOf(x.text); x.ids = placeIds(x.text); }
  // two names of one place are counted together, under the name more hosts use
  for (const x of [...at.values()].sort((a, b) => b.hosts.size - a.hosts.size)) { const y = [...at.values()].find((o) => o !== x && at.has(x.key) && o.hosts.size <= x.hosts.size && o.ids.some((i) => x.ids.includes(i))); if (!y) continue;
    for (const h of y.hosts) x.hosts.add(h); for (const h of y.first) x.first.add(h); x.ev.push(...y.ev); x.also = [...(x.also ?? []), y.text]; at.delete(y.key);
    for (const [k, set] of [...holds]) { if (set.delete(y.key) && k !== x.key) set.add(x.key); if (k === y.key) { for (const z of set) if (z !== x.key) (holds.get(x.key) ?? holds.set(x.key, new Set()).get(x.key)).add(z); holds.delete(k); } } }
  // WHAT ONE PAGE MAY SAY ALONE. A name no giver knows as a place, or a doing said only of a "he", stands when a second host says it too
  const alone = (x) => x.hosts.size > 1 || (x.kind === "place" && x.ev.some((e) => e.named)), live = [...at.values()].filter((x) => x.kind !== "no" && alone(x)); if (!live.length) { const un = [...at.values()].filter((x) => x.kind === null && !placeAsked(x.text)); return { ...none(un.length ? "place_check_unavailable" : "not_borne_out", (un.length ? un : [...at.values()]).map((x) => x.text).join(" / ")), trail }; }
  const heldBy = (k, out = new Set()) => { for (const h of holds.get(k) ?? []) if (!out.has(h)) { out.add(h); heldBy(h, out); } return out; };
  const rank = [...live].sort((a, b) => b.hosts.size - a.hosts.size), top = rank[0], related = (x) => x === top || heldBy(x.key).has(top.key) || heldBy(top.key).has(x.key);
  const rival = rank.filter((x) => !related(x)); if (rival[0]?.hosts.size === top.hosts.size) return { ...none("several", `${top.text} / ${rival[0].text}`), rivals: rank.map((x) => ({ answer: x.text, hosts: x.hosts.size })), trail };
  // go down to the finest place the pages put inside it, and always say what holds it
  let fine = top; for (;;) { const next = live.filter((x) => x !== fine && (holds.get(x.key)?.has(fine.key)) && !heldBy(fine.key).has(x.key)).sort((a, b) => b.hosts.size - a.hosts.size); if (!next.length || (next[1] && next[1].hosts.size === next[0].hosts.size)) break; fine = next[0]; }
  const near = [...fine.near.entries()].sort((a, b) => b[1] - a[1])[0], within = live.filter((x) => heldBy(fine.key).has(x.key)).sort((a, b) => b.hosts.size - a.hosts.size);
  return { answer: fine.text, within: [...new Set([...(fine !== top ? [top.text] : []), ...within.slice(0, 1).map((x) => x.text)])], beside: near && near[1] * 2 > fine.ev.length ? near[0] : null, support: top.hosts.size, evidence: fine.ev, rivals: rival.map((x) => ({ answer: x.text, hosts: x.hosts.size })), links, gap: null, trail };
}
