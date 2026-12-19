# words.json (aligner) + hand checks on the spectrogram + chorus pattern -> src/data.json ; beats snapped to drum hits -> song.js
import json,numpy as np,soundfile as sf,re,os
W=json.load(open('words.json')); d=json.load(open('drums.json')); B0=np.load('b0.npy')
# ---- beats: snap to the drum stem where there is a clear hit, then a light local smoothing
hh=np.array(sorted([x for x in d['kick'] if x[1]>.45]+[x for x in d['snare'] if x[1]>.45])); H=hh[:,0]; tgt=[];wt=[]
for b in B0:
    c=H[np.abs(H-b)<.045]; tgt.append(c.mean() if len(c) else b); wt.append(1. if len(c) else .08)
tgt=np.array(tgt);wt=np.array(wt);B=tgt.copy()
for i in range(len(B)):
    a,e=max(0,i-5),min(len(B),i+6); x=np.arange(a,e)-i; w=wt[a:e]*np.exp(-(x/3.2)**2); p=np.polyfit(x,tgt[a:e],1,w=np.sqrt(w)); B[i]=p[1]
err=np.array([np.min(np.abs(H-b)) for b,w in zip(B,wt) if w==1]); print('beat->hit median %.1f ms, 90%% %.1f ms'%(1000*np.median(err),1000*np.percentile(err,90)),len(B))
bt=lambda x: float(np.interp(x,np.arange(len(B)),B)); bi=lambda t: float(np.interp(t,B,np.arange(len(B))))
L=[dict(sec=l['sec'],t=l['t'],w=[dict(q) for q in l['w']]) for l in W]
def line(s,sec=None): return next(l for l in L if l['t'].startswith(s) and (sec is None or l['sec']==sec))
def setw(l,i,s,e=None): l['w'][i]['s']=round(s,3); l['w'][i]['e']=round(e if e else max(l['w'][i]['e'],s+.12),3)
# ---- choruses: one rhythm, three times (beats from the chorus downbeat, median of the three)
cs=[('c1',115),('c2',211),('c3',359)]; moved=0
for k in range(8):
    ls=[[l for l in L if l['sec']==s][k] for s,_ in cs]; use=[0,1] if k==6 else [0,1,2]
    for j in range(len(ls[0]['w'])):
        p=float(np.median([bi(ls[u]['w'][j]['s'])-cs[u][1] for u in use]))
        for u in use:
            t=bt(cs[u][1]+p)
            if abs(ls[u]['w'][j]['s']-t)>.07: ls[u]['w'][j]['s']=round(t,3); moved+=1
print('chorus words moved to the shared rhythm:',moved)
# ---- hand fixes read off the spectrogram
l=line('Red corner'); setw(l,2,13.21,13.85)
l=line('Get ready'); setw(l,3,19.95,20.7)
l=line('Times K-one'); setw(l,1,33.77,34.14)
l=line('K-two!'); [setw(l,i,*q) for i,q in enumerate([(40.61,41.08),(41.18,41.4),(41.42,41.58),(41.6,41.8),(41.82,42.1),(42.12,42.32)])]
l=line('Round three'); setw(l,1,179.08,179.45)
l=line('Leg! Eighty'); setw(l,0,180.08,180.32); l['w'].pop(); l['t']=l['t'].replace(' Ow!','')
l=line('Neck! Six'); setw(l,0,182.94,183.15); setw(l,1,183.2,183.6); l['w'].pop(); l['t']=l['t'].replace(' Ow!','')
l=line('Head! Fifty'); l['w'].pop(); l['t']=l['t'].replace(' Ow!','')
for s,e in((182.40,182.86),(184.76,185.06),(187.02,187.36)): L.append(dict(sec='bd',t='Ow!',w=[dict(w='Ow!',s=s,e=e,p=.9)]))
l=line('Twenty-two','bd'); setw(l,1,201.0,201.8)
l=line('Twenty-two','c3'); [setw(l,i,*q) for i,q in enumerate([(222.34,222.88),(222.9,223.5),(223.56,223.84),(223.86,224.26),(224.28,224.46),(224.48,224.74)])]
l=line('...My'); setw(l,0,245.6,246.1); setw(l,1,246.12,249.7)
l=line('Booooo'); l['w'][0]['e']=18.9
l=line('Leave a motor'); l['w'][-1]['e']=178.5
l=line('Twenty-two','bd'); l['w'][-1]['e']=206.6
# ---- who sings it: A announcer, W wind, T tank, C crowd, X examiner, D deep slow-motion voice
def who(i,l,j):
    s,t,w=l['sec'],l['t'],l['w'][j]['w']; pre=' '.join(q['w'] for q in l['w'][:j+1])
    if s=='in': return 'C' if re.match(r'Big|Boo|Ding',t) else 'A'
    if s=='v1': return 'C' if (t.startswith('K-two') and j in(1,2)) or (t.startswith('K-three') and j in(1,2)) or (t.startswith('Your hill') and j in(5,6)) else 'W'
    if s=='p1':
        if t.startswith('Hill or'): return 'C' if j==4 else 'T'
        if t.startswith('Upwind'): return 'C' if j==3 else 'T'
        if t.startswith('Hill height') or t.startswith('Off'): return 'C' if j>=len(l['w'])-2 else 'T'
        if t.startswith('K-three'): return 'D'
        return 'T'
    if s in('c1','c2','c3'):
        if w in('Pressure!','Force!'): return 'C'
        if w=='OVERTURNING!' or w=='...moment!': return 'D' if s!='c3' else 'T'
        return 'T'
    if s=='v2': return 'C' if t.startswith('Round') or pre.endswith("That's") or w in('wrong!','Sixty-eight!','Fourteen!','Forty!','Five!') and True else 'T'
    if s=='p2':
        if t.startswith('Shape'): return 'C' if j>=5 else 'T'
        if t.startswith('Twenty'): return 'C' if j>=6 else 'T'
        if t.startswith('Table'): return 'C' if j>=7 else 'T'
        if t.startswith('Safe'): return 'C' if j>=3 else 'T'
        return 'T'
    if s=='bd':
        if t.startswith('Round'): return 'C'
        if t=='Ow!': return 'W'
        if re.match(r'(Leg|Neck|Head)!',t): return 'A'
        if t.startswith('Hat'): return 'A' if j<4 else 'T'
        return 'T'
    if s=='o':
        if t.startswith('The question'): return 'X'
        if t.startswith('...My'): return 'T'
        if t.startswith('So'): return 'A'
        return 'A' if j==0 or (t.startswith('Which') and j==1) else 'C'
    return 'T'
L.sort(key=lambda l:l['w'][0]['s'])
for i,l in enumerate(L):
    for j in range(len(l['w'])): l['w'][j]['v']=who(i,l,j)
    if l['t'].startswith('Ten by four'): 
        for q in l['w']: q['v']='T' if q['w']!='Forty!' else 'C'
for l in L:
    for q,n in zip(l['w'],l['w'][1:]):
        assert n['s']>=q['s']-.001,(l['t'],q,n); q['e']=round(min(max(q['e'],q['s']+.08),max(n['s'],q['s']+.05)),3)
    l['s']=l['w'][0]['s']; l['e']=l['w'][-1]['e']
# ---- loudness curves at 30 per second
env={}
for n in('vocals','bass','drums','other'):
    x,sr=sf.read(f'stems/htdemucs/song/{n}.wav',dtype='float32'); x=x.mean(1); h=sr//30
    e=np.array([np.sqrt((x[i*h:(i+1)*h]**2).mean()) for i in range(len(x)//h)]); e=np.clip(e/np.percentile(e,97),0,1.2); env[n]=[round(float(v),2) for v in e]
json.dump(dict(env=env,lines=L,kick=[x for x in d['kick'] if x[1]>.3],snare=[x for x in d['snare'] if x[1]>.3]),open('src/data.json','w'))
if not os.path.exists('song.orig.js'): open('song.orig.js','w').write(open('song.js').read())
S=json.loads(open('song.orig.js').read().split('=',1)[1].rstrip().rstrip(';')); S['beats']=[round(float(x),3) for x in B]; S['downbeats']=[round(float(x),3) for x in B[3::4]]; S['duration']=251.2
open('song.js','w').write('window.SONG = '+json.dumps(S)+';'); np.save('beats.npy',B)
for i,l in enumerate(L): print(f"{i:2d} {l['s']:7.2f}-{l['e']:7.2f} [{l['sec']}]",' '.join(f"{q['w']}@{q['s']:.2f}{q['v'].lower()}" for q in l['w']))
print('bars:',' '.join(f'{k}:{bt(k):.2f}' for k in range(27,432,4)))
