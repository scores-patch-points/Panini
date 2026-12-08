#!/usr/bin/env python3
# fetch-adposition-glosses.py — THE ENGLISH WIKTIONARY'S DEFINITIONS OF THE MARKERS A LANGUAGE'S TREEBANK USES, as input to build-vibhakti.mjs where no whole
# wiktextract extract is at hand. The markers are every ADP the treebank attaches by `case` or `mark`: nothing is typed in. One request per marker to the
# Wiktionary REST service; only the marker itself is sent. A form Wiktionary files as a preposition, postposition or particle is written in the extract's
# shape; the treebank having it as ADP, a particle is taken as a postposition.
#   python3 -I fetch-adposition-glosses.py <wiktionary language section, e.g. es> <out.jsonl> <treebank .conllu files ...>
import sys, json, time, collections, urllib.request, urllib.parse, urllib.error
from html.parser import HTMLParser

POS = {"Preposition": "prep", "Postposition": "postp", "Particle": "postp"}
PAUSE = 0.5  # seconds between requests: a courtesy to the service, declared


class _Text(HTMLParser):
    def __init__(self):
        super().__init__(); self.out = []; self.skip = 0
    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script"): self.skip += 1
    def handle_endtag(self, tag):
        if tag in ("style", "script"): self.skip -= 1
    def handle_data(self, data):
        if not self.skip: self.out.append(data)


def plain(markup):
    p = _Text(); p.feed(markup); p.close()
    return " ".join("".join(p.out).split())


def markers(lines):
    """every ADP lemma attached by case or mark, with how often"""
    found = collections.Counter()
    for line in lines:
        c = line.rstrip("\n").split("\t")
        if len(c) > 7 and c[0].isdigit() and c[3] == "ADP" and c[7].split(":")[0] in ("case", "mark") and c[2] != "_":
            found[c[2].lower()] += 1
    return found


def entries(word, uses, reply, section):
    """the extract-shaped entries of one REST reply"""
    out = []
    for e in reply.get(section, []):
        pos = POS.get(e.get("partOfSpeech", ""))
        if not pos: continue
        glosses = [g for g in (plain(d.get("definition", "")) for d in e.get("definitions", [])) if g]
        if glosses: out.append({"word": word, "pos": pos, "wiktionaryPos": e["partOfSpeech"], "uses": uses, "senses": [{"glosses": [g]} for g in glosses]})
    return out


def ask(word):
    url = "https://en.wiktionary.org/api/rest_v1/page/definition/" + urllib.parse.quote(word)
    request = urllib.request.Request(url, headers={"User-Agent": "generic-research-client", "Accept": "application/json"})
    for attempt in (1, 2):
        try:
            return json.load(urllib.request.urlopen(request, timeout=30))
        except urllib.error.HTTPError as err:
            if err.code == 404: return {}
            if err.code != 429 or attempt == 2: raise
            time.sleep(20)


if __name__ == "__main__":
    section, out, *files = sys.argv[1:]
    found = markers(line for f in files for line in open(f, encoding="utf-8"))
    kept = 0
    with open(out, "w", encoding="utf-8") as o:
        for word, uses in found.most_common():
            for e in entries(word, uses, ask(word), section):
                o.write(json.dumps(e, ensure_ascii=False) + "\n"); kept += 1
            time.sleep(PAUSE)
    print(f"{len(found)} markers asked, {kept} entries written")
