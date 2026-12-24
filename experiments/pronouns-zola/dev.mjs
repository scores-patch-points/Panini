// dev.mjs: the DEV measures of PREREG.md over one CorefUD dev set.   node dev.mjs <set> <arm,arm,...> <out folder>
// arms: now | sorts (section 1) | sorts-sham | more arms as sections are written. One JSON a set and arm; a finished one is not run again.
import fs from "node:fs"; import path from "node:path";
const PH = process.env.PANINI_HOME, P = await import(PH + "/reader/adapters/text/ud-parser.js"), WL = await import(PH + "/reader/adapters/text/word-links.js"), PR = process.env.FOLD_UD_CODECS + "/", TW = process.env.HOME + "/nexus/training-wheels/";
const S3 = { ca: "cat", cs: "ces", de: "deu", en: "eng", es: "spa", fr: "fra", hu: "hun", lt: "lit", ru: "rus", tr: "tur", ko: "kor" }, [set, arms, out] = process.argv.slice(2), stem = S3[set.split("_")[0]], has = (n) => (fs.existsSync(PR + n) ? PR + n : null);
const todo = arms.split(",").filter((a) => !fs.existsSync(path.join(out, `${set}.${a}.json`))); if (!todo.length) process.exit(0);
const o = await P.openModelFile(PR + fs.readdirSync(PR).find((x) => x.startsWith(`ud-parser-${stem}-`))), lx = has(`unimorph-${stem}-pos.json.gz`), mo = has(`morphology-${stem}.json`), M = o.load({ lex: lx ? await P.loadLexiconFile(lx) : null, morphology: mo ? await P.readJsonMaybeGz(mo) : null });
const D = JSON.parse(fs.readFileSync(TW + `texts/${set}.json`)), ptr = (r) => r.upos === "PRON" || (r.upos === "DET" && /Poss=Yes|Person=/.test(r.feats)), low = (w) => w.toLowerCase();
const T = D.map((d) => { const G = d.sentences.map((R) => R.map((r) => ({ id: r[0], form: r[1], lemma: r[2], upos: r[3], feats: r[4], head: r[5], deprel: r[6] }))), H = new Map(); d.gold.forEach((g, s) => { for (const [e, a, h, z] of g) if (a[0] === "w" && z[0] === "w") H.set(s + "." + (a[1] + (parseInt(String(h).split(",")[0]) || 1) - 1), e); });
  const before = new Set(), named = new Set(), ask = []; G.forEach((R, s) => R.forEach((r, k) => { const e = H.get(s + "." + k); if (ptr(r)) ask.push({ s, k, e, old: !!e && before.has(e), named: !!e && named.has(e) && !/PronType=Rel/.test(r.feats) }); if (e) { before.add(e); if (r.upos === "NOUN" || r.upos === "PROPN") named.add(e); } })); return { G, H, ask, F: G.map((R) => R.map((r) => r.form)) }; });
const place = (R, rows) => { const ix = new Map(R.map((r, i) => [i + 1, r.id])); return rows.map((r, i) => ({ ...r, id: R[i].id, head: r.head === 0 ? 0 : ix.get(r.head), feats: r.feats || "_" })); };
let S, W; if (todo.some((a) => a !== "now")) { S = await import(PH + "/reader/adapters/text/word-sorts.js"); W = S.sortTable().languages[stem] ?? null; if (W) { const { lexiconFor } = await import(PH + "/reader/reading.js"), lex = lexiconFor(stem), ws = [...new Set(T.flatMap((t) => t.F.flat().map(low)))]; for (let i = 0; i < ws.length; i += 200) await lex.want(ws.slice(i, i + 200).flatMap(S.casings)); const real = S.sortsFrom(lex); let x = 5; const rnd = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296, deal = [...ws]; for (let i = deal.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [deal[i], deal[j]] = [deal[j], deal[i]]; } const m = new Map(ws.map((w, i) => [w, deal[i]])); W = { T: W, real, sham: (w) => real(m.get(w) ?? w) }; } }
// arm = a chain of steps: sorts (section 1) | sorts-sham | second (sorts, then the second reading of section 2A')
const parse = (t, arm) => { if (arm === "now" || !W) return t.G.map((R, i) => place(R, P.analyse(M, t.F[i]))); const w = S.witnessesOf(M, t.F, { T: W.T, sortsOf: arm.startsWith("sorts-sham") ? W.sham : W.real }); return t.G.map((R, i) => { const g = S.weighedTags(M, t.F[i], w(t.F[i]), W.T.weights); return place(R, arm.startsWith("sorts") ? P.analyse(M, t.F[i], g.tags) : S.parseBoth(M, t.F[i], g, { scale: W.T.weights[0] })); }); };
for (const arm of todo) {
  const rows = []; for (const t of T) {
    const O = parse(t, arm), L = WL.linkWords(O), Q = WL.someonesOf(L, O), at = new Map(L.map((l, i) => [l.s + "." + l.k, i])), r = { links: 0, n: t.ask.length, today: 0, soft: 0, w: 0, over: 0, under: 0, nameover: 0, sorts: 0, words: 0 };
    t.G.forEach((R, s) => R.forEach((g, k) => { const p = O[s][k]; r.words++; if (p.upos === g.upos) r.sorts++; if (p.upos === "PRON" && g.upos !== "PRON") r.over++; if (p.upos !== "PRON" && g.upos === "PRON") r.under++; if (p.upos === "PRON" && g.upos === "PROPN") r.nameover++; }));
    // whom a noun's being is, by the human marks of its namings before this word
    const names = new Map(), marks = O.flatMap((R, s) => R.flatMap((x, k) => (x.upos === "NOUN" || x.upos === "PROPN" ? [{ s, k, b: "=" + String(x.lemma ?? x.form).toLowerCase(), e: t.H.get(s + "." + k) ?? "-" }] : []))); let m = 0;
    const isMostly = (b) => { const c = names.get(b); return c ? [...c].sort((p, q) => q[1] - p[1])[0][0] : null; };
    for (const a of t.ask) {
      while (m < marks.length && (marks[m].s < a.s || (marks[m].s === a.s && marks[m].k < a.k))) { const y = marks[m++], c = names.get(y.b) ?? names.set(y.b, new Map()).get(y.b); c.set(y.e, (c.get(y.e) ?? 0) + 1); }
      const i = at.get(a.s + "." + a.k), l = L[i], to = l?.to ? t.H.get(l.to.s + "." + l.to.k) : null; const okay = a.old ? !!to && to === a.e : !l?.to; if (okay) r.links++; if (process.env.EACH) (r.each ??= []).push([okay ? 1 : 0, !l ? "unseen" : a.old ? (l.to ? "tied" : "silent") : l.to ? "false tie" : "silent", t.G[a.s][a.k].form.toLowerCase(), t.G[a.s][a.k].feats, a.old ? "old" : a.e ? "new" : "unmarked", O[a.s][a.k].upos, a.s]);
      if (!a.named) continue; r.w++; if (l?.being?.[0] === "=" && isMostly(l.being) === a.e) r.today++; const q = Q[i]; if (q?.shares.length && q.nobody <= 0.5 && isMostly(q.shares[0][0]) === a.e) r.soft++;
    } rows.push(r);
  }
  fs.writeFileSync(path.join(out, `${set}.${arm}.json`), JSON.stringify(rows));
} process.exit(0);
