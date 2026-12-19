# beat tracking by dynamic programming on drums+mix onsets, with a slowly rising tempo prior
import librosa,numpy as np,json,soundfile as sf
H=256; sr=44100
def load(n): y,_=librosa.load(f'stems/htdemucs/song/{n}.wav',sr=sr,mono=True); return y
dr,ba,ot,vo=[load(n) for n in('drums','bass','other','vocals')]
def ons(y,lo=0,hi=20000):
    S=np.abs(librosa.stft(y,n_fft=1024,hop_length=H)); f=librosa.fft_frequencies(sr=sr,n_fft=1024); S=S[(f>=lo)&(f<hi)]
    L=np.log1p(40*S); d=np.maximum(0,np.diff(L,axis=1,prepend=L[:,:1])).mean(0); return d
o=1.0*ons(dr)/np.percentile(ons(dr),99.5)+.35*ons(ba,30,400)/np.percentile(ons(ba,30,400),99.5)+.45*ons(ot)/np.percentile(ons(ot),99.5)+.12*ons(vo)/np.percentile(ons(vo),99.5)
o=np.convolve(o,np.hanning(5)/np.hanning(5).sum(),'same'); N=len(o); T=np.arange(N)*H/sr
bpm=np.interp(T,[0,18,30,42,54,66,78,90,102,114,126,138,150,170,186,198,210,222],[125,125.1,125.7,126,126.6,128,128.3,128.3,128.7,129.2,129.8,130,130,130,130.7,131.1,131.1,130.3])
P=60/bpm*sr/H
sc=np.full(N,-1e9); bk=np.full(N,-1); al=400.
for i in range(N):
    p=P[i]; lo=int(i-1.25*p); hi=int(i-.8*p)
    best=0.;b=-1
    if hi>0:
        j=np.arange(max(0,lo),hi+1); v=sc[j]-al*np.log((i-j)/p)**2; m=int(np.argmax(v)); best=v[m]; b=j[m]
    if i<p*1.5 and best<0: best=0.;b=-1
    sc[i]=o[i]+max(best,0.); bk[i]=b if best>0 else -1
i=int(np.argmax(sc[-int(P[-1]*3):])+N-int(P[-1]*3)); B=[]
while i>=0: B.append(i*H/sr); i=bk[i]
B=np.array(B[::-1]); print(len(B),B[:4],B[-4:])
d=json.load(open('drums.json')); hh=np.array(sorted([x[0] for x in d['kick']+d['snare'] if x[1]>.45]))
e=np.array([hh[np.argmin(abs(hh-b))]-b for b in B]); ok=abs(e)<.045
print('hits near beats',ok.sum(),'median err ms',1000*np.median(e[ok]))
np.save('b0.npy',B)
def near(A,t,w): 
    c=[x for x in A if abs(x[0]-t)<w]; return max([x[1] for x in c],default=0)
for sec in range(0,len(B),16):
    row=B[sec:sec+16]; print(f"{sec:3d} {row[0]:7.2f} ",' '.join(('K' if near(d['kick'],t,.05)>.45 else '.')+('S' if near(d['snare'],t,.05)>.45 else '.')+('/' )+('k' if near(d['kick'],t+.233,.05)>.45 else '.')+('s' if near(d['snare'],t+.233,.05)>.45 else '.') for t in row))
