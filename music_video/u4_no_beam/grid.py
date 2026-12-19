import json,numpy as np
d=json.load(open('drums.json')); h=np.array(sorted([x for x in d['kick'] if x[1]>.45]+[x for x in d['snare'] if x[1]>.45]))
def fit(t0,t1,lo,hi):
    H=h[(h[:,0]>=t0)&(h[:,0]<t1)]; best=(0,0,0)
    for P in np.arange(lo,hi,.00005):
        z=(np.exp(2j*np.pi*(H[:,0]-t0)/P)*H[:,1]).sum()/max(1e-9,H[:,1].sum())
        if abs(z)>best[0]: best=(abs(z),P,(np.angle(z)/(2*np.pi)*P)%P)
    return best,len(H)
for t0 in range(0,222,6):
    (r,P,ph),n=fit(t0,t0+12,60/142,60/118)
    (r2,P2,ph2),n=fit(t0,t0+12,30/142,30/118)
    print(f"{t0:4d}-{t0+12:4d} n={n:3d} r={r:.2f} bpm={60/P if P else 0:.2f} first={t0+ph:.3f} | 8th r={r2:.2f} bpm={30/P2 if P2 else 0:.2f}")
