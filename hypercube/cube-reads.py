#!/usr/bin/env python3
"""cube-reads.py: the experiment registered in PREREG-CUBE-READS.md.

  python hypercube/cube-reads.py --out <dir>

No path has a default. Refuses unless this file is committed and unmodified."""
import argparse, json, os, subprocess, sys, urllib.request
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("--out", required=True); args = ap.parse_args()
repo = os.path.dirname(HERE)
git = lambda *x: subprocess.run(["git", "-C", repo, *x], capture_output=True, text=True).stdout.strip()
if git("status", "--porcelain", "--", os.path.abspath(__file__)): sys.exit("refused: the run is made only by committed, unmodified code")
os.makedirs(args.out, exist_ok=True)
# en a | en b | tr a | tr a+sA | tr b | id a | id b | fa a | fa b
ITEMS = """it is raining|we are staying home|yağmur yağıyor|yağmur yağıyorsa|evde kalıyoruz|hujan sedang turun|kami tinggal di rumah|باران می‌بارد|ما در خانه می‌مانیم
the child is sleeping|the mother is reading|çocuk uyuyor|çocuk uyuyorsa|anne kitap okuyor|anak itu sedang tidur|ibunya membaca|بچه خوابیده است|مادر کتاب می‌خواند
the shop is open|she is buying bread|dükkan çalışıyor|dükkan çalışıyorsa|o ekmek alıyor|toko itu buka|dia membeli roti|مغازه باز است|او نان می‌خرد
he is working|they are waiting|o çalışıyor|o çalışıyorsa|onlar bekliyor|dia sedang bekerja|mereka menunggu|او کار می‌کند|آنها منتظر می‌مانند
the train is late|I am walking|tren gecikiyor|tren gecikiyorsa|ben yürüyorum|keretanya terlambat|saya berjalan kaki|قطار دیر کرده است|من پیاده می‌روم
my brother is cooking|I am setting the table|kardeşim yemek yapıyor|kardeşim yemek yapıyorsa|ben masayı hazırlıyorum|adik saya sedang memasak|saya menata meja|برادرم آشپزی می‌کند|من میز را می‌چینم
the wind is blowing|the door is shaking|rüzgar esiyor|rüzgar esiyorsa|kapı sallanıyor|angin bertiup|pintunya bergoyang|باد می‌وزد|در می‌لرزد
she is singing|the baby is laughing|o şarkı söylüyor|o şarkı söylüyorsa|bebek gülüyor|dia bernyanyi|bayinya tertawa|او آواز می‌خواند|نوزاد می‌خندد
the water is boiling|he is making tea|su kaynıyor|su kaynıyorsa|o çay yapıyor|airnya mendidih|dia membuat teh|آب می‌جوشد|او چای درست می‌کند
the dog is barking|the cat is hiding|köpek havlıyor|köpek havlıyorsa|kedi saklanıyor|anjing itu menggonggong|kucing itu bersembunyi|سگ پارس می‌کند|گربه پنهان می‌شود
my father is driving|I am sleeping|babam araba kullanıyor|babam araba kullanıyorsa|ben uyuyorum|ayah saya menyetir|saya tidur|پدرم رانندگی می‌کند|من می‌خوابم
the sun is shining|the children are playing|güneş parlıyor|güneş parlıyorsa|çocuklar oynuyor|matahari bersinar|anak-anak bermain|خورشید می‌تابد|بچه‌ها بازی می‌کنند
the teacher is talking|the students are writing|öğretmen konuşuyor|öğretmen konuşuyorsa|öğrenciler yazıyor|guru sedang berbicara|para siswa menulis|معلم صحبت می‌کند|دانش‌آموزان می‌نویسند
prices are rising|people are saving money|fiyatlar artıyor|fiyatlar artıyorsa|insanlar para biriktiriyor|harga naik|orang-orang menabung|قیمت‌ها بالا می‌رود|مردم پول پس‌انداز می‌کنند
the doctor is coming|the patient is resting|doktor geliyor|doktor geliyorsa|hasta dinleniyor|dokter sedang datang|pasien itu beristirahat|دکتر می‌آید|بیمار استراحت می‌کند
it is getting dark|we are turning on the lights|hava kararıyor|hava kararıyorsa|biz ışıkları açıyoruz|hari mulai gelap|kami menyalakan lampu|هوا تاریک می‌شود|ما چراغ‌ها را روشن می‌کنیم
the road is closing|the bus is turning back|yol kapanıyor|yol kapanıyorsa|otobüs geri dönüyor|jalan itu ditutup|bus itu berbalik|جاده بسته می‌شود|اتوبوس برمی‌گردد
she is studying|he is watching television|o ders çalışıyor|o ders çalışıyorsa|o televizyon izliyor|dia belajar|abangnya menonton televisi|او درس می‌خواند|برادرش تلویزیون تماشا می‌کند
the guests are arriving|I am cleaning the room|misafirler geliyor|misafirler geliyorsa|ben odayı temizliyorum|para tamu sedang datang|saya membersihkan kamar|مهمان‌ها می‌رسند|من اتاق را تمیز می‌کنم
the river is rising|the farmers are leaving|nehir yükseliyor|nehir yükseliyorsa|çiftçiler gidiyor|air sungai naik|para petani pergi|رودخانه بالا می‌آید|کشاورزان می‌روند
the music is playing|they are dancing|müzik çalıyor|müzik çalıyorsa|onlar dans ediyor|musik dimainkan|mereka menari|موسیقی پخش می‌شود|آنها می‌رقصند
my friend is calling|I am answering|arkadaşım arıyor|arkadaşım arıyorsa|ben cevap veriyorum|teman saya menelepon|saya menjawab|دوستم زنگ می‌زند|من جواب می‌دهم
the snow is melting|the streets are flooding|kar eriyor|kar eriyorsa|sokaklar su altında kalıyor|salju mencair|jalanan banjir|برف آب می‌شود|خیابان‌ها را آب می‌گیرد
the soldiers are approaching|the villagers are running|askerler yaklaşıyor|askerler yaklaşıyorsa|köylüler kaçıyor|para tentara mendekat|warga desa berlari|سربازان نزدیک می‌شوند|روستاییان فرار می‌کنند"""
rows = [l.split("|") for l in ITEMS.splitlines()]
assert all(len(r) == 9 for r in rows)
def cap(s): return s[0].upper() + s[1:]
EN = {"if": "If", "since": "Because", "although": "Although"}
L = {"Indonesian": ("dan", {"jika": "if", "karena": "since", "meskipun": "although"}, 5, 6, ", "),
     "Persian": ("و", {"اگر": "if", "چون": "since", "اگرچه": "although"}, 7, 8, "، "),
     "Turkish": ("ve", {"eğer": "if", "madem": "since", "gerçi": "although"}, 2, 4, ", ")}
cache = {}
def emb(t):
    new = [x for x in dict.fromkeys(t) if x not in cache]
    for i in range(0, len(new), 64):
        q = urllib.request.Request("http://127.0.0.1:11434/api/embed", json.dumps({"model": "bge-m3", "input": new[i:i + 64]}).encode(), {"Content-Type": "application/json"})
        for x, v in zip(new[i:i + 64], json.load(urllib.request.urlopen(q, timeout=600))["embeddings"]):
            v = np.array(v); cache[x] = v / np.linalg.norm(v)
    return np.array([cache[x] for x in t])
def sim(a, b): return (emb(a) * emb(b)).sum(1)
rng = np.random.default_rng(20261216)
def read_vec(co, w, ia, ib, comma, rel, form=None):
    src = [cap(f"{w} {r[form if form is not None else ia]}{comma}{r[ib]}") for r in rows]
    src_and = [cap(f"{r[ia]} {co} {r[ib]}") for r in rows]
    en_w = [f"{EN[rel]} {r[0]}, {r[1]}" for r in rows]; en_and = [cap(f"{r[0]} and {r[1]}") for r in rows]
    return ((sim(src, en_w) - sim(src, en_and)) > (sim(src_and, en_w) - sim(src_and, en_and))).astype(float)
def summary(x):
    bs = x[rng.integers(0, len(rows), (5000, len(rows)))].mean(1); lo, hi = np.percentile(bs, [2.5, 97.5])
    return {"readPct": round(100 * float(x.mean()), 1), "interval": [round(100 * float(lo), 1), round(100 * float(hi), 1)]}
out = {"code_commit": git("rev-parse", "HEAD"), "model": "bge-m3", "items": len(rows), "languages": {}}
vec = {}
for lang, (co, words, ia, ib, comma) in L.items():
    per = {w: read_vec(co, w, ia, ib, comma, rel) for w, rel in words.items()}; vec[lang] = per
    out["languages"][lang] = {"pooled": summary(np.mean(list(per.values()), 0)), "words": {w: summary(x) for w, x in per.items()}}
out["eğer with -sA (grammatical)"] = summary(read_vec("ve", "eğer", 2, 4, ", ", "if", form=3))
t = {w: out["languages"]["Turkish"]["words"][w]["readPct"] for w in ("eğer", "madem", "gerçi")}
out["summary"] = {"R1": out["languages"]["Indonesian"]["pooled"]["interval"][0] > 50, "R2": out["languages"]["Persian"]["pooled"]["interval"][0] > 50, "R3": t["eğer"] > t["madem"] and t["eğer"] > t["gerçi"]}
json.dump(out, open(os.path.join(args.out, "RESULT-CUBE-READS.json"), "w"), indent=1, ensure_ascii=False)
for lang, v in out["languages"].items():
    print(f"{lang:11s} all three: {v['pooled']['readPct']:5.1f}%  {v['pooled']['interval']}")
    for w, s in v["words"].items(): print(f"    {w:10s} {s['readPct']:5.1f}%  {s['interval']}")
print("eğer with -sA:", out["eğer with -sA (grammatical)"]); print(out["summary"])
