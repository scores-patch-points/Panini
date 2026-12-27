// voices.js: WHO IS MEANT, told by the BEINGS a text holds and by WHO IS SPEAKING. The deciding half of talk.js: it sees marks of the parse, never a word or a language.
//
// Three readings, stacked and never replaced:
//  1. word-links.js: every pointing word's candidates with their belief.
//  2. ONE RECORD PER BEING, kept from first word to last (its names, nouns, roles, the gender, number and person it was pointed at with, when last met). A pointing word's share in a being is the belief it gives that
//     being's namings, plus the belief it gives earlier pointing words times THEIR shares: no single early guess names a whole chain.
//  3. A VOICE HAS A HOLDER. Each stretch of talk is offered everyone told of around it and the last two holders; "I" in it is the holder, "you" the one called to, else the other voice.
// Weights are handed in (`lessons`); without them this is a typed gap. OFF unless a reader is handed `wordVoices`.
//
// A GUESS WITH ITS BELIEF. Measured once on texts not used before (CorefUD 1.3 dev, 96 texts, I/you with a named being, by name): 68 of 239 right against 45 without the voices and 46 with voices learned from muddled answers.
// After that score, single quotation marks were repaired and one talk reader used for everything; on the same texts, no longer fresh, every singular I/you with a named being: 278 -> 285 of 1983.
// TYPED GAPS: the teller of a book in the first person has no record until a name is tied to them; "you" when nobody was called to and there was no other voice; the share of a voice (a half) and the line an answer must pass (a quarter) are typed in.
import { entryOf } from "../../kernel/entry-of.js";
import { linkWords } from "./word-links.js"; import { talkOf, voicesIn } from "./talk.js";
const base = (d) => String(d ?? "").split(":")[0], lemma = (r) => String(r.lemma ?? r.form).toLowerCase(), noun = (r) => r.upos === "NOUN" || r.upos === "PROPN", INNER = ["flat", "compound", "fixed", "expl", "goeswith"], REACH = 30, LATE = 400, VOICE = 0.5, LEAST = 0.25;
const step = (n, c) => { let i = 0; while (i < c.length && n >= c[i]) i++; return i === 0 ? "<" + c[0] : c[i - 1] + (i === c.length ? "+" : ""); };
const fe = (r, x) => String(r.feats ?? "").split("|").find((y) => y.startsWith(x + "="))?.slice(x.length + 1) ?? null, who = (r, x) => fe(r, x + "[psor]") ?? (r.upos === "DET" && x !== "Person" ? null : fe(r, x));
const points = (r) => r.upos === "PRON" || (r.upos === "DET" && (fe(r, "Poss") === "Yes" || !!fe(r, "Person"))), key = (s, k) => s + "." + k, SING = (r) => fe(r, "Number") !== "Plur";
function roleOf(R, k) {
  const r = R[k], h = R.find((x) => x.id === r.head), d = String(r.deprel), B = base(d), sub = d.split(":")[1];
  return [B === "nsubj" ? (sub === "pass" ? "done-to" : h?.upos === "VERB" ? "doer" : "described") : B === "obj" || B === "iobj" ? "done-to" : sub === "poss" || (r.upos === "DET" && points(r)) ? "owner" : B === "conj" ? "joined" : "beside", h?.id];
}
/** rules [[weight, [mark, ...]], ...] -> (marks) => the sum of the weights of every rule all of whose marks are there */
export function weigher(rules) {
  const by = new Map(); rules.forEach(([, c], i) => c.forEach((a) => by.set(a, [...(by.get(a) ?? []), i])));
  return (m) => { const n = new Map(); let z = 0; for (const a of new Set(m)) for (const i of by.get(a) ?? []) { const x = (n.get(i) ?? 0) + 1; n.set(i, x); if (x === rules[i][1].length) z += rules[i][0]; } return z; };
}

/** one record per being, first word to last -> { at: Map("s.k" -> being), beings }. A pointing word is told of the being word-links ties it to; a naming, of the being the lessons lean to, or of a new one. */
function recordsOf(S, L, T, { beings: rules, lean = {} }) {
  const W = weigher(rules), all = [], at = new Map(); let n = 0, lastDoer = null;
  S.forEach((R, s) => R.forEach((r, k) => {
    const p = points(r); if (!p && (!noun(r) || INNER.includes(base(r.deprel)))) return; n++;
    const kids = R.filter((q) => q.head === r.id), low = lemma(r), words = p ? [] : [r, ...kids.filter((q) => INNER.includes(base(q.deprel)))].map((q) => q.form.toLowerCase()), [ro, hd] = roleOf(R, k), g = who(r, "Gender"), nu = who(r, "Number"), pe = who(r, "Person"), voice = T[s][k];
    let x = null; if (p) { const to = L.get(key(s, k))?.to; x = to ? at.get(key(to.s, to.k)) ?? null : null; }
    else {
      const det = kids.find((q) => q.upos === "DET"), sort = "sort=" + (r.upos === "PROPN" ? "name" : "noun " + (kids.some((q) => q.deprel.split(":")[1] === "poss") ? "owned" : det ? fe(det, "Definite") ?? fe(det, "PronType") ?? "det" : "bare")), own = [sort, "a naming", "role=" + ro, voice ? "in talk" : "in telling"];
      const near = all.filter((b) => b.last > n - LATE).sort((a, b) => b.last - a.last), agree = (a, B) => (a == null || !B.size ? "?" : B.has(a) ? "agrees" : "clashes"), C = [];
      near.forEach((b, i) => {
        const same = b.nouns.has(low), shared = words.some((w) => b.words.has(w)); if (i >= REACH && !same && !shared) return;
        C.push({ b, z: W([...own, "recent=" + step(i, [1, 2, 3, 5, 10]), "back=" + step(s - b.s, [1, 2, 3, 6, 20]), "told=" + step(b.n, [2, 4, 9, 25]), b.named ? "has a name" : "no name", "doer-share=" + (b.n < 3 ? "?" : step(Math.round((10 * (b.r.doer ?? 0)) / b.n), [1, 3, 5])), "same-role=" + step(b.r[ro] ?? 0, [1, 3]), "last-role=" + b.lastRole, "last=" + b.lastIs, b === lastDoer ? "latest doer" : "not latest doer",
          voice ? (b.voice === voice ? "same talk" : b.voice ? "from other talk" : "talk, from telling") : b.voice ? "telling, from talk" : "both telling", "gender " + agree(g, b.g), "number " + agree(nu, b.nu), "pointed at as " + (pe == null ? "?" : b.pe.has(pe) ? "this person" : b.pe.size ? "another person" : "none"), "lean=" + (b.lean ?? "?"), b.s === s && b.hd === hd && b.lastRole !== ro ? "other part of one doing" : "not one doing",
          same ? "same noun" : "other noun", shared ? "shares a word" : "shares no word", b.named && r.upos === "PROPN" ? "both named" : "not both named", "own lean=" + (r.upos === "PROPN" ? "name" : entryOf(lean, low) ?? "?"), words.length > 1 && words.every((w) => b.words.has(w)) ? "all its words" : "not all its words"]) });
      });
      const zn = W(["nothing", ...own.map((a) => a + " & nothing"), "nothing, of " + (C.length ? "some" : "none"), near.some((b) => b.nouns.has(low)) ? "nothing, though that noun was met" : "nothing, and that noun is new"]);
      if (C.length) { const top = Math.max(...C.map((c) => c.z)), sum = C.reduce((a, c) => a + Math.exp(c.z - top), 0); if (sum > Math.exp(zn - top)) x = C.find((c) => c.z === top).b; }
    }
    if (!x) all.push((x = { id: all.length, name: null, named: false, n: 0, r: {}, words: new Set(), nouns: new Set(), g: new Set(), nu: new Set(), pe: new Set() }));
    x.n++; x.r[ro] = (x.r[ro] ?? 0) + 1; Object.assign(x, { lastRole: ro, lastIs: p ? "pointed at" : r.upos === "PROPN" ? "named" : "a noun", last: n, s, hd, voice }); for (const w of words) x.words.add(w);
    if (p) { if (g) x.g.add(g); if (nu) x.nu.add(nu); if (pe) x.pe.add(pe); }
    else { x.name ??= low; x.nouns.add(low); if (r.upos === "PROPN" && !x.named) { x.named = true; x.name = words.join(" "); } const t = r.upos === "PROPN" ? "name" : entryOf(lean, low); if (t != null && x.lean !== "name") x.lean = t; if (fe(r, "Number")) x.nu.add(fe(r, "Number")); }
    at.set(key(s, k), x); if (ro === "doer") lastDoer = x;
  }));
  return { at, beings: all };
}

/** each pointing word's share in every being: Map("s.k" -> Map(being -> share)). No single guess names a chain. */
function sharesOf(S, L, at) {
  const Q = new Map(); for (const [id, l] of L) {
    const q = new Map(), add = (x, v) => q.set(x, (q.get(x) ?? 0) + v);
    for (const { to, belief } of l.possible) { const t = key(to.s, to.k); if (noun(S[to.s][to.k])) { const x = at.get(t); if (x) add(x, belief); } else for (const [x, v] of Q.get(t) ?? []) add(x, v * belief); }
    Q.set(id, q);
  } return Q;
}
const topOf = (q) => [...q].sort((a, b) => b[1] - a[1])[0] ?? null;

/** who may hold a voice, each with the marks of standing there: everyone told of around it, then the last two holders */
function offered(v, T, S, see, held) {
  const [s0] = v.from, [s1] = v.to, C = [], called = new Set(), third = new Set(), heads = new Set(), near = [];
  for (let s = s0; s <= s1; s++) S[s].forEach((r, k) => {
    if (T[s][k] !== v.id) { if (S[s].some((q, j) => T[s][j] === v.id && q.head === r.id)) heads.add(s + ":" + r.id); return; }
    const up = S[s].findIndex((q) => q.id === r.head); if (up >= 0 && T[s][up] !== v.id) heads.add(s + ":" + r.head);
    const m = see(s, k); if (m?.x) { if (m.called) called.add(m.x); else if (m.ptr && m.person !== "1" && m.person !== "2") third.add(m.x); }
  });
  for (let s = Math.max(0, s0 - 2); s <= Math.min(S.length - 1, s1 + 1); s++) S[s].forEach((r, k) => { if (T[s][k]) return; const m = see(s, k); if (!m || m.person === "2") return; const pre = s < s0 || (s === s0 && k < v.from[1]), post = s > s1 || (s === s1 && k > v.to[1]); near.push({ m, s, side: pre ? "before" : post ? "after" : "between", d: pre ? s0 - s : post ? s - s1 : 0 }); });
  const tail = (x, m) => [called.has(x) ? "called to in it" : "not called to", third.has(x) ? "spoken of in it" : "not spoken of", "lean=" + (m.lean ?? "?"), "told=" + step(m.told ?? 0, [2, 5, 15]), x && held.at(-1)?.x === x ? "was last speaker" : "was not last speaker", x && held.at(-2)?.x === x ? "spoke before last" : "did not speak before last"];
  for (const side of ["before", "after", "between"]) { const P = near.filter((p) => p.side === side); if (side === "before") P.reverse(); P.forEach(({ m, s, d }, n) => C.push({ x: m.x, m: [side, side + " nth=" + step(n, [1, 2, 3, 5]), "sentences off=" + step(d, [1, 2]), "role=" + m.ro, heads.has(s + ":" + m.hd) ? "of the doing the talk hangs on" : "of another doing", m.ptr ? "pointed at" : "named or a noun", ...tail(m.x, m)] })); }
  held.slice(-2).reverse().forEach((h, i) => { if (h.x) C.push({ x: h.x, m: [i ? "held the voice before last" : "held the last voice", "voice " + step(s0 - h.end, [1, 2, 4]) + " sentences ago", ...tail(h.x, h)] }); });
  return { C, called, none: ["nothing", heads.size ? "nothing, though the talk hangs on a doing" : "nothing, and it hangs on none", "nothing, " + (held.length ? "after voices" : "first voice")] };
}
/** voice id -> { x: likeliest holder | null, all: Map(being -> belief), you: the being spoken to | null } */
function holdersOf(S, T, Q, at, rules) {
  const W = weigher(rules), held = [], out = new Map();
  const firmest = (q) => { const b = q && topOf(q); return b && [...q.values()].reduce((a, v) => a + v, 0) > 0.5 ? b[0] : null; };
  const see = (s, k) => { const r = S[s][k], p = points(r); if (!p && (!noun(r) || INNER.includes(base(r.deprel)))) return null; const [ro, hd] = roleOf(S[s], k), x = p ? firmest(Q.get(key(s, k))) : at.get(key(s, k)) ?? null; return { x, ro, hd, ptr: p, person: who(r, "Person"), called: base(r.deprel) === "vocative", lean: x?.lean, told: x?.n }; };
  for (const v of voicesIn(T)) {
    const { C, called, none } = offered(v, T, S, see, held), z = C.map((c) => W(c.m)), zn = W(none), top = Math.max(zn, ...z), sum = new Map(); let all = Math.exp(zn - top);
    C.forEach((c, i) => { const p = Math.exp(z[i] - top); all += p; if (c.x) sum.set(c.x, (sum.get(c.x) ?? 0) + p); }); for (const [x, p] of sum) sum.set(x, p / all);
    const x = topOf(sum)?.[0] ?? null, other = [...held].reverse().find((h) => h.x && h.x !== x && v.from[0] - h.end <= 6)?.x ?? null;
    held.push({ x, end: v.to[0], lean: x?.lean, told: x?.n }); out.set(v.id, { x, all: sum, you: [...called][0] ?? other });
  } return out;
}

/** voicesRead(sentences, { paragraphs, lessons: { beings, voices, lean, clauses: { lesson, verbs } }, links }) ->
 *  { beings: [{ id, name, named, told }], namings: [{ s, k, being }], words: [{ s, k, voice, possible: [{ being, belief }], to: being id | null, belief }], voices: [{ id, from, to, holder, possible, spokenTo }] }
 *  LOW IS POSSIBILITY: `possible` keeps every being with its share, for a higher layer to weigh; `to` is only what this layer would say now, and only of a being with a noun or a name. */
export function voicesRead(S, { paragraphs = null, lessons, links } = {}) {
  const L = new Map((links ?? linkWords(S, { paragraphs, firm: [] })).map((l) => [key(l.s, l.k), l])), T = talkOf(S, { paragraphs, clauses: lessons.clauses ?? null }), { at, beings } = recordsOf(S, L, T, lessons), Q = sharesOf(S, L, at), H = holdersOf(S, T, Q, at, lessons.voices), told = (q) => [...q].map(([x, v]) => ({ being: x.id, belief: +v.toFixed(4) })).filter((x) => x.belief > 0).sort((a, b) => b.belief - a.belief);
  const words = [...L.values()].map(({ s, k }) => {
    const r = S[s][k], v = T[s][k], q = new Map(Q.get(key(s, k))), pe = SING(r) ? who(r, "Person") : null, h = v && (pe === "1" || pe === "2") ? H.get(v) : null, add = (x, p) => q.set(x, (q.get(x) ?? 0) + p);
    if (h && pe === "1") for (const [x, p] of h.all) add(x, VOICE * p); else if (h?.you) add(h.you, VOICE * VOICE);
    const best = topOf(new Map([...q].filter(([x]) => x.nouns.size))), line = h ? LEAST : 0.5, sum = h ? best?.[1] ?? 0 : [...q.values()].reduce((a, p) => a + p, 0); return { s, k, voice: v, possible: told(q), to: best && sum > line ? best[0].id : null, belief: +(best?.[1] ?? 0).toFixed(4) };
  });
  return { beings: beings.map((b) => ({ id: b.id, name: b.name, named: b.named, told: b.n })), namings: [...at].map(([p, b]) => ({ s: +p.split(".")[0], k: +p.split(".")[1], being: b.id })).filter(({ s, k }) => noun(S[s][k])), words, voices: voicesIn(T).map((v) => { const h = H.get(v.id); return { ...v, holder: h.x?.id ?? null, possible: told(h.all), spokenTo: h.you?.id ?? null }; }) };
}

/** voicesOf(entry, text, lessons) -> the same, each word and voice placed by its characters in the text; a missing lesson is a typed gap */
export async function voicesOf(entry, text, lessons) {
  if (!lessons?.beings || !lessons?.voices) return { gap: "word_voices_no_lessons", detail: "hand in { beings, voices } as rules, and lean and clauses if there are any" };
  const { sentencesOf } = await import("./word-links.js"), { S, where, paragraphs } = sentencesOf(entry, text), V = voicesRead(S, { paragraphs, lessons }), place = ([s, k]) => where[s][k];
  return { beings: V.beings, namings: V.namings.map(({ s, k, being }) => ({ word: S[s][k].form, at: where[s][k], being, guess: true })).filter((x) => x.at), words: V.words.map(({ s, k, ...w }) => ({ word: S[s][k].form, at: where[s][k], ...w, guess: true })).filter((w) => w.at), voices: V.voices.map((v) => ({ ...v, from: place(v.from)?.[0] ?? null, to: place(v.to)?.[1] ?? null, guess: true })) };
}
