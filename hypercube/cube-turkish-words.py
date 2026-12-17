#!/usr/bin/env python3
"""cube-turkish-words.py: the experiment registered in PREREG-CUBE-TURKISH-WORDS.md. Runs cube-four.py unchanged, with Turkish configured as a word language.

  UD_TREEBANKS=<folder> python hypercube/cube-turkish-words.py --out <dir>

No path has a default. Refuses unless committed and unmodified."""
import os, subprocess, sys, tempfile, json
HERE = os.path.dirname(os.path.abspath(__file__))
if "--out" not in sys.argv: sys.exit(__doc__)
outdir = sys.argv[sys.argv.index("--out") + 1]
repo = os.path.dirname(HERE)
if subprocess.run(["git", "-C", repo, "status", "--porcelain", "--", os.path.abspath(__file__)], capture_output=True, text=True).stdout.strip():
    sys.exit("refused: the run is made only by committed, unmodified code")
path = os.path.join(HERE, "cube-four.py"); s = open(path).read()
def sub(old, new):
    global s
    assert s.count(old) == 1, old
    s = s.replace(old, new)
sub('CFG = {"Indonesian"', 'CFG = {"TurkishWords": ("ve", ["eğer", "madem", "gerçi"], " ", ", "), "Indonesian"')
sub('out = {"code_commit"', 'fp.LANGS.clear(); fp.LANGS["TurkishWords"] = (["UD_Turkish-"], lambda r: fp.coordinated(r, "ve", True))\nout = {"code_commit"')
sub('"RESULT-CUBE-FOUR.json"', '"RESULT-CUBE-TURKISH-WORDS.json"')
sys.argv = [path, "--eval", "run", "--out", outdir]
exec(compile(s, path, "exec"), {"__file__": path, "__name__": "turkish_words"})
