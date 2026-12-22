// adapters/text/shared-subject.js — THE SUBJECT A VERB SHARES AND DOES NOT SAY. "Born in Ogidi, Achebe was …", "Achebe, born in Ogidi, was …", "He moved to Paris and died there": one participant, said once. This is Universal Dependencies' own
// ENHANCED layer (propagated and controlled subjects), which the basic tree leaves out and kernel/eot-rich.js records as not held. Pāṇini states it as samānakartṛka, one agent for two actions.
//   withSharedSubjects(rows) -> rows, with a copy of the shared participant's row under each verb that has none of its own. A copy keeps the ADDRESS of the word it copies (start, end) and says so (`shared: <id>`), so it is the same mention and never a new one.
// Read from relations and features only. TYPED GAP: only the subject; an xcomp's object control ("they made him leave") is not read, and a clause with a finite verb and no subject is left alone.
const feat = (r, k) => { for (const p of String(r.feats ?? "").split("|")) if (p.startsWith(`${k}=`)) return p.slice(k.length + 1); return null; };
const SUBJ = ["nsubj", "nsubj:pass"], NOMINAL = new Set(["NOUN", "PROPN", "PRON"]);
export function withSharedSubjects(rows) {
  const byId = new Map(rows.map((r) => [r.id, r])), subjOf = (h) => rows.find((r) => r.head === h.id && SUBJ.includes(r.deprel)) ?? null, extra = []; let id = Math.max(0, ...rows.map((r) => r.id));
  const find = (v, seen = new Set()) => {                                     // the participant v shares, and whether through a passive
    if (seen.has(v.id)) return null; seen.add(v.id); const up = byId.get(v.head); if (!up) return null;
    if (v.deprel === "conj") { if (up.upos !== "VERB") return null; return subjOf(up) ?? find(up, seen); }
    if (v.deprel === "advcl") return feat(v, "VerbForm") === "Fin" || rows.some((r) => r.head === v.id && r.deprel === "mark") ? null : subjOf(up) ?? find(up, seen);
    if (v.deprel === "acl" || v.deprel === "amod") return NOMINAL.has(up.upos) && feat(v, "VerbForm") !== "Inf" ? up : null;
    return null;
  };
  for (const v of rows) {
    if (v.upos !== "VERB" || subjOf(v)) continue; const s = find(v); if (!s || !NOMINAL.has(s.upos)) continue;
    const own = rows.some((r) => r.head === v.id && r.deprel === "aux:pass"), bare = feat(v, "VerbForm") === "Part" && feat(v, "Tense") !== "Pres";
    const passive = own || (bare && v.deprel !== "conj") || (v.deprel === "conj" && bare && subjOf(byId.get(v.head))?.deprel === "nsubj:pass");   // "was shot and killed": the second participle is passive as the first is
    // the name's own parts come with it, so a copy is the same name
    const parts = rows.filter((r) => r.head === s.id && (r.deprel === "compound" || r.deprel.startsWith("flat")));
    extra.push({ ...s, id: ++id, head: v.id, deprel: passive ? "nsubj:pass" : "nsubj", shared: s.id }); const at = id; for (const p of parts) extra.push({ ...p, id: ++id, head: at, shared: p.id });
  }
  return extra.length ? [...rows, ...extra] : rows;
}
