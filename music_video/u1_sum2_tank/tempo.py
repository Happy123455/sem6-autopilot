# tempo map: local autocorrelation of drum+mix onsets, every 6 s
import librosa,numpy as np,json
H=256; sr=44100
def load(n): y,_=librosa.load(f'stems/htdemucs/song/{n}.wav',sr=sr,mono=True); return y
dr,ba,ot=[load(n) for n in('drums','bass','other')]
def ons(y): return librosa.onset.onset_strength(y=y,sr=sr,hop_length=H)
o=ons(dr)/np.percentile(ons(dr),99)+.4*ons(ot)/np.percentile(ons(ot),99)+.3*ons(ba)/np.percentile(ons(ba),99)
fr=sr/H; N=len(o); print('dur',N/fr)
for t0 in range(0,int(N/fr)-6,8):
    s=o[int(t0*fr):int((t0+14)*fr)]; s=s-s.mean(); ac=librosa.autocorrelate(s,max_size=int(2.2*fr)); ac/=ac[0]+1e-9
    L=np.arange(len(ac))/fr; best=[]
    for bpm in np.arange(60,190,.5):
        l=60/bpm; v=sum(w*np.interp(l*k,L,ac) for k,w in ((1,1.),(2,.7),(.5,.4))) if l*2<2.1 else np.interp(l,L,ac)*1.6; best.append((v,bpm))
    best.sort(reverse=True); pick=[]
    for v,b in best:
        if all(abs(b-q)>4 for _,q in pick): pick.append((v,b))
        if len(pick)==4: break
    r=[float(np.sqrt((x[int(t0*sr):int((t0+8)*sr)]**2).mean())) for x in (dr,ba,ot)]
    print(f"{t0:4d} ",' '.join(f"{b:6.1f}({v:.2f})" for v,b in pick),' drums %.3f bass %.3f other %.3f'%tuple(r))
