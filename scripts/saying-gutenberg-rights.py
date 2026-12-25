# saying-gutenberg-rights.py <rdf-files.tar.bz2> <library root> <sources.tsv>
# A check on the label "public domain" for texts that came from Project Gutenberg. The library's front matter says where a text came from (source_url, .../ebooks/<number>);
# Project Gutenberg's own catalogue feed (https://www.gutenberg.org/cache/epub/feeds/rdf-files.tar.bz2) has one rights line a book (dcterms:rights):
# "Public domain in the USA." or "Copyrighted. Read the copyright notice inside this book for details."
# Prints, for scripts/saying-licence-doubts.tsv, every text in sources.tsv whose book is not public domain by that line, or is not in the feed. Reads no text of any book.
import sys, os, tarfile
feed, root, sources = sys.argv[1:4]
def number(p):
    # the book number, from the front matter's own source fields: the digits after /ebooks/ in source_url, or after "#" in a source that names Project Gutenberg
    url = src = ""
    try:
        with open(os.path.join(root, p), encoding="utf-8", errors="replace") as f:
            if f.readline().strip() != "---": return None
            for i, line in enumerate(f):
                if line.strip() == "---" or i > 400: break
                k, sep, v = line.partition(":")
                if sep and k == "source_url": url = v
                if sep and k == "source": src = v
    except OSError: return None
    if "gutenberg.org" not in url and "Gutenberg" not in src: return None
    for s, mark in ((url, "/ebooks/"), (src, "#")):
        i = s.find(mark)
        if i < 0: continue
        j = i + len(mark); e = j
        while e < len(s) and s[e].isdigit(): e += 1
        if e > j: return int(s[j:e])
    return None
books = {}
for line in open(sources, encoding="utf-8").read().split("\n")[1:]:
    if line:
        p = line.split("\t")[0]; n = number(p)
        if n is not None: books[p] = n
want = set(books.values()); rights = {}
with tarfile.open(feed, "r|bz2") as t:
    for m in t:
        base = m.name.rsplit("/", 1)[-1]
        if not (m.isfile() and base.startswith("pg") and base.endswith(".rdf") and base[2:-4].isdigit() and int(base[2:-4]) in want): continue
        s = t.extractfile(m).read().decode("utf-8", "replace"); i = s.find("<dcterms:rights>"); j = s.find("</dcterms:rights>")
        rights[int(base[2:-4])] = s[i + 16:j].strip() if 0 <= i < j else ""
ok = 0
for p in sorted(books):
    r = rights.get(books[p])
    if r is None: print(f"{p}\tProject Gutenberg's catalogue: book {books[p]} is not in the feed")
    elif r != "Public domain in the USA.": print(f"{p}\tProject Gutenberg's catalogue: {r or 'no rights line'}")
    else: ok += 1
print(f"{len(books)} texts from Project Gutenberg in {sources}; {ok} are public domain in the USA by its catalogue", file=sys.stderr)
