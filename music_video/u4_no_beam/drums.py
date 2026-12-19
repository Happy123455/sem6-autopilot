import librosa,numpy as np,json
y,sr=librosa.load('stems/htdemucs/song/drums.wav',sr=44100,mono=True)
H=256
S=np.abs(librosa.stft(y,n_fft=2048,hop_length=H)); f=librosa.fft_frequencies(sr=sr,n_fft=2048)
def band(lo,hi):
    e=np.log1p(60*S[(f>=lo)&(f<hi)].mean(0)); d=np.maximum(0,np.diff(e,prepend=e[0])); return e,d
out={}
for n,(lo,hi,dl) in dict(kick=(35,110,.18),snare=(1500,6000,.22),hat=(8000,16000,.2)).items():
    e,d=band(lo,hi); d=d/np.percentile(d,99.7)
    pk=librosa.util.peak_pick(d,pre_max=6,post_max=6,pre_avg=30,post_avg=30,delta=dl,wait=int(.11*sr/H))
    out[n]=[(round(float(p*H/sr),3),round(float(min(1.5,d[p])),2)) for p in pk]
    print(n,len(pk))
k=np.array([x[0] for x in out['kick']]);s=np.array([x[0] for x in out['snare']])
o=librosa.onset.onset_strength(y=y,sr=sr,hop_length=H)
ac=librosa.autocorrelate(o[int(105*sr/H):int(150*sr/H)],max_size=int(3*sr/H)); ac/=ac[0]
for bpm in (75,78,100,104,139,150,156,208): 
    l=60/bpm*sr/H; i=int(l); print(bpm,round(float(ac[i-2:i+4].max()),3))
pk=librosa.util.peak_pick(ac,pre_max=20,post_max=20,pre_avg=20,post_avg=20,delta=.02,wait=10); print([(round(60/(p*H/sr),1),round(float(ac[p]),2)) for p in pk if p>20])
print('kick 108-116',[x for x in out['kick'] if 108<x[0]<116]); print('snare',[x for x in out['snare'] if 108<x[0]<116])
json.dump(out,open('drums.json','w'))
