# a control that must fail: the same company score when one language's text is dealt among its own paragraphs (keeping how much is in each)
import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): exec(open("score2.py").read().split("w=T[\"W\"][0]; res={}")[0])
r=np.random.default_rng(7); Q=P[:]
for i in range(k):
    al=[x for p in Q[i] for x in p]; r.shuffle(al); al=[tuple(x) for x in al]; o=[];c=0
    for p in Q[i]: o.append(al[c:c+len(p)]); c+=len(p)
    P[i]=[[(x[0],x[1],x[2]) for x in p] for p in o]
C=[company(i) for i in range(k)]; S={(i,j):corr48(C[i],C[j]) for i in range(k) for j in range(i+1,k)}
print("words dealt among paragraphs: mean %.3f, first of 50 %.1f%% (chance .5 and 2%%)"%(perlang(rankmats(S),idp).mean(),100*first(S)))
