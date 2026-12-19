# fit beats to drum hits window by window; print tempo, phase and where downbeats fall
import json,numpy as np
d=json.load(open('drums.json')); K=np.array([x for x in d['kick'] if x[1]>.4]); S=np.array([x for x in d['snare'] if x[1]>.4])
H=np.array(sorted([tuple(x) for x in K]+[tuple(x) for x in S]))
def fit(t0,t1,lo=60/107,hi=60/100):
    h=H[(H[:,0]>=t0)&(H[:,0]<t1)]
    if len(h)<4: return None
    best=(0,0,0)
    for P in np.arange(lo,hi,.0001):
        z=(np.exp(2j*np.pi*(h[:,0]-t0)/P)*h[:,1]).sum()/h[:,1].sum()
        if abs(z)>best[0]: best=(abs(z),P,(np.angle(z)/(2*np.pi)*P)%P)
    return best,len(h)
for t0 in range(0,250,8):
    r=fit(t0,t0+16)
    if r: (q,P,ph),n=r; print(f"{t0:4d} n={n:3d} r={q:.2f} bpm={60/P:.2f} first beat {t0+ph:.3f}")
