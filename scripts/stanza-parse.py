# stanza-parse.py — parse sentences (a JSON list of texts, each one sentence) with Stanza's English GUM models, from local files only (nothing is fetched).
# Writes CoNLL-U, one sentence per input, "# text =" first.
#   python -I stanza-parse.py <models-dir> <in.json> <out.conllu>          once: load, parse, leave
#   python -I stanza-parse.py --serve <models-dir> <socket> <idle-seconds> stay: load once, answer on a local socket (POST a JSON list, get CoNLL-U),
#                                                                          leave after that long with nothing asked. Loading is nearly all of a read's cost.
import fcntl, json, os, socket, socketserver, sys
from http.server import BaseHTTPRequestHandler


def load(models):
    import stanza
    return stanza, stanza.Pipeline("en", dir=models, package="gum", processors="tokenize,mwt,pos,lemma,depparse",
                                   tokenize_no_ssplit=True, download_method=None, use_gpu=False, verbose=False)


def conllu(nlp, texts):
    texts = [" ".join(t.split()) for t in texts]
    doc = nlp("\n\n".join(texts))
    if len(doc.sentences) != len(texts):
        raise ValueError(f"{len(doc.sentences)} sentences came back for {len(texts)} texts")
    out = []
    for text, s in zip(texts, doc.sentences):
        out.append(f"# text = {text}\n")
        for w in s.words:
            out.append("\t".join(str(x) for x in (w.id, w.text, w.lemma or w.text, w.upos, "_", w.feats or "_", w.head, w.deprel, "_", "_")) + "\n")
        out.append("\n")
    return "".join(out), len(texts)


def answering(path):
    s = socket.socket(socket.AF_UNIX)
    try:
        s.connect(path)
        return True
    except OSError:
        return False
    finally:
        s.close()


def serve(models, path, idle):
    lock = open(path + ".lock", "w")
    fcntl.flock(lock, fcntl.LOCK_EX)          # one server loads at a time; a second one waits, then sees the first and leaves
    if answering(path):
        return
    if os.path.exists(path):
        os.unlink(path)                       # left by a server that is gone
    _, nlp = load(models)

    class Ask(BaseHTTPRequestHandler):
        def do_POST(self):
            try:
                body, _n = conllu(nlp, json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
                code = 200
            except Exception as e:            # the asker is told, and refuses; the server stays
                body, code = str(e), 500
            data = body.encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def address_string(self):
            return "local"

        def log_message(self, *a):
            pass

    class Server(socketserver.UnixStreamServer):
        timeout = idle
        quiet = False

        def handle_timeout(self):
            self.quiet = True

    os.umask(0o077)
    with Server(path, Ask) as server:
        fcntl.flock(lock, fcntl.LOCK_UN)
        while not server.quiet:
            server.handle_request()
    if os.path.exists(path):
        os.unlink(path)


if __name__ == "__main__":
    if sys.argv[1] == "--serve":
        serve(sys.argv[2], sys.argv[3], float(sys.argv[4]))
    else:
        models, inp, out = sys.argv[1:4]
        stanza, nlp = load(models)
        body, n = conllu(nlp, json.load(open(inp, encoding="utf-8")))
        with open(out, "w", encoding="utf-8") as f:
            f.write(body)
        print(f"parsed {n} sentences with stanza {stanza.__version__}")
