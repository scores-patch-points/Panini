// endings.mjs — PREREG-ENDINGS.md + AMENDMENT 1. usage: SPLIT=dev|test ZENODOTUS=<tree> KHORA_PRIORS_DIR=<priors> UD_TREEBANKS=<dir> PEDALION=<pedalion-train.conllu> node hypercube/endings.mjs
import { readFileSync, writeFileSync } from "node:fs"; import { join } from "node:path"; import { pathToFileURL } from "node:url";
const B = new URL("..", import.meta.url).pathname, Z = process.env.ZENODOTUS, TB = join(process.env.UD_TREEBANKS, "UD_Ancient_Greek-PROIEL"), SPLIT = process.env.SPLIT ?? "dev", NB = 1000;
const { loadGrammar } = await import(pathToFileURL(join(Z, "native/adapters/text/grammar-ud.js")).href);
const END = JSON.parse(readFileSync(join(process.env.KHORA_PRIORS_DIR, "case-marking-grc-classical.json"), "utf8"));
const norm = (w) => String(w ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ς/g, "σ"); // regex-ok: strips combining marks
const ending = (t, w) => { const n = norm(w); for (const k of [3, 2, 1]) { const e = t[n.slice(-k)]; if (e?.ranked?.length) return e.ranked[0].key; } return null; };
function read(f) { const S = []; let cur = { toks: [], text: null, src: null }; for (const l of readFileSync(f, "utf8").split("\n")) { if (l.startsWith("# text = ")) cur.text = l.slice(9); else if (l.startsWith("# source = ")) cur.src = l.slice(11).split(",")[0]; else if (!l) { if (cur.toks.length) S.push(cur); cur = { toks: [], text: null, src: null }; } else if (l[0] !== "#") { const c = l.split("\t"); if (/^\d+$/.test(c[0])) cur.toks.push({ id: +c[0], form: c[1], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }); } } return S; }
const train = read(join(TB, "grc_proiel-ud-train.conllu")), test = read(join(TB, `grc_proiel-ud-${SPLIT}.conllu`));
const tags = new Map(); for (const s of train) for (const t of s.toks) { const k = norm(t.form), m = tags.get(k) ?? tags.set(k, {}).get(k); m[t.upos] = (m[t.upos] ?? 0) + 1; }
const topTag = (w) => { const m = tags.get(norm(w)); return m ? Object.entries(m).sort((a, b) => b[1] - a[1])[0][0] : null; };
const goldClass = (s, t) => { const base = t.deprel.split(":")[0]; if (!/^(NOUN|PROPN|PRON)$/.test(t.upos) || !["nsubj", "obj", "iobj", "obl"].includes(base)) return null; const h = s.toks[t.head - 1]; if (!h || h.upos !== "VERB") return null; return t.deprel === "nsubj:pass" ? "nsubj:pass" : base; };
const major = (() => { const c = {}; for (const s of train) for (const t of s.toks) { const g = goldClass(s, t); if (g) c[g] = (c[g] ?? 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; })();
const endingReader = (s, t) => { for (let i = t.id - 2; i >= 0; i--) { const tg = topTag(s.toks[i].form); if (["DET", "PART", "CCONJ", "ADV"].includes(tg)) continue; if (tg === "ADP") return "obl"; break; }
  const k = ending(END.nominalEndings, t.form); if (!k) return null; const cs = k.split("|")[0];
  if (cs === "Nom") { const v = ending(END.verbVoiceByEnding, s.toks[t.head - 1].form); return v && /^Pass/.test(v) ? "nsubj:pass" : "nsubj"; }
  return cs === "Acc" ? "obj" : cs === "Dat" ? "iobj" : cs === "Gen" ? "obl" : null; };
const key = (s) => s.toks.map((t) => norm(t.form)).join(" "), seen = (f) => { const set = new Set(read(f).map(key)); return test.filter((s) => set.has(key(s))).length; };
const overlap = { proielTrain: seen(join(TB, "grc_proiel-ud-train.conllu")), pedalionTrain: process.env.PEDALION ? seen(process.env.PEDALION) : "not checked", perseusTrain: "not checkable here" };
const g = await loadGrammar("grc"); if (!g) throw new Error("no held Greek parser");
const items = []; let unaligned = 0;
for (let si = 0; si < test.length; si++) { const s = test[si]; const want = s.toks.filter((t) => goldClass(s, t)); if (!want.length) continue; const text = s.text ?? s.toks.map((t) => t.form).join(" "); let p = 0; for (const t of s.toks) { const i = text.indexOf(t.form, p); t.start = i; if (i >= 0) p = i + t.form.length; }
  const rows = await g.rowsOf(text), by = new Map(rows.map((r) => [r.start, r]));
  for (const t of want) { const gold = goldClass(s, t), r = by.get(t.start); if (!r) unaligned++; const L = r ? (r.deprel === "nsubj:pass" ? "nsubj:pass" : r.deprel.split(":")[0]) : null, E = endingReader(s, t);
    let headOk = false; if (r) { const hr = rows.find((x) => x.id === r.head), gh = s.toks[t.head - 1]; headOk = !!hr && hr.start === gh.start; }
    items.push({ si, src: s.src, gold, L: +(L === gold), E: +(E === gold), M: +(major === gold), LH: +(L === gold && headOk), agree: +(L === E), noAns: +(E === null), pred: { L, E } }); }
  if (items.length % 500 < want.length) console.error(si, items.length); }
let seed = 20261218; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const bySent = new Map(); for (const it of items) (bySent.get(it.si) ?? bySent.set(it.si, []).get(it.si)).push(it); const groups = [...bySent.values()];
const mean = (a, f) => a.reduce((x, y) => x + f(y), 0) / a.length;
const diff = (a, f, h, filt = () => true) => { const v = a.filter(filt); return mean(v, f) - mean(v, h); };
const ci = (stat) => { const v = []; for (let b = 0; b < NB; b++) { const a = []; for (let i = 0; i < groups.length; i++) a.push(...groups[Math.floor(rnd() * groups.length)]); v.push(stat(a)); } v.sort((x, y) => x - y); return [+v[Math.floor(0.025 * (NB - 1))].toFixed(4), +v[Math.ceil(0.975 * (NB - 1))].toFixed(4)]; };
const H = (stat) => { const value = +stat(items).toFixed(4), c = ci(stat); return { value, ci: c, supported: c[0] > 0 }; };
const acc = (a) => ({ n: a.length, L: +mean(a, (x) => x.L).toFixed(4), E: +mean(a, (x) => x.E).toFixed(4), M: +mean(a, (x) => x.M).toFixed(4), LwithHead: +mean(a, (x) => x.LH).toFixed(4) });
const classes = [...new Set(items.map((x) => x.gold))], srcs = [...new Set(items.map((x) => x.src))], ag = items.filter((x) => x.agree), dis = items.filter((x) => !x.agree);
const res = { prereg: "hypercube/PREREG-ENDINGS.md + AMENDMENT 1", split: SPLIT, parser: g.parser?.treebank ?? null, overlap, majorityClass: major, unaligned, sentences: groups.length, overall: acc(items), perClass: Object.fromEntries(classes.map((c) => [c, acc(items.filter((x) => x.gold === c))])), perText: Object.fromEntries(srcs.map((s) => [s, acc(items.filter((x) => x.src === s))])),
  H1_L_minus_E: H((a) => diff(a, (x) => x.L, (x) => x.E)), H2_E_minus_M: H((a) => diff(a, (x) => x.E, (x) => x.M)), H3_onParserErrors_E_minus_M: H((a) => diff(a, (x) => x.E, (x) => x.M, (x) => !x.L)),
  exploratory: { agreeShare: +(ag.length / items.length).toFixed(4), whenAgree: ag.length ? acc(ag) : null, whenDisagree: dis.length ? acc(dis) : null, endingNoAnswer: +mean(items, (x) => x.noAns).toFixed(4) } };
writeFileSync(join(B, "hypercube", SPLIT === "test" ? "RESULT-ENDINGS.json" : `endings-${SPLIT}-check.json`), JSON.stringify(res, null, 1));
console.log(JSON.stringify(SPLIT === "test" ? res : { split: SPLIT, ran: true, n: items.length, unaligned, parser: res.parser, overlap }, null, 1));
