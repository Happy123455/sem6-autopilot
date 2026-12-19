# independent check: does each caption word light up when the singer starts it? uses the isolated vocal's onsets
import json,numpy as np,soundfile as sf,sys
d=json.load(open('src/data.json')); L=d['lines']
import glob
v=[f for f in glob.glob('stems/htdemucs/*/vocals*')][0]; x,sr=sf.read(v); x=x.mean(1) if x.ndim>1 else x
import librosa
S=np.abs(librosa.stft(x,n_fft=1024,hop_length=220)); f=librosa.fft_frequencies(sr=sr,n_fft=1024); m=librosa.power_to_db(librosa.feature.melspectrogram(S=S**2,sr=sr,n_mels=40,fmax=9000),ref=np.max,top_db=60); fl=np.maximum(0,np.diff(m,axis=1)).mean(0); fl=np.concatenate([[0],fl]); hop=220/sr
pk=librosa.util.peak_pick(fl,pre_max=4,post_max=4,pre_avg=12,post_avg=12,delta=.35,wait=4); T=pk*hop
R=[]; far=[]
for i,l in enumerate(L):
    for w in l['w']:
        k=np.argmin(np.abs(T-w['s'])); e=(w['s']-T[k])*1000; R.append(e)
        if abs(e)>90: far.append((i,w['w'],round(w['s'],2),round(e)))
R=np.array(R); print('words',len(R),'onsets',len(T),'median error ms',round(np.median(R)),'abs median',round(np.median(np.abs(R))),'within 60 ms: %.0f%%'%(100*np.mean(np.abs(R)<60)),'within 90: %.0f%%'%(100*np.mean(np.abs(R)<90))); print(far)
rng=np.random.default_rng(1); q=[np.min(np.abs(T-t)) *1000 for t in rng.uniform(16,200,4000)]; print('for comparison, random times: median %.0f ms, within 60: %.0f%%'%(np.median(q),100*np.mean(np.array(q)<60)))
