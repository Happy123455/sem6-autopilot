# every sung word -> start/end, by forced alignment of the known lyrics on the vocal stem
import torch,torchaudio,soundfile as sf,re,json,numpy as np
from torchaudio.pipelines import MMS_FA as B
x,sr=sf.read('stems/htdemucs/song/v16.wav',dtype='float32'); x=torch.tensor(x)
# (start, end, text): line windows from the transcription, a little loose
L=[l.rstrip('\n').split('|') for l in open('lines.txt') if l.strip()]
D=B.get_dict(star=None); model=B.get_model(with_star=False).eval()
NUM={'45':'fortyfive'}
out=[]
blocks={}
for a,b,sec,txt in L: blocks.setdefault((float(a),float(b)),[]).append((sec,txt))
for (a,b),ls in blocks.items():
    seg=x[int(a*16000):int(b*16000)][None]
    with torch.inference_mode(): em,_=model(seg)
    words=[(li,w) for li,(sec,t) in enumerate(ls) for w in t.split()]
    cl=[re.sub(r"[^a-z']","",w.lower()) for _,w in words]
    toks=[[D[c] for c in w if c in D] for w in cl]
    flat=torch.tensor([[c for t in toks for c in t]],dtype=torch.int32)
    al,sc=torchaudio.functional.forced_align(em,flat,blank=0)
    sp=torchaudio.functional.merge_tokens(al[0],sc[0].exp()); r=seg.shape[1]/em.shape[1]/16000
    i=0; res=[[] for _ in ls]
    for (li,w),t in zip(words,toks):
        s=sp[i:i+len(t)]; i+=len(t)
        res[li].append(dict(w=w,s=round(a+s[0].start*r,3),e=round(a+s[-1].end*r,3),p=round(float(np.mean([q.score for q in s])),2)))
    for (sec,t),ws in zip(ls,res): out.append(dict(sec=sec,t=t,s=ws[0]['s'],e=ws[-1]['e'],w=ws))
json.dump(out,open('words.json','w'),indent=0)
for o in out: print(f"{o['s']:7.2f}-{o['e']:7.2f} {np.mean([w['p'] for w in o['w']]):.2f} [{o['sec']}]",' '.join(f"{w['w']}@{w['s']:.2f}" for w in o['w']))
