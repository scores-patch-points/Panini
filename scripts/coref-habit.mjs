// coref-habit.mjs — A READING HABIT, learned from other text: how much each clue bears on "this pronoun is that earlier mention", and on "it is someone
// new". It holds no belief and links nothing: it gives log weights, which Penelope weighs. khora admits the training mentions from the gold trees.
// Clues: place, agreement, kāraka (the two roles, by the kāraka reader; with `speech`, who is doer and recipient of the framing verbs around), tree (how the two sit in the dependency trees), words (predicates with roles), kinds (nouns seen in a
// verb's role, counted over the training trees), and, with `beings`, what the candidate's whole being has shown, each member tested against the anaphor.
// What is learned can be handed out (score.saved()) and taken back (load), so a later reading need not relearn it. TYPED NUMBERS, named: reach = the sentence distance covering 95% of training antecedents; AdaGrad step 0.1,
// 4 passes, L2 1e-4, a fixed shuffle seed.
import fs from "node:fs"; import path from "node:path";
import { goldDocs, goldOfMentions } from "./gold-layer.mjs";
import { classClues } from "./candidate-class.mjs";

const featsOf = (f) => Object.fromEntries(String(f ?? "").split("|").filter((x) => x.includes("=")).map((x) => x.split("=")));
const bucket = (d) => (d <= 0 ? "0" : d === 1 ? "1" : d <= 3 ? "2-3" : "4+");
const overlap = (x, y) => String(x).split(",").some((v) => String(y).split(",").includes(v));
const add = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);

/** habit({ mentionsOf, differenceOf, beingsOf }) → { trainLayers, describe, learn, reachOf } — the organs of khora and Penelope are handed in */
export function habit({ mentionsOf, differenceOf, beingsOf, karakaRows, floorsOf, partyOf, accessOf, stem, nounClass = null }) {
  // the kāraka reading of each sentence (the existing reader's labels), once
  const labelled = new WeakMap(), kRows = (s) => labelled.get(s.rows) ?? labelled.set(s.rows, karakaRows(s.rows, { stem })).get(s.rows);
  /** roles: "karaka" names each mention's role by its kāraka label, "ud" by the parser's relation. frames: a predication that takes a clause of
   *  its own (ccomp, parataxis), with its kartṛ and sampradāna, read off the kāraka rows: where one speaks, thinks or tells. */
  function describe(L, { roles = "karaka", floors = null } = {}) {
    const read = new Map(L.sentences.map((s) => [s.order, kRows(s)]));
    const ms = mentionsOf(L), rows = new Map([...read].map(([o, r]) => [o, new Map(r.map((x) => [x.id, x]))])), raw = new Map(L.mentions.map((m) => [m.entry, m]));
    const out = ms.map((m) => {
      const t = rows.get(m.order), r = t.get(m.row) ?? {}, F = featsOf(r.feats), up = []; let c = r;
      for (let k = 0; c && k < 40; k++) { up.push(c); c = t.get(c.head); }
      const clauses = up.map((x) => String(x.deprel).split(":")[0]).filter((d) => ["root", "ccomp", "xcomp", "advcl", "acl", "csubj", "parataxis", "conj"].includes(d));
      const pred = m.written ? t.get(r.head) : r, named = m.written && (m.upos === "NOUN" || m.upos === "PROPN");
      const passive = !m.written && /(^|\|)Voice=Pass/.test(String(r.feats)), karaka = m.written ? r.panini ?? "-" : passive ? "karman" : "kartṛ"; // regex-ok: a UD feature
      return { ...m, up, clauses, named, det: m.written && [...t.values()].some((x) => x.head === r.id && String(x.deprel).startsWith("det")), form: String(r.form ?? ""), role: roles === "karaka" ? karaka : m.relation, karaka, person: (m.written ? F.Person : raw.get(m.entry).person) ?? "3", cls: !m.written ? "unwritten" : named ? "noun" : m.upos,
        type: !m.written ? "unwritten" : F.Reflex === "Yes" ? "reflexive" : F.PronType ?? m.upos, cas: F.Case ?? "-",
        pform: pred?.lemma ?? "-", vform: featsOf(pred?.feats).VerbForm ?? "-", anaphor: !m.written || m.upos === "PRON" || m.upos === "DET", word: String(r.lemma ?? "") };
    });
    const frames = frame(out, read);
    // floors: which predications open one (a test), or a habit that finds the frames itself (`held`)
    if (floors) { const held = floors.held ? floors.held(L, out) : floorsOf({ mentions: out, frames, opens: floors }); for (const m of out) m.floor = held.of.get(m.entry) ?? null; out.floors = held.floors; }
    return out;
  }
  /** which predications open a floor, learned: a verb under which, with a third-person kartṛ, a first person is more often that kartṛ, or a second
   *  person its sampradāna, than not: the point of view has changed. TYPED: seen at least twice; the line is "more often than not". */
  function opensOf(train) {
    const seen = new Map();
    for (const { L, ent } of train) for (const m of describe(L)) {
      const f = m.gov; if (!f || (m.person !== "1" && m.person !== "2") || !ent.has(m.entry) || !f.kartr || f.kartr.person !== "3") continue;
      const who = m.person === "1" ? f.kartr : f.to; if (!who || !ent.has(who.entry)) continue;
      const t = seen.get(f.verb) ?? seen.set(f.verb, [0, 0]).get(f.verb); t[1]++; if (ent.get(who.entry) === ent.get(m.entry)) t[0]++;
    }
    const verbs = new Set([...seen].filter(([, [r, n]]) => n >= 2 && 2 * r > n).map(([v]) => v));
    const opens = (f) => verbs.has(f.verb); opens.verbs = verbs; return opens;
  }
  function frame(ms, read) {
    const written = new Map(), carried = new Map(); for (const m of ms) (m.written ? written : carried).set(`${m.order}.${m.row}`, m);
    const frames = [], byVerb = new Map();
    for (const [order, rows] of [...read].sort((x, y) => x[0] - y[0])) for (const v of rows) {
      if (!rows.some((r) => r.head === v.id && /^(ccomp|parataxis)/.test(r.deprel))) continue; // regex-ok: UD relation names
      const kid = (k) => rows.filter((r) => r.head === v.id && r.karaka === k).map((r) => written.get(`${order}.${r.id}`)).find(Boolean) ?? null;
      const f = { n: frames.length, order, row: v.id, verb: v.lemma ?? v.form, kartr: kid("kartṛ") ?? carried.get(`${order}.${v.id}`) ?? null, to: kid("sampradāna") };
      frames.push(f); byVerb.set(`${order}.${v.id}`, f);
    }
    let last = -1;
    for (const m of ms) {
      // the frame that governs the mention: the nearest predication above it reached through a clause of its own
      let gov = null; for (let i = 1; i < m.up.length && !gov; i++) if (/^(ccomp|parataxis)/.test(m.up[i - 1].deprel)) gov = byVerb.get(`${m.order}.${m.up[i].id}`) ?? null; // regex-ok: UD relation names
      const own = byVerb.get(`${m.order}.${m.written ? m.up[0]?.head : m.row}`) ?? null;
      while (last + 1 < frames.length && (frames[last + 1].order < m.order || (frames[last + 1].order === m.order && frames[last + 1].row < m.row))) last++;
      let p = last; while (p >= 0 && (frames[p] === gov || frames[p] === own)) p--;
      m.gov = gov; m.own = own; m.prev = p >= 0 ? frames[p] : null;
    }
    // the frame that holds a framing verb itself
    for (const f of frames) { const rows = new Map(read.get(f.order).map((r) => [r.id, r])); let x = rows.get(f.row); f.parent = null; for (let i = 0; x && i < 40 && !f.parent; i++) { const up = rows.get(x.head); if (up && /^(ccomp|parataxis)/.test(x.deprel)) f.parent = byVerb.get(`${f.order}.${up.id}`) ?? null; x = up; } } // regex-ok: UD relation names
    return frames;
  }
  const isIn = (f, role, b) => f?.[role]?.entry === b.entry;
  /** what the speech frames say of this pair: who is doer and recipient of the framing verb around, and before */
  function speechClues(a, b) {
    const out = [], who = a.person === "1" || a.person === "2" ? a.person : "3";
    const far = (f) => (f ? bucket(a.order - f.order) : "-");
    for (const [name, f] of [["gov", a.gov], ["prev", a.prev]]) {
      if (!f) continue;
      for (const role of ["kartr", "to"]) if (isIn(f, role, b)) out.push(`S p${who} b=${role} of ${name}`, `S p${who} b=${role} of ${name} ${far(f)}`, `S p${who} b=${role} of ${name} ${f.verb}`);
    }
    if (who === "3" && a.own) { const mine = isIn(a.own, "kartr", a) ? "kartr" : isIn(a.own, "to", a) ? "to" : null; if (mine && a.prev) for (const role of ["kartr", "to"]) if (isIn(a.prev, role, b)) out.push(`S turn a=${mine} b was ${role}`, `S turn a=${mine} b was ${role} ${a.own.verb} ${far(a.prev)}`); }
    if (b.person === "1" || b.person === "2") out.push(`S p${who}<p${b.person} ${a.gov && a.gov === b.gov ? "same frame" : a.gov?.kartr && a.gov.kartr === b.gov?.kartr ? "same speaker" : "other frame"} ${far(b.gov)}`);
    else if (who !== "3") out.push(`S p${who}<third ${a.gov ? "framed" : "unframed"}`);
    return out;
  }
  function trainLayers(corpus) {
    const file = path.join(corpus, fs.readdirSync(corpus).find((f) => f.endsWith("-train.conllu")));
    return goldDocs(file).map((d, n) => {
      d.sents = d.sents.filter((x) => x.toks.length);
      const sentences = d.sents.map((g, order) => ({ order, rows: g.lines.filter((l) => /^\d+\t/.test(l)).map((l) => { const f = l.split("\t"); return { id: +f[0], form: f[1], lemma: f[2], upos: f[3], feats: f[5], head: +f[6], deprel: f[7] }; }) })); // regex-ok: a CoNLL-U token line
      const mentions = beingsOf(sentences).mentions.map((m, k) => ({ entry: `${n}:${k}`, order: m.order, row: String(m.id), kind: m.kind, person: m.person, number: m.number, gender: m.gender }));
      const L = { sentences, mentions }; return { L, ...goldOfMentions(d, L) };
    });
  }
  /** reach: the sentence distance within which 95% of a training anaphor's nearest antecedents lie */
  function reachOf(train) {
    const dists = [];
    for (const { L, ent } of train) { const last = new Map(); for (const m of describe(L)) { const e = ent.get(m.entry); if (!e) continue; if (m.anaphor && last.has(e)) dists.push(m.order - last.get(e)); last.set(e, m.order); } }
    dists.sort((x, y) => x - y); return dists[Math.floor(0.95 * (dists.length - 1))];
  }
  /** the anaphor and one candidate (nth nearest; subj = how many subjects lie nearer), and the candidate's being */
  const isDoer = (m) => m.role === "kartṛ" || m.role === "nsubj";
  /** a noun and an earlier noun: the words, and whether the grammar itself sets them side by side */
  /** what the held floors say of this pair: is b (or its being) the speaker or the listener where a stands, or outside it; whose floor is b's own */
  function floorClues(a, b, being) {
    const F = a.floor; if (!F) return ["F no floor"];
    const who = a.person === "1" || a.person === "2" ? a.person : "3", age = bucket(a.order - F.order), out = [];
    const seats = { speaker: F.speaker, listener: F.listener, "outer speaker": F.outer?.speaker, "outer listener": F.outer?.listener, "speaker before": F.before?.speaker, "listener before": F.before?.listener };
    for (const [seat, m] of Object.entries(seats)) {
      if (!m) continue;
      if (b.entry === m.entry) out.push(`F p${who} b is the ${seat}`, `F p${who} b is the ${seat} ${age}`, `F p${who} b is the ${seat} d${Math.min(F.depth, 3)} ${F.verb}`);
      else if (being?.some((x) => x.entry === m.entry)) out.push(`F p${who} b's being holds the ${seat}`, `F p${who} b's being holds the ${seat} ${age}`);
    }
    const G = b.floor;
    if (b.person === "1" || b.person === "2") {
      if (!G) out.push(`F p${who}<p${b.person} b unfloored`);
      else if (G.n === F.n) out.push(`F p${who}<p${b.person} same floor`);
      else if (G.speaker && F.listener && G.speaker.entry === F.listener.entry) out.push(`F p${who}<p${b.person} sides changed`);
      else if (G.speaker && F.speaker && (G.speaker.entry === F.speaker.entry || (who !== "3" && G.speaker.word && G.speaker.word === F.speaker.word))) out.push(`F p${who}<p${b.person} same speaker`);
      else out.push(`F p${who}<p${b.person} another floor ${bucket(a.order - b.order)}`);
    }
    return out;
  }
  /** theory of mind, where a stands in a frame: has the candidate's being reached the speaker, the listener, both, or only the reader */
  function mindClues(a, b, being, parties) {
    if (!parties) return ["M narration"];
    const who = a.person === "1" || a.person === "2" ? a.person : "3", how = (p) => { if (!p) return "?"; if (being.some((x) => p.is.has(x.entry))) return "is"; const k = accessOf(p, being); return `${k.said ? "s" : ""}${k.heard ? "h" : ""}${k.took ? "t" : ""}` || "-"; };
    const s = how(parties.speaker), l = how(parties.listener), has = (v) => v !== "-" && v !== "?";
    return [`M p${who} speaker ${s}`, `M p${who} listener ${l}`, `M p${who} shared ${has(s) && has(l) ? "both" : has(s) ? "speaker only" : has(l) ? "listener only" : "neither"} ${b.cls}`, `M p${who} ${a.type} ${a.role} speaker ${s} listener ${l}`];
  }
  function nounClues(a, b, being) {
    const d = a.order - b.order, out = [`N d${bucket(d)}`, `N ${a.upos}<${b.upos}`, `N pair ${a.word}~${b.word}`, `N aw ${a.word}`, `N bw ${b.word}`, a.form === b.form ? "N same form" : "N other form", a.word === b.word ? "N same lemma" : "N other lemma", `N det ${a.det} ${b.det}`, `N k ${a.role}<${b.role} d${bucket(d)}`];
    for (const k of ["number", "gender"]) out.push(`N ${k} ${!a[k] || !b[k] ? "unmarked" : overlap(a[k], b[k]) ? "same" : "differ"}`);
    if (d === 0) { const beside = a.up[0]?.head === b.row ? a.up[0].deprel : b.up[0]?.head === a.row ? b.up[0].deprel : null; if (beside) out.push(`N tied ${beside}`, `N tied ${a.up[0]?.head === b.row ? a.role : b.role}`); }
    if (being) out.push(`N being ${being.length === 1 ? 1 : being.length <= 4 ? "2-4" : "5+"}`, being.some((m) => m.word === a.word) ? "N being has this lemma" : "N being lacks this lemma");
    return out;
  }
  function clues(K, a, b, nth, subj, being, speech) {
    const d = a.order - b.order, out = [];
    out.push(`d${bucket(d)}`, `d${bucket(d)} ${a.cls}<${b.cls}`, `n${Math.min(nth, 6)}`, b.order === a.order && b.row > a.row ? "after" : "before");
    for (const k of ["number", "gender", "person"]) out.push(`${k}:${!a[k] || !b[k] ? "unmarked" : overlap(a[k], b[k]) ? "same" : "differ"} ${a.cls}`);
    if (differenceOf(a, b, null)) out.push("witnessed difference");
    out.push(...classClues(a, b, nounClass));
    out.push(`k ${a.role}<${b.role}`, `k ${a.type} ${a.role}<${b.role} d${bucket(d)}`, `k ${a.cas}<${b.cas} d${bucket(d)}`, isDoer(b) ? `doer#${Math.min(subj, 4)}` : "not doer");
    let p;
    if (d !== 0) p = `${a.clauses.slice(0, 2).join(">")}|${b.clauses.slice(0, 2).join(">")}`;
    else { const seen = new Map(b.up.map((x, i) => [x.id, i])), i = a.up.findIndex((x) => seen.has(x.id)); if (i < 0) p = "apart"; else { const rel = (u, n) => u.slice(0, Math.min(n, 3)).map((x) => String(x.deprel).split(":")[0]).join(">") + (n > 3 ? ">…" : ""); p = `${rel(a.up, i)}^${rel(b.up, seen.get(a.up[i].id))}`; } }
    out.push(`t ${bucket(d)} ${p}`, `t ${bucket(d)} ${a.role}<${b.role} ${p}`, `t ${a.type} ${bucket(d)} ${p}`);
    out.push(`w av ${a.pform} ${a.role}<${b.role} d${bucket(d)}`, `w bv ${b.pform} ${b.role}>${a.role} d${bucket(d)}`, `w aw ${a.word} ${a.role}<${b.role}`, `w vf ${a.vform}<${b.vform} ${a.role}<${b.role}`, a.pform === b.pform ? `same verb ${a.role}<${b.role}` : "other verb");
    if (b.named) out.push(`noun ${together(K, b.lemma, a)}`);
    if (being) {
      const names = being.filter((m) => m.named), size = being.length;
      out.push(`B size ${size === 1 ? 1 : size <= 3 ? "2-3" : size <= 8 ? "4-8" : "9+"} ${a.cls}`, `B ${names.length ? "named" : "never named"} ${a.cls}`);
      for (const k of ["number", "gender", "person"]) { if (!a[k]) continue; let same = 0, differ = 0; for (const m of being) if (m[k]) { if (overlap(a[k], m[k])) same++; else differ++; } out.push(`B ${k} ${differ ? (same ? "mixed" : "all differ") : same ? "all same" : "unmarked"}`); }
      const subjects = being.filter(isDoer).length; out.push(`B doer ${Math.min(subjects, 3)}`);
      if (names.length) out.push(`B name ${together(K, names[names.length - 1].lemma, a)}`);
      out.push(being.some((m) => m.pform === a.pform) ? `B did this verb ${a.role}` : "B never this verb");
    }
    if (speech) { out.push(...speechClues(a, b)); if (a.floor !== undefined) out.push(...floorClues(a, b, being)); if (being) for (const m of being) if (m.entry !== b.entry) for (const role of ["kartr", "to"]) if (isIn(a.gov, role, m)) out.push(`S p${a.person === "1" || a.person === "2" ? a.person : "3"} being holds ${role} of gov`); }
    return out;
  }
  function together(K, lemma, a) {
    const slot = `${a.relation} ${a.pform}`, joint = K.pairOf.get(`${lemma} ${slot}`) ?? 0;
    if (!joint) return K.roleOf.get(slot) && K.headOf.get(lemma) ? "never seen in this role of this verb" : "unread";
    const pmi = Math.log2((joint * K.pairs) / (K.headOf.get(lemma) * K.roleOf.get(slot)));
    return `seen there ${pmi <= 0 ? "no more than chance" : pmi < 2 ? "above chance" : "far above chance"}`;
  }
  function newClues(a, cands, who, speech) {
    const g = a.gender ? (cands.some((c) => c.b.gender && overlap(a.gender, c.b.gender)) ? "a gender mate" : "no gender mate") : "no gender";
    const held = speech && a.floor !== undefined ? [a.floor ? `NEW F p${a.person} seated ${a.floor.speaker ? "s" : "-"}${a.floor.listener ? "l" : "-"} d${Math.min(a.floor.depth, 3)} ${bucket(a.order - a.floor.order)}` : `NEW F p${a.person} no floor`] : [];
    const extra = speech ? [`NEW S p${a.person} ${a.gov ? `framed by ${a.gov.verb}` : "unframed"} ${a.prev ? bucket(a.order - a.prev.order) : "-"}`] : [];
    if (who === "noun") extra.push(`NEW N det ${a.det}`, `NEW N ${a.upos}`, `NEW N ${a.word}`, cands.some((c) => c.b.word === a.word) ? "NEW N lemma seen" : "NEW N lemma unseen");
    return [...held, ...extra, "NEW", `NEW ${a.cls}`, `NEW ${a.type}`, `NEW ${a.type} ${a.role}`, `NEW ${a.cas}`, `NEW ${a.word}`, `NEW verb ${a.pform} ${a.role}`, `NEW ${g}`, `NEW sentence ${Math.min(a.order, 4)}`, `NEW offered ${cands.length < 5 ? "few" : cands.length < 20 ? "some" : "many"}`];
  }
  const rows = (K, a, cands, o, beingOf) => {
    const F = o.minds ? a.floor : null, parties = F ? { speaker: F.speaker ? partyOf(beingOf(F.speaker.entry)) : null, listener: F.listener ? partyOf(beingOf(F.listener.entry)) : null } : null;
    let subj = 0; return cands.map((c, nth) => (o.who === "noun" ? nounClues(a, c.b, o.beings ? c.being : null) : [...clues(K, a, c.b, nth, isDoer(c.b) ? subj++ : subj, o.beings ? c.being : null, o.speech), ...(o.minds ? mindClues(a, c.b, c.being, parties) : [])]));
  };

  /** learn({ train, reach, offersOf, newChoice, beings }) → score(a, cands) → { logs, none } */
  function learn({ train, reach, offersOf, newChoice, beings, who = "third", speech = false, roles = "karaka", floors = null, minds = false, extra = null }) {
    // extra: another reading's say, as clues: { prepare(L, mentions) → context, clues(context, a, candidate) → [string], fresh(context, a, candidates) → [string] }
    const o_ = { beings, who, speech, minds, classed: !!nounClass };
    const K = { roleOf: new Map(), pairOf: new Map(), headOf: new Map(), pairs: 0 };
    for (const { L } of train) for (const s of L.sentences) for (const r of s.rows) if (r.upos === "NOUN" || r.upos === "PROPN") { const v = s.rows.find((x) => x.id === r.head); if (!v) continue; const rel = r.deprel.split(":")[0]; add(K.roleOf, `${rel} ${v.lemma}`); add(K.headOf, r.lemma); add(K.pairOf, `${r.lemma} ${rel} ${v.lemma}`); K.pairs++; }
    const ids = new Map(), id = (s) => { let i = ids.get(s); if (i === undefined) ids.set(s, (i = ids.size)); return i; };
    const set = [];
    for (const { L, ent } of train) {
      const ms = describe(L, { roles, floors }), by = new Map(ms.map((m) => [m.entry, m])), at = new Map(ms.map((m, i) => [m.entry, i])), gold = new Map();
      for (const m of ms) { const e = ent.get(m.entry); if (e) (gold.get(e) ?? gold.set(e, []).get(e)).push(m); }
      const ctx = extra ? extra.prepare(L, ms) : null;
      for (const o of offersOf(L, { reach, who })) {
        const a = by.get(o.from); if (!ent.has(a.entry) || !o.candidates.length) continue;
        const cands = o.candidates.map((c) => { const b = by.get(c.to), e = ent.get(b.entry); return { b, being: e ? gold.get(e).filter((m) => at.get(m.entry) < at.get(a.entry)) : [b], right: e === ent.get(a.entry) }; });
        const any = cands.some((c) => c.right); if (!any && !newChoice) continue;
        const before = (e) => { const x = by.get(e), g = x && ent.get(e); return g ? gold.get(g).filter((m) => at.get(m.entry) < at.get(a.entry)) : x ? [x] : []; };
        const f = rows(K, a, cands, o_, before).map((r, i) => Int32Array.from(extra ? r.concat(extra.clues(ctx, a, cands[i])) : r, id)), right = cands.map((c) => c.right);
        if (newChoice) { const n = newClues(a, cands, who, speech); f.push(Int32Array.from(extra ? n.concat(extra.fresh(ctx, a, cands)) : n, id)); right.push(!any); }
        if (right.every(Boolean)) continue;
        set.push({ f, right });
      }
    }
    const w = new Float64Array(ids.size), g2 = new Float64Array(ids.size), grad = new Float64Array(ids.size);
    let state = 7; const rnd = () => (state = (state * 48271) % 2147483647) / 2147483647;
    for (let pass = 0; pass < 4; pass++) {
      for (let i = set.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [set[i], set[j]] = [set[j], set[i]]; }
      for (const c of set) {
        const s = c.f.map((r) => { let t = 0; for (const k of r) t += w[k]; return t; }), top = Math.max(...s), e = s.map((v) => Math.exp(v - top)), Z = e.reduce((x, y) => x + y, 0), R = e.reduce((x, v, i) => x + (c.right[i] ? v : 0), 0) || 1e-12;
        const touched = [];
        c.f.forEach((r, i) => { const g = (c.right[i] ? e[i] / R : 0) - e[i] / Z; if (g) for (const k of r) { if (!grad[k]) touched.push(k); grad[k] += g; } });
        for (const k of touched) { if (!grad[k]) continue; const g = grad[k] - 1e-4 * w[k]; g2[k] += g * g; w[k] += (0.1 * g) / Math.sqrt(g2[k] + 1e-8); grad[k] = 0; }
      }
    }
    const weights = new Map([...ids].map(([s, i]) => [s, w[i]]).filter(([, v]) => v !== 0));
    return scorer({ who, newChoice, o: o_, K, weights, trained: set.length }, extra);
  }
  /** the score a learned (or loaded) habit gives */
  function scorer({ who, newChoice, o, K, weights, trained }, extra) {
    const sum = (r) => r.reduce((t, s) => { score.meter?.add(s); return t + (weights.get(s) ?? 0); }, 0);
    let here = null;
    const score = (a, cands, beingOf) => ({ logs: rows(K, a, cands, o, beingOf).map((r, i) => sum(extra ? r.concat(extra.clues(here, a, cands[i])) : r)), none: newChoice ? sum(extra ? newClues(a, cands, who, o.speech).concat(extra.fresh(here, a, cands)) : newClues(a, cands, who, o.speech)) : null });
    // the document now being read, for the extra reading
    score.on = (L, ms) => { here = extra ? extra.prepare(L, ms) : null; return score; };
    score.trained = trained; score.held = weights.size;
    score.meter = null; // a Set handed in here receives every clue looked up, so how much of what was learned a reading touches can be counted
    /** why(a, cands, beingOf) → { cands: [[ [clue, weight] ]], none }: the clues behind each possibility, those that carry any weight */
    score.why = (a, cands, beingOf) => { const said = (r) => r.filter((s) => weights.get(s)).map((s) => [s, weights.get(s)]);
      return { cands: rows(K, a, cands, o, beingOf).map((r, i) => said(extra ? r.concat(extra.clues(here, a, cands[i])) : r)), none: newChoice ? said(extra ? newClues(a, cands, who, o.speech).concat(extra.fresh(here, a, cands)) : newClues(a, cands, who, o.speech)) : null }; };
    /** what was learned, as plain data (the extra reading's own clues are in the weights; the extra reading itself is handed in again at load) */
    score.saved = () => ({ who, newChoice, o, trained, K: { roleOf: [...K.roleOf], pairOf: [...K.pairOf], headOf: [...K.headOf], pairs: K.pairs }, weights: [...weights] });
    return score;
  }
  /** load(saved, extra) → the score, from what score.saved() gave */
  const table = (x) => (Array.isArray(x) ? new Map(x) : x); // saved pairs, or a table looked up on demand (habit-index.mjs)
  const load = (s, extra = null) => { if (!!s.o?.classed !== !!nounClass) throw new Error(`this habit was learned ${s.o?.classed ? "with" : "without"} the candidate-class clue and is read ${nounClass ? "with" : "without"} it: hand the same prior in (a habit is not read under a different clue set)`); return loadHabit(s, extra); };
  const loadHabit = (s, extra = null) => scorer({ ...s, K: { roleOf: table(s.K.roleOf), pairOf: table(s.K.pairOf), headOf: table(s.K.headOf), pairs: s.K.pairs }, weights: table(s.weights) }, extra);
  return { describe, trainLayers, reachOf, learn, load, opensOf };
}
