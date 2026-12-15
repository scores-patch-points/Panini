import json, os, subprocess, sys
S = sys.argv[1]
py = os.environ['STANZA_PYTHON']
models = os.environ['STANZA_MODELS']
script = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'stanza-parse.py')
d = json.load(open(S + '/voice-new.json'))
for i in range(0, len(d), 5000):
    out = f'{S}/voice-{i // 5000}.conllu'
    if os.path.exists(out): continue
    inp = f'{S}/voice-in-{i // 5000}.json'
    json.dump([x['text'] for x in d[i:i + 5000]], open(inp, 'w'))
    subprocess.run([py, '-I', script, models, inp, out + '.part'], check=True)
    os.rename(out + '.part', out)
    print('chunk', i // 5000, 'done', flush=True)
