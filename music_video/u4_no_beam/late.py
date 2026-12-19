# find caption words whose mark sits on a weak spot while a strong, unclaimed voice onset is 70-260 ms away
import json,re,glob,os,numpy as np,soundfile as sf,librosa
d=json.load(open('src/data.json'))['lines']; v=[f for f in ['stems/htdemucs/vocals.wav']+glob.glob('stems/htdemucs/*/vocals.wav') if os.path.exists(f)][0]; x,sr=sf.read(v); x=x.mean(1) if x.ndim>1 else x
hop=220; m=librosa.power_to_db(librosa.feature.melspectrogram(y=x,sr=sr,n_fft=1024,hop_length=hop,n_mels=60,fmin=80,fmax=9000),ref=np.max,top_db=58); k=3; fl=np.maximum(0,m[:,k:]-m[:,:-k]).mean(0); fl=np.concatenate([np.zeros(k),fl]); T=np.arange(len(fl))*hop/sr-.010
pk=[i for i in range(4,len(fl)-4) if fl[i]==fl[i-4:i+5].max() and fl[i]>2.2]; P=[(T[i],fl[i]) for i in pk]
syl=lambda w: max(1,len(re.findall(r'[aeiouy]+',re.sub(r'e$','',re.sub(r'[^a-z]','',w.lower())))))
W=[(w['s'],w['w'],i) for i,l in enumerate(d) for w in l['w']]; W.sort(); S=lambda t,r=.05: max([p[1] for p in P if abs(p[0]-t)<=r]+[0]); out=[]
for n,(t,w,i) in enumerate(W):
    pt,pw=(W[n-1][0],W[n-1][1]) if n else (0,'x'); nt=W[n+1][0] if n+1<len(W) else 1e9; own=S(t)
    for a,s in P:
        if a<t-.07 and a>max(pt+.07+.14*(syl(pw)-1),t-.26) and s>max(3.2,1.7*own): out.append((i,w,round(t,2),f'{(a-t)*1000:+.0f}',round(own,1),round(s,1),'prev:'+pw))
        if a>t+.07 and a<min(nt-.07,t+.26) and syl(w)==1 and s>max(3.6,2.6*own): out.append((i,w,round(t,2),f'{(a-t)*1000:+.0f}',round(own,1),round(s,1),'next'))
print(len(out)); [print(o) for o in out]
