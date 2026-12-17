#!/usr/bin/env python3
"""embedding-ablation.py: the experiment registered in PREREG-EMBEDDING-ABLATION.md.

  UD_TREEBANKS=<folder> python hypercube/embedding-ablation.py <stage> --cache <dir> [--model name=path] [--eval fresh|heldout] [--out <dir>] [--langs eng,fin]

stages:  probes   choose the tokens from gold (no model)
         analyse  hidden states, then tests 1, 4, 5, P, same direction, corners, nesting, unmarked slot, carriers, for one model
                  (states are written to --cache one language at a time and deleted once that language is analysed)
         causal   tests 2 and 3 for one model
         report   join every model's results into RESULT-EMBEDDING-ABLATION.json and .md

No path has a default. --eval heldout refuses unless this file is committed and unmodified, and stamps the commit into the result.
"""
import argparse, hashlib, json, math, os, subprocess, sys, time, zlib
from collections import Counter, defaultdict
import numpy as np

PREREG_COMMIT = "6f3b1b1c66859a0d1b30d26be5da86dc2dc034df"
DRAWS, SEEDS = 200, 10          # the task's numbers (a typed gap, see the preregistration)
MIN_N = 8                       # smallest n with 2**n > DRAWS
CAP = {"dev": 300, "fresh": 150, "heldout": 150}
UD_SPLIT = {"dev": "train", "fresh": "dev", "heldout": "test"}
MAX_PROBES = 32
NDEPTH = 9
MAX_TOK = 192

LANGS = {  # code: (folder, branch, family)
    "eng": ("UD_English-EWT", "Germanic", "Indo-European"), "deu": ("UD_German-GSD", "Germanic", "Indo-European"),
    "cat": ("UD_Catalan-AnCora", "Romance", "Indo-European"), "pol": ("UD_Polish-PDB", "Slavic", "Indo-European"),
    "rus": ("UD_Russian-Taiga", "Slavic", "Indo-European"), "slv": ("UD_Slovenian-SSJ", "Slavic", "Indo-European"),
    "lav": ("UD_Latvian-LVTB", "Baltic", "Indo-European"), "fin": ("UD_Finnish-TDT", "Finnic", "Uralic"),
    "est": ("UD_Estonian-EDT", "Finnic", "Uralic"), "tur": ("UD_Turkish-Kenet", "Turkic", "Turkic"),
}
V = ("VERB", "AUX")
CONTRASTS = {  # id: (upos or None, feature, +, -, placed?)
    "tense_past_fut": (V, "Tense", "Past", "Fut"), "tense_pres_fut": (V, "Tense", "Pres", "Fut"),
    "mood_ind_cnd": (V, "Mood", "Ind", "Cnd"), "mood_ind_sub": (V, "Mood", "Ind", "Sub"),
    "mood_ind_imp": (V, "Mood", "Ind", "Imp"), "mood_ind_pot": (V, "Mood", "Ind", "Pot"),
    "aspect_perf_prosp": (V, "Aspect", "Perf", "Prosp"), "aspect_hab_perf": (V, "Aspect", "Hab", "Perf"),
    "number_verb": (V, "Number", "Plur", "Sing"), "number_noun": (("NOUN",), "Number", "Plur", "Sing"),
    "person_3_1": (("VERB", "AUX", "PRON"), "Person", "3", "1"), "evident_nfh_fh": (V, "Evident", "Nfh", "Fh"),
    "clusivity_ex_in": (None, "Clusivity", "Ex", "In"),
    "case_nom_acc": (("NOUN",), "Case", "Nom", "Acc"), "case_dat_nom": (("NOUN",), "Case", "Dat", "Nom"),
    "case_abl_nom": (("NOUN",), "Case", "Abl", "Nom"), "case_ins_nom": (("NOUN",), "Case", "Ins", "Nom"),
    "case_loc_nom": (("NOUN",), "Case", "Loc", "Nom"),
    "voice_pass_act": (V, "Voice", "Pass", "Act"), "polarity_neg_pos": (V, "Polarity", "Neg", "Pos"),
    "definite_def_ind": (("NOUN", "DET"), "Definite", "Def", "Ind"), "person_3_2": (("VERB", "AUX", "PRON"), "Person", "3", "2"),
    "number_dual_sing": (("NOUN", "VERB", "AUX"), "Number", "Dual", "Sing"),
}
CONTROLS = ["voice_pass_act", "polarity_neg_pos", "definite_def_ind", "person_3_2", "number_dual_sing"]
# candidate placements: (contrast, candidate) -> {axis: predicted orientation of (+ minus -)}; {} is "no axis" / "slot only"
MARK_AXES = {  # the mark contrasts that can serve as c' targets, with the table's orientation
    "possible_actual": {c: +1 for c in ["tense_past_fut", "tense_pres_fut", "mood_ind_cnd", "mood_ind_sub", "mood_ind_imp", "mood_ind_pot", "aspect_perf_prosp"]},
    "one_many": {"number_verb": +1, "number_noun": +1, "aspect_hab_perf": +1},
    "inside_outside": {"person_3_1": +1, "evident_nfh_fh": +1},
}
CANDIDATES = []
for _ax, _d in MARK_AXES.items():
    for _c, _s in _d.items(): CANDIDATES.append((_c, f"{_ax}", {_ax: _s}))
CANDIDATES += [
    ("evident_nfh_fh", "possible_actual (epistemic)", {"possible_actual": -1}),
    ("person_3_1", "no axis", {}), ("mood_ind_imp", "no axis", {}),
    ("clusivity_ex_in", "inside_outside", {"inside_outside": +1}), ("clusivity_ex_in", "no axis", {}),
    ("case_nom_acc", "agent/object on the middle cube", {"inside_outside": +1, "possible_actual": +1}), ("case_nom_acc", "slot only", {}),
    ("case_dat_nom", "recipient on the middle cube", {"possible_actual": -1}), ("case_dat_nom", "slot only", {}),
    ("case_ins_nom", "instrument on the middle cube (same corner as agent)", {}),
    ("case_abl_nom", "source: no middle-cube axis", {}), ("case_loc_nom", "locus: no placement", {}),
]
PERHAPS = {  # typed by hand: a typed gap (rule 14)
    "eng": ["perhaps", "maybe", "possibly"], "deu": ["vielleicht", "möglicherweise"], "cat": ["potser"],
    "pol": ["chyba", "prawdopodobnie"], "rus": ["возможно", "наверное", "наверно"], "slv": ["morda", "mogoče"],
    "lav": ["varbūt", "iespējams"], "fin": ["ehkä", "kenties"], "est": ["ehk", "võib-olla"], "tur": ["belki", "galiba"],
}

def rng_for(*key): return np.random.default_rng(zlib.crc32("|".join(map(str, key)).encode()))

# ───────────────────────────────────────── treebanks
def read_split(root, code, split, hashes):
    d = os.path.join(root, LANGS[code][0])
    files = sorted(f for f in os.listdir(d) if f.endswith(".conllu") and ("-ud-" + UD_SPLIT[split]) in f)
    if not files: sys.exit(f"refused: {d} has no {UD_SPLIT[split]} file")
    sents = []
    for f in files:
        raw = open(os.path.join(d, f), "rb").read()
        hashes[LANGS[code][0] + "/" + f] = hashlib.sha256(raw).hexdigest()
        text, words, mwt = None, [], []
        for line in raw.decode("utf-8").split("\n") + [""]:
            if line.startswith("# text ="): text = line[8:].strip()
            elif not line.strip():
                if text and words:
                    s = align(text, words, mwt)
                    if s: sents.append(s)
                text, words, mwt = None, [], []
            elif not line.startswith("#"):
                c = line.split("\t")
                if len(c) != 10: continue
                if "-" in c[0]:
                    a, b = c[0].split("-"); mwt.append((int(a), int(b), c[1]))
                elif c[0].isdigit():
                    fe = {} if c[5] == "_" else dict(x.split("=", 1) for x in c[5].split("|"))
                    words.append({"form": c[1], "lemma": c[2], "upos": c[3], "feats": fe, "head": int(c[6]) if c[6].isdigit() else -1, "rel": c[7]})
    return sents

def align(text, words, mwt):
    """Character span of every word in the text. A word inside a multiword token takes the whole token's span."""
    inside = {}
    for a, b, form in mwt:
        for k in range(a, b + 1): inside[k] = (a, b, form)
    pos, k = 0, 1
    while k <= len(words):
        if k in inside:
            a, b, form = inside[k]; i = text.find(form, pos)
            if i < 0: return None
            for q in range(a, b + 1): words[q - 1].update(start=i, end=i + len(form), mwt=True)
            pos, k = i + len(form), b + 1
        else:
            w = words[k - 1]; i = text.find(w["form"], pos)
            if i < 0: return None
            w.update(start=i, end=i + len(w["form"]), mwt=False)
            pos, k = i + len(w["form"]), k + 1
    return {"text": text, "words": words}

def pair_up(sents, upos, feat, plus, minus, cap, key):
    cells = defaultdict(lambda: {plus: [], minus: []})
    for si, s in enumerate(sents):
        for wi, w in enumerate(s["words"]):
            v = w["feats"].get(feat)
            if (v == plus or v == minus) and (upos is None or w["upos"] in upos):
                cells[(w["lemma"], w["upos"])][v].append((si, wi))
    r = rng_for(*key)
    pairs = []
    for ck in sorted(cells):
        P, N = cells[ck][plus], cells[ck][minus]
        if not P or not N: continue
        P = [P[i] for i in r.permutation(len(P))][: 4 * cap]
        N = [N[i] for i in r.permutation(len(N))][: 4 * cap]
        rest = lambda t: {k: x for k, x in sents[t[0]]["words"][t[1]]["feats"].items() if k != feat}
        small, big, flip = (P, N, False) if len(P) <= len(N) else (N, P, True)
        free = list(big)
        for t in small:
            rt, L = rest(t), len(sents[t[0]]["words"])
            best = min(range(len(free)), key=lambda j: (rest(free[j]) != rt, abs(len(sents[free[j][0]]["words"]) - L)))
            u = free.pop(best)
            p, n = (u, t) if flip else (t, u)
            pairs.append((p, n, rest(t) == rest(u)))
    order = r.permutation(len(pairs))[:cap]
    return [pairs[i] for i in order]

def stage_probes(a):
    root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
    os.makedirs(a.cache, exist_ok=True)
    for code in a.langs:
        out = {"items": {}, "sets": {}, "hashes": {}, "causal": {}, "paradigm": {}}
        splits = {sp: read_split(root, code, sp, out["hashes"]) for sp in ("dev", "fresh", "heldout")}
        train = splits["dev"]
        freq = Counter(w["form"].lower() for s in train for w in s["words"])
        index = {}
        def item(sp, si, wi, last=False):
            s = splits[sp][si]; w = s["words"][wi]
            k = (sp, si, wi, last)
            if k not in index:
                h = w["head"]
                head_end = s["words"][h - 1]["end"] if h > 0 and h - 1 >= wi else -1
                iid = str(len(index)); index[k] = iid
                out["items"][iid] = {"split": sp, "text": s["text"], "start": w["start"], "end": len(s["text"]) if last else w["end"], "head_end": -1 if last else head_end,
                                     "form": w["form"].lower(), "logfreq": math.log1p(freq[w["form"].lower()]), "nwords": len(s["words"]), "relpos": wi / len(s["words"])}
            return index[k]
        for cid, (upos, feat, plus, minus) in CONTRASTS.items():
            for sp, sents in splits.items():
                pairs = pair_up(sents, upos, feat, plus, minus, CAP[sp], (code, cid, sp))
                out["sets"][f"pair:{cid}:{sp}"] = {"pairs": [[item(sp, *p), item(sp, *n)] for p, n, _ in pairs], "identical_rest": sum(x[2] for x in pairs)}
                if cid == "mood_ind_cnd":
                    out["sets"][f"pairlast:{cid}:{sp}"] = {"pairs": [[item(sp, *p, last=True), item(sp, *n, last=True)] for p, n, _ in pairs]}
        def take(name, sp, toks, cap, last=False):
            r = rng_for(code, name, sp)
            toks = [toks[i] for i in r.permutation(len(toks))[:cap]]
            out["sets"][f"{name}:{sp}"] = {"items": [item(sp, si, wi, last) for si, wi in toks]}
        for sp, sents in splits.items():
            G = defaultdict(list)
            for si, s in enumerate(sents):
                for wi, w in enumerate(s["words"]):
                    f, u = w["feats"], w["upos"]
                    if u in V:
                        mood, tense, per, num = f.get("Mood"), f.get("Tense"), f.get("Person"), f.get("Number")
                        m = "IndPres" if mood == "Ind" and tense == "Pres" else "Cnd" if mood == "Cnd" else None
                        if m and per in ("1", "3") and num in ("Sing", "Plur"): G[f"corner:{per}:{num}:{m}"].append((si, wi))
                        for alt in ("Cnd", "Sub"):
                            if mood in ("Ind", alt) and tense in ("Pres", "Past"): G[f"nest:conflict-{alt}:{int(mood == 'Ind')}:{int(tense == 'Past')}"].append((si, wi))
                        if mood == "Ind" and tense in ("Pres", "Past") and num in ("Sing", "Plur"): G[f"nest:plain:{int(tense == 'Past')}:{int(num == 'Plur')}"].append((si, wi))
                        if mood == "Ind" and tense == "Fut": G["indfut"].append((si, wi))
                        if mood == "Ind" and tense == "Pres": G["indpres"].append((si, wi))
                        if mood == "Cnd": G["cnd"].append((si, wi))
                    if u == "VERB" and "Tense" not in f and "Mood" not in f:
                        vf = f.get("VerbForm", "none"); G[f"unmarked:{vf}"].append((si, wi))
                        if not any(k in f for k in ("VerbForm", "Voice", "Aspect")): G["unmarked:emptytuple"].append((si, wi))
                        if sp == "heldout": out["paradigm"].setdefault(vf, Counter())["|".join(f"{k}={x}" for k, x in sorted(f.items())) or "_"] += 1
                    if u == "NOUN": G["nouns"].append((si, wi))
                    if code == "eng" and u == "NOUN" and w["rel"] in ("nsubj", "obj", "nsubj:pass"): G["eng:" + w["rel"]].append((si, wi))
            for name, toks in sorted(G.items()): take(name, sp, toks, CAP[sp])
            # carrier: a word meaning "perhaps" on an indicative verb, and a frequency-matched control adverb
            adv = Counter(w["lemma"].lower() for s in train for w in s["words"] if w["rel"] == "advmod")
            modal = set(PERHAPS[code]); target = sum(adv[x] for x in modal)
            others = sorted((abs(n - target), x) for x, n in adv.items() if x not in modal)
            control = {others[0][1]} if others else set()
            out["control_adverb"] = sorted(control)
            for label, lemmas in (("modal", modal), ("control", control)):
                yes, no = defaultdict(list), defaultdict(list)
                for si, s in enumerate(sents):
                    kids = defaultdict(set)
                    for w in s["words"]:
                        if w["rel"] == "advmod": kids[w["head"]].add(w["lemma"].lower())
                    for wi, w in enumerate(s["words"]):
                        if w["upos"] in V and w["feats"].get("Mood") == "Ind":
                            L = kids.get(wi + 1, set())
                            if L & lemmas: yes[w["lemma"]].append((si, wi))
                            elif not (L & (modal | control)): no[w["lemma"]].append((si, wi))
                pairs = []
                for lem in sorted(yes):
                    for p, n in zip(yes[lem], no.get(lem, [])): pairs.append([item(sp, *p, last=True), item(sp, *n, last=True)])
                out["sets"][f"word:{label}:{sp}"] = {"pairs": pairs[: CAP[sp]]}
        # causal probe sets, per feature, held-out and fresh
        forms = defaultdict(Counter)
        for s in train:
            for w in s["words"]:
                if not w["mwt"]: forms[(w["lemma"], w["upos"], json.dumps(w["feats"], sort_keys=True))][w["form"].lower()] += 1
        for cid, (upos, feat, plus, minus) in CONTRASTS.items():
            for sp in ("fresh", "heldout"):
                cand = []
                for si, s in enumerate(splits[sp]):
                    W = s["words"]
                    for x, wx in enumerate(W):
                        h = wx["head"] - 1
                        if h < 0 or h >= len(W): continue
                        i, j = min(x, h), max(x, h)
                        wi_, wj = W[i], W[j]
                        v = wj["feats"].get(feat)
                        if v not in (plus, minus) or wi_["feats"].get(feat) != v: continue
                        if upos is not None and wi_["upos"] not in upos: continue
                        if wj["mwt"] or wj["start"] <= wi_["end"]: continue
                        flipped = dict(wj["feats"]); flipped[feat] = minus if v == plus else plus
                        alts = forms.get((wj["lemma"], wj["upos"], json.dumps(flipped, sort_keys=True)))
                        if not alts: continue
                        alt = sorted(alts.items(), key=lambda t: (-t[1], t[0]))[0][0]
                        if alt == wj["form"].lower(): continue
                        g = wj["form"]
                        if g[:1].isupper(): alt = alt[:1].upper() + alt[1:]
                        cand.append({"text": s["text"], "i_start": wi_["start"], "j_start": wj["start"], "gold": g, "alt": alt})
                r = rng_for(code, "causal", cid, sp)
                out["causal"][f"{cid}:{sp}"] = [cand[k] for k in r.permutation(len(cand))[: 3 * MAX_PROBES]]
        out["paradigm"] = {k: dict(c.most_common(12)) for k, c in out["paradigm"].items()}
        json.dump(out, open(os.path.join(a.cache, f"probes-{code}.json"), "w"), ensure_ascii=False)
        reached = sum(1 for c in CONTRASTS if min(len(out["sets"][f"pair:{c}:dev"]["pairs"]), len(out["sets"][f"pair:{c}:heldout"]["pairs"])) >= MIN_N)
        print(code, "items", len(out["items"]), "reached contrasts", reached, flush=True)

# ───────────────────────────────────────── the model
def load_model(spec):
    import torch, transformers
    name, path = spec.split("=", 1)
    transformers.logging.set_verbosity_error()
    tok = transformers.AutoTokenizer.from_pretrained(path, local_files_only=True)
    dtype = torch.float16 if "pythia" in name.lower() else torch.bfloat16
    model = transformers.AutoModelForCausalLM.from_pretrained(path, local_files_only=True, dtype=dtype)
    # torch 2.15 on macOS 14 aborts in F.linear on MPS (it builds a transposed view); weights are stored transposed and applied with matmul instead
    for m in model.modules():
        if isinstance(m, torch.nn.Linear): m.weight = torch.nn.Parameter(m.weight.data.t().contiguous(), requires_grad=False)
    def linear(self, x):
        y = torch.matmul(x.contiguous(), self.weight)
        return y if self.bias is None else y + self.bias
    torch.nn.Linear.forward = linear
    model = model.to("mps").eval()
    bos = tok.bos_token_id if tok.bos_token_id is not None else tok.eos_token_id
    if hasattr(model, "gpt_neox"): base, layers, norm = model.gpt_neox, model.gpt_neox.layers, model.gpt_neox.final_layer_norm
    else: base, layers, norm = model.model, model.model.layers, model.model.norm
    return {"name": name, "path": path, "tok": tok, "model": model, "base": base, "layers": layers, "norm": norm, "bos": bos,
            "depths": [round(k * len(layers) / (NDEPTH - 1)) for k in range(NDEPTH)], "torch": torch}

def encode(M, text):
    e = M["tok"](text, add_special_tokens=False, return_offsets_mapping=True)
    return [M["bos"]] + e["input_ids"], [(0, 0)] + list(e["offset_mapping"])

def last_subword(offs, end):
    best = -1
    for k, (s, e) in enumerate(offs):
        if k and s < end and e > s: best = k
    return best

def extract_lang(a, M, code, splits):
    torch = M["torch"]
    for code in [code]:
        pr = json.load(open(os.path.join(a.cache, f"probes-{code}.json")))
        for sp in splits:
            dest = os.path.join(a.cache, f"states-{M['name']}-{code}-{sp}.npz")
            if os.path.exists(dest): continue
            t0 = time.time()
            ids = sorted((i for i, it in pr["items"].items() if it["split"] == sp), key=int)
            need = defaultdict(list)
            for iid in ids: need[pr["items"][iid]["text"]].append(iid)
            jobs, row, meta_sub, head_row = [], {}, [], {}
            H = []
            for text, its in need.items():
                tids, offs = encode(M, text)
                want = []
                for iid in its:
                    it = pr["items"][iid]
                    p = last_subword(offs, it["end"])
                    if p < 0 or p >= MAX_TOK: continue
                    nsub = sum(1 for s, e in offs[1:] if s < it["end"] and e > it["start"])
                    ph = last_subword(offs, it["head_end"]) if it["head_end"] >= 0 else -1
                    if ph >= MAX_TOK: ph = -1
                    want.append((iid, p, ph, nsub))
                if want:
                    L = max(max(p, ph) for _, p, ph, _ in want) + 1   # causal: nothing after the last needed position matters
                    jobs.append((tids[:L], want))
            jobs.sort(key=lambda j: len(j[0]))
            nrow = sum(len(w) for _, w in jobs)
            S = np.zeros((nrow, NDEPTH, M["model"].config.hidden_size), np.float16)
            HD = np.zeros_like(S); has_head = np.zeros(nrow, bool)
            order, subw, n, b = [], [], 0, 0
            while b < len(jobs):
                e = b + 1
                while e < len(jobs) and (e - b + 1) * len(jobs[e][0]) <= 6144 and e - b < 96: e += 1
                chunk = jobs[b:e]; b = e
                T = max(len(t) for t, _ in chunk)
                x = torch.full((len(chunk), T), M["bos"], dtype=torch.long); am = torch.zeros((len(chunk), T), dtype=torch.long)
                for k, (t, _) in enumerate(chunk): x[k, : len(t)] = torch.tensor(t); am[k, : len(t)] = 1
                with torch.inference_mode():
                    hs = M["base"](input_ids=x.to("mps"), attention_mask=am.to("mps"), output_hidden_states=True, use_cache=False).hidden_states
                    bi, pi, hi = [], [], []
                    for k, (_, want) in enumerate(chunk):
                        for iid, p, ph, nsub in want:
                            bi.append(k); pi.append(p); hi.append(ph); order.append(int(iid)); subw.append(nsub)
                    bt, pt = torch.tensor(bi, device="mps"), torch.tensor(pi, device="mps")
                    ht = torch.tensor([max(h, 0) for h in hi], device="mps")
                    for d, li in enumerate(M["depths"]):
                        S[n : n + len(bi), d] = hs[li][bt, pt].float().clamp(-65000, 65000).cpu().numpy().astype(np.float16)
                        HD[n : n + len(bi), d] = hs[li][bt, ht].float().clamp(-65000, 65000).cpu().numpy().astype(np.float16)
                    has_head[n : n + len(bi)] = np.array(hi) >= 0
                n += len(bi)
            np.savez(dest, ids=np.array(order), states=S[:n], head=HD[:n], has_head=has_head[:n], nsub=np.array(subw))
            print(M["name"], code, sp, "items", n, "sentences", len(jobs), f"{time.time() - t0:.0f}s", flush=True)

# ───────────────────────────────────────── statistics
def aucs(scores, npos):
    """scores: (..., npos + nneg), positives first. AUC along the last axis, ties averaged."""
    s = np.atleast_2d(scores); p, q = s[:, :npos], s[:, npos:]
    out = np.empty(len(s))
    for k in range(len(s)):
        srt = np.sort(q[k]); lo = np.searchsorted(srt, p[k], "left"); hi = np.searchsorted(srt, p[k], "right")
        out[k] = (lo + hi).sum() / (2 * npos * q.shape[1])
    return out

class Lang:
    def __init__(self, a, model, code, splits):
        self.pr = json.load(open(os.path.join(a.cache, f"probes-{code}.json")))
        self.d = {}
        for sp in splits:
            z = np.load(os.path.join(a.cache, f"states-{model}-{code}-{sp}.npz"))
            self.d[sp] = {"row": {int(i): k for k, i in enumerate(z["ids"])}, "states": z["states"], "head": z["head"], "has_head": z["has_head"], "nsub": z["nsub"]}
    def pairs(self, name, sp):
        row = self.d[sp]["row"]
        ps = [(int(p), int(n)) for p, n in self.pr["sets"].get(f"{name}:{sp}", {"pairs": []})["pairs"] if int(p) in row and int(n) in row]
        return np.array([row[p] for p, _ in ps], int), np.array([row[n] for _, n in ps], int), ps
    def items(self, name, sp):
        row = self.d[sp]["row"]
        return np.array([row[int(i)] for i in self.pr["sets"].get(f"{name}:{sp}", {"items": []})["items"] if int(i) in row], int)
    def X(self, sp, rows, depth, what="states"): return self.d[sp][what][rows, depth].astype(np.float32)

def diffs(L, name, depth, sp="dev"):
    p, n, _ = L.pairs(name, sp); return L.X(sp, p, depth) - L.X(sp, n, depth)

def unit(v):
    n = np.linalg.norm(v, axis=-1, keepdims=True); return v / np.where(n == 0, 1, n)

def flip_dirs(D, key):
    s = rng_for(*key).choice([-1.0, 1.0], size=(DRAWS, len(D))).astype(np.float32)
    return s @ D / len(D)

def eval_dir(u, Xp, Xn):
    X = np.concatenate([Xp, Xn]); return aucs(np.atleast_2d(u) @ X.T, len(Xp))

def amended(u, Xp, Xn, key, paired=True, draws=False):
    """The amended null (AMENDMENT of 16 Dec 2026): the dev direction stays fixed and the labels of the EVALUATION items are permuted
    (swapped within pairs, or shuffled where the items are not paired), and the statistic must also beat random directions on the same items."""
    X = np.concatenate([Xp, Xn]); k, m = len(Xp), len(X)
    sc = X @ u; obs = float(aucs(sc[None], k)[0]); r = rng_for(*key, "amended")
    if paired:
        sw = r.random((DRAWS, k)) < 0.5; p_, n_ = sc[:k], sc[k:]
        S_ = np.concatenate([np.where(sw, n_, p_), np.where(sw, p_, n_)], 1)
    else: S_ = np.stack([sc[r.permutation(m)] for _ in range(DRAWS)])
    perm = aucs(S_, k)
    rnd = np.abs(eval_dir(unit(r.standard_normal((DRAWS, X.shape[1])).astype(np.float32)), Xp, Xn) - 0.5).max()
    out = {"auc": obs, "perm_min": float(perm.min()), "perm_max": float(perm.max()), "random_max": float(rnd + 0.5),
           "pass": bool(obs > perm.max() and obs - 0.5 > rnd), "opposite": bool(obs < perm.min() and 0.5 - obs > rnd)}
    return (out, perm, rnd) if draws else out

def choose_depth(L, name):
    p, n, _ = L.pairs(name, "fresh")
    best, bd = -1, None
    for d in range(1, NDEPTH):
        D = diffs(L, name, d)
        if len(p) >= MIN_N: s = eval_dir(D.mean(0), L.X("fresh", p, d), L.X("fresh", n, d))[0]
        else:
            dp, dn, _ = L.pairs(name, "dev"); folds = np.arange(len(dp)) % 5; vals = []
            for f in range(5):
                tr, te = folds != f, folds == f
                if te.any() and tr.any(): vals.append(eval_dir(D[tr].mean(0), L.X("dev", dp[te], d), L.X("dev", dn[te], d))[0])
            s = float(np.mean(vals))
        if s > best: best, bd = s, d
    return bd

def confounds(L, sp, rows, ids):
    it = L.pr["items"]
    return np.array([[1.0, it[str(i)]["logfreq"], it[str(i)]["nwords"], it[str(i)]["relpos"], L.d[sp]["nsub"][r]] for r, i in zip(rows, ids)], np.float64)

def test_cell(L, code, cid, model, EV):
    name = f"pair:{cid}"
    dp, dn, dps = L.pairs(name, "dev"); ep, en, eps = L.pairs(name, EV)
    res = {"n_dev": len(dp), "n_eval": len(ep), "identical_rest_dev": L.pr["sets"][f"{name}:dev"]["identical_rest"]}
    if len(dp) < MIN_N or len(ep) < MIN_N: return {**res, "reached": False}
    d = choose_depth(L, name)
    D = diffs(L, name, d); Xp, Xn = L.X(EV, ep, d), L.X(EV, en, d)
    res.update(reached=True, depth_index=d, auc=float(eval_dir(D.mean(0), Xp, Xn)[0]))
    seeds = []
    for s in range(SEEDS):
        r = rng_for(model, code, cid, "boot", s); Db = D[r.integers(0, len(D), len(D))]
        obs = float(eval_dir(Db.mean(0), Xp, Xn)[0])
        perm = eval_dir(flip_dirs(Db, (model, code, cid, "flip", s)), Xp, Xn)
        rnd = np.abs(eval_dir(unit(r.standard_normal((DRAWS, D.shape[1])).astype(np.float32)), Xp, Xn) - 0.5)
        seeds.append({"auc": obs, "perm_max": float(perm.max()), "perm_percentile": float((perm < obs).mean() * 100), "random_max": float(rnd.max() + 0.5), "random_percentile": float((rnd < abs(obs - 0.5)).mean() * 100),
                      "pass": bool(obs > perm.max() and obs - 0.5 > rnd.max()), "amended": amended(Db.mean(0), Xp, Xn, (model, code, cid, "t1", s))})
    res["t1"] = {"seeds_passed": sum(x["pass"] for x in seeds), "pass": all(x["pass"] for x in seeds),
                 "seeds_passed_amended": sum(x["amended"]["pass"] for x in seeds), "pass_amended": all(x["amended"]["pass"] for x in seeds), "seeds": seeds}
    # same-string twin: the same rows under the opposite label
    both = np.concatenate([ep, en]); Xt = L.X(EV, both, d)
    twin = (np.concatenate([Xt, Xt.copy()]) * D.mean(0)).sum(1)   # summed row by row: a BLAS product rounds the same row differently by position
    res["twin_auc"] = float(aucs(twin, len(Xt))[0])
    if res["twin_auc"] != 0.5: sys.exit(f"void: twin AUC {res['twin_auc']} in {model} {code} {cid}")
    # test 5
    dids = [p for p, _ in dps] + [n for _, n in dps]; eids = [p for p, _ in eps] + [n for _, n in eps]
    drows = np.concatenate([dp, dn]); erows = np.concatenate([ep, en])
    C, E = confounds(L, "dev", drows, dids), confounds(L, EV, erows, eids)
    mu, sd = C[:, 1:].mean(0), C[:, 1:].std(0) + 1e-9
    C[:, 1:] = (C[:, 1:] - mu) / sd; E[:, 1:] = (E[:, 1:] - mu) / sd
    Y = L.X("dev", drows, d).astype(np.float64); B = np.linalg.lstsq(C, Y, rcond=None)[0]
    Rd = (Y - C @ B).astype(np.float32); Re = (L.X(EV, erows, d) - E @ B).astype(np.float32)
    DR = Rd[: len(dp)] - Rd[len(dp) :]
    oa = float(eval_dir(DR.mean(0), Re[: len(ep)], Re[len(ep) :])[0]); na = eval_dir(flip_dirs(DR, (model, code, cid, "conf")), Re[: len(ep)], Re[len(ep) :])
    a5 = {"auc": oa, "perm_max": float(na.max()), "pass": bool(oa > na.max()), "amended": amended(DR.mean(0), Re[: len(ep)], Re[len(ep) :], (model, code, cid, "t5a"))}
    seen = {L.pr["items"][str(i)]["form"] for i in dids}
    keep = [k for k, (p, n) in enumerate(eps) if L.pr["items"][str(p)]["form"] not in seen and L.pr["items"][str(n)]["form"] not in seen]
    b5 = {"n": len(keep)}
    if len(keep) >= MIN_N:
        ob = float(eval_dir(D.mean(0), Xp[keep], Xn[keep])[0]); nb = eval_dir(flip_dirs(D, (model, code, cid, "unseen")), Xp[keep], Xn[keep])
        b5.update(auc=ob, perm_max=float(nb.max()), amended=amended(D.mean(0), Xp[keep], Xn[keep], (model, code, cid, "t5b")), **{"pass": bool(ob > nb.max())})
    res["t5"] = {"residualised": a5, "unseen_forms": b5, "pass": bool(a5["pass"] and b5.get("pass", True)), "pass_amended": bool(a5["amended"]["pass"] and b5.get("amended", {}).get("pass", True))}
    # clause head, only where the head is at or after the mark
    hd, he = L.d["dev"]["has_head"], L.d[EV]["has_head"]
    kd = hd[dp] & hd[dn]; ke = he[ep] & he[en]
    res["head"] = {"n_dev": int(kd.sum()), "n_eval": int(ke.sum())}
    if kd.sum() >= MIN_N and ke.sum() >= MIN_N:
        DH = L.X("dev", dp[kd], d, "head") - L.X("dev", dn[kd], d, "head"); hp, hn = L.X(EV, ep[ke], d, "head"), L.X(EV, en[ke], d, "head")
        o = float(eval_dir(DH.mean(0), hp, hn)[0]); nh = eval_dir(flip_dirs(DH, (model, code, cid, "head")), hp, hn)
        res["head"].update(auc=o, perm_max=float(nh.max()), amended=amended(DH.mean(0), hp, hn, (model, code, cid, "head")), **{"pass": bool(o > nh.max())})
    return res

def placement_tests(L, code, model, cells, EV):
    """P: c's dev signature on every c' of another feature placed on the same axis, oriented so that the table predicts > 0.5."""
    out = []
    reached = {c for c, r in cells.items() if r.get("reached")}
    def one(c, axis, orient, tgt):
        d = cells[c]["depth_index"]; D = diffs(L, f"pair:{c}", d); s = orient * MARK_AXES[axis][tgt]
        p, n, _ = L.pairs(f"pair:{tgt}", EV); Xp, Xn = L.X(EV, p, d), L.X(EV, n, d)
        o = float(eval_dir(s * D.mean(0), Xp, Xn)[0]); null = eval_dir(flip_dirs(D, (model, code, c, "P", tgt)), Xp, Xn)
        return {"auc": o, "null_min": float(null.min()), "null_max": float(null.max()), "pass": bool(o > null.max()), "opposite": bool(o < null.min()),
                "amended": amended(s * D.mean(0), Xp, Xn, (model, code, c, "P", tgt))}
    for c, cand, axes in CANDIDATES:
        if c not in reached: continue
        probe_axes = axes or {ax: +1 for ax in MARK_AXES}   # "no axis" and "slot only" are tried on every axis, for consistency
        for ax, orient in probe_axes.items():
            for tgt in MARK_AXES[ax]:
                if tgt not in reached or CONTRASTS[tgt][1] == CONTRASTS[c][1]: continue
                r = one(c, ax, orient, tgt)
                ctrl, ctrl_a = {}, {}
                for k in CONTROLS:
                    if k in reached and CONTRASTS[k][1] != CONTRASTS[tgt][1]:
                        both = one(k, ax, +1, tgt), one(k, ax, -1, tgt)
                        ctrl[k] = bool(both[0]["pass"] or both[1]["pass"]); ctrl_a[k] = bool(both[0]["amended"]["pass"] or both[1]["amended"]["pass"])
                out.append({"contrast": c, "candidate": cand, "predicts": bool(axes), "axis": ax, "orientation": orient if axes else None, "target": tgt, **r, "controls": ctrl, "controls_amended": ctrl_a})
    return out

def same_direction(L, code, model, cells, W):
    d = NDEPTH // 2; out = []; info = {}
    for c, r in cells.items():
        if not r.get("reached"): continue
        D = diffs(L, f"pair:{c}", d); rr = rng_for(model, code, c, "split"); self_raw, self_cip = [], []
        for _ in range(DRAWS):
            o = rr.permutation(len(D)); x, y = D[o[: len(D) // 2]].mean(0), D[o[len(D) // 2 :]].mean(0)
            self_raw.append(float(unit(x) @ unit(y))); self_cip.append(float((x @ W @ y) / math.sqrt((x @ W @ x) * (y @ W @ y))))
        info[c] = (D.mean(0), float(np.percentile(self_raw, 2.5)), float(np.percentile(self_cip, 2.5)))
    ks = sorted(info)
    for i, x in enumerate(ks):
        for y in ks[i + 1 :]:
            if CONTRASTS[x][1] == CONTRASTS[y][1]: continue
            u, v = info[x][0], info[y][0]
            raw = float(unit(u) @ unit(v)); cip = float((u @ W @ v) / math.sqrt((u @ W @ u) * (v @ W @ v)))
            out.append({"a": x, "b": y, "cos_raw": raw, "cos_causal": cip, "indistinguishable_raw": bool(abs(raw) >= max(info[x][1], info[y][1])), "indistinguishable_causal": bool(abs(cip) >= max(info[x][2], info[y][2]))})
    return out

def interaction(L, model, code, key, cellnames, design_full, design_add, EV):
    d = NDEPTH // 2
    dev = [L.items(c, "dev") for c in cellnames]; ev = [L.items(c, EV) for c in cellnames]
    counts = {"dev": [len(x) for x in dev], "eval": [len(x) for x in ev]}
    if min(counts["dev"] + counts["eval"]) < MIN_N: return {"reached": False, "counts": counts}
    Yd = np.concatenate([L.X("dev", x, d) for x in dev]).astype(np.float64); Ye = np.concatenate([L.X(EV, x, d) for x in ev]).astype(np.float64)
    cd = np.concatenate([[k] * len(x) for k, x in enumerate(dev)]); ce = np.concatenate([[k] * len(x) for k, x in enumerate(ev)])
    F, A = design_full[cd], design_add[cd]; Fe, Ae = design_full[ce], design_add[ce]
    pf, pa = np.linalg.pinv(F), np.linalg.pinv(A)
    def gain(Y):
        return float((((Ye - Ae @ (pa @ Y)) ** 2).sum() - ((Ye - Fe @ (pf @ Y)) ** 2).sum()) / ((Ye - Ye.mean(0)) ** 2).sum())
    fit = A @ (pa @ Yd); R = Yd - fit; r = rng_for(model, code, key)
    obs = gain(Yd); null = np.array([gain(fit + R[r.permutation(len(R))]) for _ in range(DRAWS)])
    return {"reached": True, "counts": counts, "gain": obs, "null_max": float(null.max()), "percentile": float((null < obs).mean() * 100), "interaction": bool(obs > null.max())}

def other_questions(L, code, model, cells, EV):
    out = {"corners": None, "nesting": {}, "indfut": None, "unmarked": {}, "word": {}, "paradigm": L.pr["paradigm"]}
    cn, full, add = [], [], []
    for a_, p in enumerate(("1", "3")):
        for b_, nu in enumerate(("Sing", "Plur")):
            for c_, m in enumerate(("Cnd", "IndPres")):
                cn.append(f"corner:{p}:{nu}:{m}"); add.append([1, a_, b_, c_]); row = [0] * 8; row[len(cn) - 1] = 1; full.append(row)
    out["corners"] = interaction(L, model, code, "corners", cn, np.array(full, float), np.array(add, float), EV)
    F4 = np.eye(4); A4 = np.array([[1, 0, 0], [1, 0, 1], [1, 1, 0], [1, 1, 1]], float)
    for kind in ("conflict-Cnd", "conflict-Sub", "plain"):
        out["nesting"][kind] = interaction(L, model, code, kind, [f"nest:{kind}:{i}:{j}" for i in (0, 1) for j in (0, 1)], F4, A4, EV)
    d = NDEPTH // 2
    cd_, ip, fu = L.items("cnd", "dev"), L.items("indpres", "dev"), L.items("indfut", EV)
    if min(len(cd_), len(ip), len(fu)) >= MIN_N:
        lo, hi = L.X("dev", cd_, d).mean(0), L.X("dev", ip, d).mean(0); ax = hi - lo
        t = (L.X(EV, fu, d) - lo) @ ax / (ax @ ax); r = rng_for(model, code, "indfut")
        bs = [t[r.integers(0, len(t), len(t))].mean() for _ in range(DRAWS)]
        ci = [float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5))]
        out["indfut"] = {"n": len(fu), "t": float(t.mean()), "ci": ci, "winner": "mood" if ci[0] > 0.5 else "tense" if ci[1] < 0.5 else "neither"}
    for c in MARK_AXES["possible_actual"]:
        if not cells.get(c, {}).get("reached"): continue
        dd = cells[c]["depth_index"]; p, n, _ = L.pairs(f"pair:{c}", "dev")
        lo, hi = L.X("dev", n, dd).mean(0), L.X("dev", p, dd).mean(0); ax = hi - lo
        def place(rows, key):
            t = (L.X(EV, rows, dd) - lo) @ ax / (ax @ ax); r = rng_for(model, code, c, key)
            bs = [t[r.integers(0, len(t), len(t))].mean() for _ in range(DRAWS)]
            return {"n": len(rows), "t": float(t.mean()), "ci": [float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5))]}
        nouns = L.items("nouns", EV)
        if len(nouns) < MIN_N: continue
        ctl = place(nouns, "nouns"); rec = {"noun_control": ctl}
        for k in sorted(L.pr["sets"]):
            if k.startswith("unmarked:") and k.endswith(":" + EV):
                rows = L.items(k[: -len(EV) - 1], EV)
                if len(rows) < MIN_N: continue
                x = place(rows, k); lo_, hi_ = x["ci"]
                if not (lo_ <= 0.5 <= hi_) and lo_ <= 1 <= hi_: x["reading"] = "at the + pole"
                elif not (lo_ <= 0.5 <= hi_) and lo_ <= 0 <= hi_: x["reading"] = "at the - pole"
                elif lo_ > 0 and hi_ < 1 and (hi_ < ctl["ci"][0] or lo_ > ctl["ci"][1]): x["reading"] = "between, and apart from the noun control"
                elif lo_ > 0 and hi_ < 1: x["reading"] = "between, but so is a noun: supports nothing"
                else: x["reading"] = "outside the poles or unresolved"
                rec[k[len("unmarked:") : -len(EV) - 1]] = x
        out["unmarked"][c] = rec
    name = "pairlast:mood_ind_cnd"
    dp, dn, _ = L.pairs(name, "dev"); fp, _, _ = L.pairs(name, "fresh")
    for label in ("modal", "control"):
        p, n, _ = L.pairs(f"word:{label}", EV); rec = {"n": len(p), "n_signature": len(dp)}
        if label == "control": rec["lemma"] = L.pr["control_adverb"]
        if len(p) >= MIN_N and len(dp) >= MIN_N:
            dd = choose_depth(L, name); D = diffs(L, name, dd); Xp, Xn = L.X(EV, p, dd), L.X(EV, n, dd)
            o = float(eval_dir(-D.mean(0), Xp, Xn)[0]); null = eval_dir(flip_dirs(D, (model, code, "word", label)), Xp, Xn)
            rec.update(auc_toward_conditional=o, null_max=float(null.max()), amended=amended(-D.mean(0), Xp, Xn, (model, code, "word", label)), **{"pass": bool(o > null.max())})
        out["word"][label] = rec
    return out

def unembedding_cov(M):
    g = M["model"].get_output_embeddings().weight.detach().cpu().float().t()   # stored transposed, see load_model
    g = g - g.mean(0, keepdim=True); W = (g.T @ g / len(g)).numpy()
    return W

def frozen_stamp(EV):
    here = os.path.abspath(__file__); repo = os.path.dirname(os.path.dirname(here))
    git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
    dirty = git("status", "--porcelain", "--", here)
    if EV == "heldout" and dirty: sys.exit("refused: held-out is read only by a committed, unmodified copy of this script")
    return {"split": EV, "code_commit": git("rev-parse", "HEAD"), "code_dirty": bool(dirty), "prereg_commit": PREREG_COMMIT, "script_sha256": hashlib.sha256(open(here, "rb").read()).hexdigest()}

def stage_analyse(a):
    stamp = frozen_stamp(a.eval); name, path = a.model.split("=", 1)
    M = load_model(a.model); W = unembedding_cov(M); keep = {}
    splits = ["dev", "fresh"] + (["heldout"] if a.eval == "heldout" else [])
    out = {"stamp": stamp, "model": name, "langs": {}, "transfer": {}, "hashes": {}}
    sig = {}
    for code in a.langs:
        extract_lang(a, M, code, splits); M["torch"].mps.empty_cache()
        L = Lang(a, name, code, splits); out["hashes"].update(L.pr["hashes"])
        cells = {}
        for cid in CONTRASTS:
            cells[cid] = test_cell(L, code, cid, name, a.eval)
            if cells[cid].get("reached"):
                d = cells[cid]["depth_index"]; p, n, _ = L.pairs(f"pair:{cid}", a.eval)
                dp, dn, _ = L.pairs(f"pair:{cid}", "dev"); Xd = np.concatenate([L.X("dev", dp, d), L.X("dev", dn, d)])
                keep[f"{code}:{cid}:u"] = unit(diffs(L, f"pair:{cid}", d).mean(0)); keep[f"{code}:{cid}:mu"] = Xd.mean(0)
                sig[(cid, code)] = {"D": diffs(L, f"pair:{cid}", d), "depth": d,
                                    "eval": {k: (L.X(a.eval, p, k), L.X(a.eval, n, k)) for k in range(1, NDEPTH)}}
        out["langs"][code] = {"cells": cells, "P": placement_tests(L, code, name, cells, a.eval), "same_direction": same_direction(L, code, name, cells, W), **other_questions(L, code, name, cells, a.eval)}
        print(name, code, "reached", sum(1 for c in cells.values() if c.get("reached")), "t1 pass", sum(1 for c in cells.values() if c.get("t1", {}).get("pass")), flush=True)
        del L
        if code != "eng":
            for sp in splits: os.remove(os.path.join(a.cache, f"states-{name}-{code}-{sp}.npz"))
    for cid in CONTRASTS:  # test 4
        have = [c for c in a.langs if (cid, c) in sig]
        rows, obs, nullcount, ntested = [], 0, np.zeros(DRAWS, int), 0
        obs_a, nullcount_a = 0, np.zeros(DRAWS, int)
        for s in have:
            S = sig[(cid, s)]; u = S["D"].mean(0); nd = flip_dirs(S["D"], (name, s, cid, "transfer"))
            for t in have:
                if s == t: continue
                Xp, Xn = sig[(cid, t)]["eval"][S["depth"]]
                o = float(eval_dir(u, Xp, Xn)[0]); null = eval_dir(nd, Xp, Xn)
                cross = LANGS[s][2] != LANGS[t][2]
                am, perm, rnd = amended(u, Xp, Xn, (name, cid, "transfer", t), draws=True)   # keyed by target: one label draw is shared by every source
                rows.append({"from": s, "to": t, "cross_family": cross, "cross_branch": LANGS[s][1] != LANGS[t][1], "auc": o, "null_max": float(null.max()), "pass": bool(o > null.max()), "amended": am})
                if cross:
                    obs_a += am["pass"]; srt = np.sort(perm)
                    nullcount_a += (perm > np.where(perm == srt[-1], srt[-2], srt[-1])) & (perm - 0.5 > rnd)
                    ntested += 1; obs += o > null.max()
                    order = np.sort(null); top, second = order[-1], order[-2]
                    nullcount += null > np.where(null == top, second, top)
        out["transfer"][cid] = {"pairs": rows, "cross_family_tested": ntested, "cross_family_passed": int(obs), "null_count_max": int(nullcount.max()) if ntested else None, "pass": bool(obs > nullcount.max()) if ntested else None,
                                  "cross_family_passed_amended": int(obs_a), "null_count_max_amended": int(nullcount_a.max()) if ntested else None, "pass_amended": bool(obs_a > nullcount_a.max()) if ntested else None}
    # carrier (b): construction, English nouns
    if "eng" in a.langs:
        L = Lang(a, name, "eng", [a.eval]); con = []
        sub, obj, pas = L.items("eng:nsubj", a.eval), L.items("eng:obj", a.eval), L.items("eng:nsubj:pass", a.eval)
        for s in ("fin", "est", "pol", "rus", "tur"):
            if ("case_nom_acc", s) not in sig: continue
            S = sig[("case_nom_acc", s)]; u = S["D"].mean(0); nd = flip_dirs(S["D"], (name, s, "construction"))
            for label, neg in (("nsubj vs obj", obj), ("nsubj vs nsubj:pass", pas)):
                rec = {"from": s, "contrast": label, "n": [len(sub), len(neg)]}
                if min(len(sub), len(neg)) >= MIN_N:
                    Xp, Xn = L.X(a.eval, sub, S["depth"]), L.X(a.eval, neg, S["depth"])
                    o = float(eval_dir(u, Xp, Xn)[0]); null = eval_dir(nd, Xp, Xn)
                    rec.update(auc=o, null_max=float(null.max()), amended=amended(u, Xp, Xn, (name, s, "construction", label), paired=False), **{"pass": bool(o > null.max())})
                con.append(rec)
        out["construction"] = con
        del L
        for sp in splits: os.remove(os.path.join(a.cache, f"states-{name}-eng-{sp}.npz"))
    os.makedirs(a.out, exist_ok=True)
    np.savez(os.path.join(a.out, f"signatures-{name}-{a.eval}.npz"), **keep)
    json.dump(out, open(os.path.join(a.out, f"analyse-{name}-{a.eval}.json"), "w"), indent=1)

# ───────────────────────────────────────── tests 2 and 3
class Ablator:
    """Encodes one probe set once and measures the mean margin under an intervention at one depth."""
    def __init__(self, M, probes):
        torch = M["torch"]; self.M = M; seqs = []; self.n = 0; self.below = {}
        for p in probes:
            if self.n >= MAX_PROBES: break
            both = []
            for form in (p["gold"], p["alt"]):
                pre = p["text"][: p["j_start"]]; cut = len(pre.rstrip())
                ids, offs = encode(M, pre + form)
                first = next((k for k, (s, e) in enumerate(offs) if k and e > cut), None)
                lo = next((k for k, (s, e) in enumerate(offs) if k and e > p["i_start"]), None)
                if first is None or lo is None or lo >= first or len(ids) > MAX_TOK: both = None; break
                both.append((ids, lo, first))
            if both: seqs += both; self.n += 1
        self.batches = []
        order = sorted(range(len(seqs)), key=lambda k: len(seqs[k][0]))
        b = 0
        while b < len(order):
            e = b + 1
            while e < len(order) and (e - b + 1) * len(seqs[order[e]][0]) <= 3072 and e - b < 64: e += 1
            idx = order[b:e]; b = e
            T = max(len(seqs[k][0]) for k in idx)
            x = torch.full((len(idx), T), M["bos"], dtype=torch.long); am = torch.zeros((len(idx), T), dtype=torch.long)
            mask = torch.zeros((len(idx), T), dtype=torch.bool); score = torch.zeros((len(idx), T), dtype=torch.bool)
            for r, k in enumerate(idx):
                ids, lo, first = seqs[k]
                x[r, : len(ids)] = torch.tensor(ids); am[r, : len(ids)] = 1
                mask[r, lo:first] = True; score[r, first - 1 : len(ids) - 1] = True
            self.batches.append((idx, x.to("mps"), am.to("mps"), mask.to("mps"), score.to("mps")))
        self.nseq = len(seqs)
    def skip_below(self, bi, depth_layer, run):
        """Layers up to the edited one give the same output on every draw: compute them once per batch and depth, then replay. Returns the undo."""
        layers = self.M["layers"]; k = min(depth_layer, len(layers)) - 1; key = (bi, k)
        if key not in self.below:
            got = {}
            h = layers[k].register_forward_hook(lambda m, i, o: got.update(o=o))
            try: run()
            finally: h.remove()
            self.below[key] = got["o"]
        kept = self.below[key]; tup = isinstance(kept, tuple)
        for q in range(k): layers[q].forward = (lambda x, *a, **kw: (x,)) if tup else (lambda x, *a, **kw: x)
        layers[k].forward = lambda *a, **kw: kept
        def undo():
            for q in range(k + 1): del layers[q].forward
        return undo
    def margin(self, depth_layer=None, mu=None, u=None, v=None, plain=False, replay=True):
        M = self.M; torch = M["torch"]; lp = np.zeros(self.nseq); state = {}
        def hook(mod, inp, output):
            h = output[0] if isinstance(output, tuple) else output
            hf = h.float(); c = hf - mu
            if v is None: delta = (c @ u)[..., None] * u
            elif plain: delta = (c @ v)[..., None] * v
            else:
                sgn = torch.where((c @ v) >= 0, 1.0, -1.0)
                delta = ((c @ u).abs() * sgn)[..., None] * v
            new = torch.where(state["mask"][..., None], hf - delta, hf).to(h.dtype)
            return (new,) + output[1:] if isinstance(output, tuple) else new
        for bi, (idx, x, am, mask, score) in enumerate(self.batches):
            state["mask"] = mask
            with torch.inference_mode():
                run = lambda: M["base"](input_ids=x, attention_mask=am, use_cache=False).last_hidden_state
                handle = undo = None
                if depth_layer is not None:
                    if replay: undo = self.skip_below(bi, depth_layer, run)
                    mod = M["norm"] if depth_layer == len(M["layers"]) else M["layers"][depth_layer - 1]
                    handle = mod.register_forward_hook(hook)
                try:
                    h = run()
                    rows, cols = torch.nonzero(score, as_tuple=True)
                    logits = M["model"].get_output_embeddings()(h[rows, cols]).float()
                    tgt = x[rows, cols + 1]
                    t = torch.log_softmax(logits, -1).gather(1, tgt[:, None])[:, 0]
                    per = torch.zeros(len(idx), device="mps").index_add_(0, rows, t).cpu().numpy()
                finally:
                    if handle: handle.remove()
                    if undo: undo()
            lp[idx] = per
        return float((lp[0::2] - lp[1::2]).mean())

def stage_causal(a):
    stamp = frozen_stamp(a.eval); M = load_model(a.model); torch = M["torch"]; name = M["name"]
    ana = json.load(open(os.path.join(a.out, f"analyse-{name}-{a.eval}.json")))
    dest = os.path.join(a.out, f"causal-{name}-{a.eval}.json")
    out = json.load(open(dest)) if os.path.exists(dest) else {"stamp": stamp, "model": name, "cells": {}}
    if out["stamp"]["script_sha256"] != stamp["script_sha256"]: sys.exit(f"refused: {dest} was begun by a different copy of this script")
    dim = M["model"].config.hidden_size; sig = np.load(os.path.join(a.out, f"signatures-{name}-{a.eval}.npz"))
    def rand_dir(*key):
        return torch.tensor(unit(rng_for(*key).standard_normal(dim).astype(np.float32)), device="mps")
    for code in a.langs:
        pr = json.load(open(os.path.join(a.cache, f"probes-{code}.json"))); cells = ana["langs"][code]["cells"]
        sets = {}
        def probe_set(cid):
            if cid not in sets: sets[cid] = Ablator(M, pr["causal"].get(f"{cid}:{a.eval}", []))
            return sets[cid]
        for cid, cell in cells.items():
            key = f"{code}:{cid}"
            if key in out["cells"] or not cell.get("reached"): continue
            t0 = time.time(); A = probe_set(cid)
            if A.n < MIN_N:
                out["cells"][key] = {"t2": {"tested": False, "n": A.n}}; continue
            d = cell["depth_index"]; li = M["depths"][d]
            u = torch.tensor(sig[f"{key}:u"], device="mps"); mu = torch.tensor(sig[f"{key}:mu"], device="mps")
            base = A.margin(); eff = base - A.margin(li, mu, u)
            draws, reached_by = [], None
            for k in range(DRAWS):
                seed, j = divmod(k, DRAWS // SEEDS)
                draws.append(base - A.margin(li, mu, u, rand_dir(name, key, "norm", seed, j)))
                if draws[-1] >= eff: reached_by = k + 1; break
            plain = [base - A.margin(li, mu, u, rand_dir(name, key, "plain", k), plain=True) for k in range(SEEDS)]
            t2 = {"tested": True, "n": A.n, "depth_index": d, "layer": li, "margin": base, "effect": eff, "draws_run": len(draws), "null_max": max(draws), "plain_random_mean": float(np.mean(plain)), "pass": reached_by is None}
            rec = {"t2": t2}
            if t2["pass"]:
                t3 = {"others": {}}
                for other in cells:
                    if CONTRASTS[other][1] == CONTRASTS[cid][1] or not cells[other].get("reached"): continue
                    B = probe_set(other)
                    if B.n < MIN_N: continue
                    b0 = B.margin(); sh = abs(b0 - B.margin(li, mu, u)); ok = False; top = 0.0
                    for k in range(DRAWS):
                        seed, j = divmod(k, DRAWS // SEEDS)
                        top = max(top, abs(b0 - B.margin(li, mu, u, rand_dir(name, key, other, seed, j))))
                        if top >= sh: ok = True; break
                    t3["others"][other] = {"n": B.n, "abs_shift": sh, "null_max": top, "draws_run": k + 1, "pass": ok}
                    B.below.clear()
                    if not ok: t3["stopped"] = "failed on this feature; the remaining features were not run, the outcome being decided"; break
                t3["pass"] = all(x["pass"] for x in t3["others"].values()) if t3["others"] else None
                rec["t3"] = t3
            out["cells"][key] = rec; A.below.clear(); torch.mps.empty_cache()
            json.dump(out, open(dest, "w"), indent=1)
            print(name, key, "effect %.3f" % eff, "PASS" if t2["pass"] else f"fail at draw {reached_by}", f"{time.time() - t0:.0f}s", flush=True)
        json.dump(out, open(dest, "w"), indent=1)

# ───────────────────────────────────────── the report
def stage_report(a):
    ev = a.eval; models = {}
    for f in sorted(os.listdir(a.out)):
        if f.startswith("analyse-") and f.endswith(f"-{ev}.json"):
            A = json.load(open(os.path.join(a.out, f))); n = A["model"]
            cp = os.path.join(a.out, f"causal-{n}-{ev}.json")
            models[n] = {"analyse": A, "causal": json.load(open(cp)) if os.path.exists(cp) else None}
    if not models: sys.exit("refused: no analyse-*.json in --out")
    rows = []
    for cand_c, cand, axes in CANDIDATES + [(c, "unplaced control", None) for c in CONTROLS]:
        views = {}
        for mode, sfx in (("registered", ""), ("amended", "_amended")):
            per = {}
            for n, R in models.items():
                A, C = R["analyse"], R["causal"]
                cells = {l: x["cells"][cand_c] for l, x in A["langs"].items() if x["cells"][cand_c].get("reached")}
                ok1 = sorted(l for l, c in cells.items() if c["t1"]["pass" + sfx])
                r = {"cells_reached": len(cells), "t1": [len(ok1), len(cells)], "t5": [sum(c["t5"]["pass" + sfx] for c in cells.values()), len(cells)],
                     "t1_languages": ok1, "families": sorted({LANGS[l][2] for l in ok1})}
                tr = A["transfer"][cand_c]; r["t4"] = [tr["cross_family_passed" + sfx], tr["cross_family_tested"], tr["pass" + sfx]]
                if C:
                    t2 = [x["t2"] for k, x in C["cells"].items() if k.split(":")[1] == cand_c and x["t2"]["tested"]]
                    t3 = [x["t3"]["pass"] for k, x in C["cells"].items() if k.split(":")[1] == cand_c and x.get("t3") and x["t3"]["pass"] is not None]
                    r["t2"] = [sum(x["pass"] for x in t2), len(t2)]; r["t3"] = [sum(t3), len(t3)]
                ps = [p for l, x in A["langs"].items() for p in x["P"] if p["contrast"] == cand_c and p["candidate"] == cand]
                if ps:
                    judged = [p["amended"] if sfx else p for p in ps]
                    k = sum(j["pass"] for j in judged); rates = defaultdict(list)
                    for p in ps:
                        for c_, ok in p["controls" + sfx].items(): rates[c_].append(ok)
                    cmax = max((sum(v) / len(v) for v in rates.values()), default=None)
                    r["P"] = {"passed": k, "tested": len(ps), "opposite": sum(j["opposite"] for j in judged), "control_max_rate": cmax,
                              "pass": bool(k * 2 > len(ps) and (cmax is None or k / len(ps) > cmax))}
                per[n] = r
            views[mode] = {"models": per, **verdict(per, bool(axes), axes is None)}
        rows.append({"contrast": cand_c, "candidate": cand, "predicts_axis": bool(axes), "control": axes is None, **views})
    first = next(iter(models.values()))["analyse"]
    out = {"schema": "EmbeddingAblation@1", "split": ev, "prereg_commit": PREREG_COMMIT, "stamps": {n: R["analyse"]["stamp"] for n, R in models.items()},
           "causal_stamps": {n: R["causal"]["stamp"] for n, R in models.items() if R["causal"]},
           "treebank_files_sha256": first["hashes"], "placements": rows, "H7": h7(models), "models": models}
    base = os.path.join(a.out, "RESULT-EMBEDDING-ABLATION" + ("" if ev == "heldout" else "-" + ev))
    json.dump(out, open(base + ".json", "w"), indent=1)
    print(f"wrote {base}.json")
    for r in rows: print(r["contrast"], "|", r["candidate"], "| registered:", r["registered"]["verdict"], "-", r["registered"]["why"], "| amended:", r["amended"]["verdict"], "-", r["amended"]["why"])

def h7(models):
    """H7: rank correlation between the number of values a feature takes (UD train files of the ten treebanks) and mean cross-family transfer AUC."""
    root = os.environ.get("UD_TREEBANKS") or sys.exit("refused: set UD_TREEBANKS to the folder of UD treebanks")
    vals = defaultdict(set)
    for code in LANGS:
        for sent in read_split(root, code, "dev", {}):
            for w in sent["words"]:
                for k, v in w["feats"].items(): vals[k].add(v)
    def rank(x):
        x = np.asarray(x, float); return np.array([(x < v).sum() + ((x == v).sum() - 1) / 2 for v in x])
    out = {}
    for n, R in models.items():
        pts = []
        for cid, tr in R["analyse"]["transfer"].items():
            au = [p["auc"] for p in tr["pairs"] if p["cross_family"]]
            if au: pts.append((cid, len(vals[CONTRASTS[cid][1]]), float(np.mean(au))))
        rec = {"points": pts}
        if len(pts) >= 3 and len({p[1] for p in pts}) > 1:
            a_, b_ = rank([p[1] for p in pts]), rank([p[2] for p in pts]); rho = float(np.corrcoef(a_, b_)[0, 1]); r = rng_for(n, "H7")
            null = [float(np.corrcoef(a_, r.permutation(b_))[0, 1]) for _ in range(DRAWS)]
            rec.update(spearman=rho, null_min=min(null), null_max=max(null))
        out[n] = rec
    return out

def verdict(per, predicts, control):
    if not any(r["cells_reached"] for r in per.values()): return {"verdict": "unreached", "why": "no language has 8 pairs on both dev and the evaluated split"}
    fails, untested = defaultdict(int), set()
    ncausal = sum(1 for r in per.values() if "t2" in r)
    most = lambda x: x[1] > 0 and x[0] * 2 > x[1]
    full = 0
    for r in per.values():
        if not r["cells_reached"]: continue
        for t in ("t1", "t5"):
            if not most(r[t]): fails[t] += 1
        if r["t4"][2] is False: fails["t4"] += 1
        elif r["t4"][2] is None: untested.add("4: no partner language in another family")
        for t in ("t2", "t3"):
            if t in r:
                if r[t][1] == 0: untested.add("2: no causal probe set" if t == "t2" else "3: no passing causal cell with other probe sets")
                elif not most(r[t]): fails[t] += 1
        if predicts:
            if "P" not in r: untested.add("P: no other-feature mark on this axis with material")
            elif not r["P"]["pass"]: fails["P"] += 1
        if most(r["t1"]) and most(r["t5"]) and r["t4"][2] and "t2" in r and most(r["t2"]) and most(r["t3"]) and r.get("P", {}).get("pass"): full += 1
    sunk = sorted(t for t, k in fails.items() if k >= (min(2, ncausal) if t in ("t2", "t3") else (1 if t == "t4" else 2)))
    if control: return {"verdict": "control", "why": "unplaced; failing: " + (", ".join(sunk) or "none")}
    if not predicts:
        ps = [r["P"] for r in per.values() if "P" in r]
        if not ps: return {"verdict": "smell only", "why": "no axis predicted, and nothing to try it against"}
        bad = sum(p["pass"] for p in ps)
        return {"verdict": "smell only", "why": ("inconsistent with no axis: aligns with a placed axis" if bad >= 2 else "consistent with no axis") + " (a no-axis candidate cannot be 'for')"}
    if sunk: return {"verdict": "against", "why": "failed " + ", ".join(sunk)}
    if full >= 2: return {"verdict": "for", "why": "1-5 and P pass in two models"}
    if untested: return {"verdict": "smell only", "why": "missing " + "; ".join(sorted(untested))}
    return {"verdict": "smell only", "why": "nothing sank it, but 1-5 and P did not all pass together in two models"}

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("stage", choices=["probes", "analyse", "causal", "report"])
    ap.add_argument("--cache"); ap.add_argument("--out"); ap.add_argument("--model")
    ap.add_argument("--eval", choices=["fresh", "heldout"]); ap.add_argument("--langs")
    a = ap.parse_args()
    need = {"probes": ["cache"], "analyse": ["cache", "out", "model", "eval"], "causal": ["cache", "out", "model", "eval"], "report": ["out", "eval"]}[a.stage]
    missing = [x for x in need if not getattr(a, x)]
    if missing: sys.exit("refused: nothing is defaulted; give " + ", ".join("--" + x for x in missing))
    a.langs = a.langs.split(",") if a.langs else list(LANGS)
    globals()["stage_" + a.stage](a)
