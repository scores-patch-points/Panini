# Is the standpoint (how the teller knows) separate from being part of something? (2026-12-28, before scoring)
Seen beforehand: only the counts of Evident=Fh / Nfh per language (tr 14280+574 / 1375+54; lv 32621+923 / 380+9; five others too small).
Data: hand-annotated UD treebanks, one copy per file name. A verb or auxiliary with Evident=Fh (witnessed) or Nfh (heard), taken at its clause head.
Containers: clause = the head (through conj) is ccomp, xcomp, advcl, acl or csubj. words = it stands between quotation marks, or is ccomp.
Two 2x2 tables per language: heard/witnessed x in a clause or not; heard/witnessed x in words or not. Measure: phi.
SEPARATE if in both Turkish and Latvian |phi| < 0.3 in both tables and every cell holds 20 or more.
THE SAME THING if |phi| >= 0.5 with words in both. Anything else: undecided.
Limits: phi is bounded low when one value is rare, so the share of heard inside and outside each container is printed too. This is witnessed/heard, which is not the same as felt/observed.
Japanese (GSD): counts only of the ending -garu after a feeling word, no verdict.
