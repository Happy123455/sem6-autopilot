# words.json (aligner) + hand checks on the spectrogram + chorus pattern -> src/data.json ; beats snapped to drum hits -> song.js
import json,numpy as np,soundfile as sf,re
W=json.load(open('words.json')); d=json.load(open('drums.json')); B0=np.load('b0.npy')
# ---- beats: snap to the drum stem where there is a clear hit, then a light local smoothing
hh=np.array(sorted([x for x in d['kick'] if x[1]>.45]+[x for x in d['snare'] if x[1]>.45])); H=hh[:,0]
tgt=[];wt=[]
for b in B0:
    c=H[np.abs(H-b)<.045]
    tgt.append(c.mean() if len(c) else b); wt.append(1. if len(c) else .08)
tgt=np.array(tgt);wt=np.array(wt);B=tgt.copy()
for i in range(len(B)):
    a,e=max(0,i-5),min(len(B),i+6); x=np.arange(a,e)-i; w=wt[a:e]*np.exp(-(x/3.2)**2); p=np.polyfit(x,tgt[a:e],1,w=np.sqrt(w)); B[i]=p[1]
err=np.array([np.min(np.abs(H-b)) for b,w in zip(B,wt) if w==1]); print('beat->hit median %.1f ms, 90%% %.1f ms'%(1000*np.median(err),1000*np.percentile(err,90)), len(B))
bt=lambda x: float(np.interp(x,np.arange(len(B)),B)); bi=lambda t: float(np.interp(t,B,np.arange(len(B))))
L=[dict(sec=l['sec'],t=l['t'],w=[dict(q) for q in l['w']]) for l in W]
def line(s): return next(l for l in L if l['t'].startswith(s))
def setw(l,i,s,e=None): l['w'][i]['s']=round(s,3); l['w'][i].update(e=round(e,3) if e else max(l['w'][i]['e'],round(s+.12,3)))
# ---- choruses: one rhythm, three times (beats from the chorus downbeat)
PAT=[[0,1,2,3,3.9,4.42,5.55,6.3,6.87],[8.3,9.7,10.4,10.9,12,13.1,14.28,14.97],[15.46,16.03,16.55,17.05,17.45,18,18.6,19,19.43,19.76,20],[20.4,21,21.62,21.95,22.47,22.97,23.48,24],[24.5,25,26,27,28.5,30.1,30.5],[32,32.57,32.8,33.77,34.95,36.6,37.42,38.1,38.68,39]]
PAT3=[24.5,25,26,27,28,28.35,29.46,30.16,30.95]
moved=0
for sec,base in (('c1',136),('c2',260),('c3',388)):
    ls=[l for l in L if l['sec']==sec]
    for k,l in enumerate(ls):
        pat=PAT3 if (sec=='c3' and k==4) else PAT[k]; assert len(pat)==len(l['w']),(sec,k,len(pat),len(l['w']))
        for w,p in zip(l['w'],pat):
            t=bt(base+p)
            if abs(w['s']-t)>.12: w['s']=round(t,3); moved+=1
    # ends follow the next start
print('chorus words moved to the shared rhythm:',moved)
# ---- hand fixes read off the spectrogram
l=line("He's always"); setw(l,0,5.95); setw(l,1,6.4); setw(l,2,6.86)
l=line('Beam, you hang'); ow=l['w'].pop(); l['t']=l['t'].replace(' Ow!',''); setw(l,8,18.56,18.92)
L.insert(L.index(l)+1,dict(sec='v1',t='Ow!',w=[dict(w='Ow!',s=18.97,e=19.36,p=.9)]))
l=line('Case closed'); setw(l,0,99.17,99.44); setw(l,1,99.47,100.02)
l=line("Direct Design's"); l['t']='Direct, '+l['t']; l['w'].insert(0,dict(w='Direct,',s=100.25,e=100.62,p=.9))
l=line('Three spans each way! Long'); l['t']+=' Two!'; l['w'][-1].update(s=107.42,e=107.74); l['w'].append(dict(w='Two!',s=107.86,e=108.22,p=.9))
l=line('Live load over'); L.insert(L.index(l)+1,dict(sec='p2',t='Bye!',w=[dict(w='Bye!',s=115.38,e=115.78,p=.9)]))
l=line('Evening'); setw(l,0,160.42)
l=line('Wind from'); L.insert(L.index(l)+1,dict(sec='br',t='Ooooh!',w=[dict(w='Ooooh!',s=166.86,e=167.58,p=.9)]))
a,b=line('Dee by two from'),line('draw the box'); setw(a,4,170.02,170.13); setw(a,5,170.15,170.4); a['t']+=' draw the box tight!'; setw(b,0,170.42,170.5); setw(b,3,170.88,171.06); a['w']+=b['w']; L.remove(b)
l=line('Past one point'); l['w'][-1]['e']=181.9
l=line('Punching line'); setw(l,6,210.9,211.42)
for l in L:
    for q,n in zip(l['w'],l['w'][1:]): q['e']=min(max(q['e'],q['s']+.08),n['s']) if n['s']>q['s'] else q['s']+.05
    l['s']=l['w'][0]['s']; l['e']=l['w'][-1]['e']
    for q,n in zip(l['w'],l['w'][1:]): assert n['s']>=q['s'],(l['t'],q,n)
for sec in('c1','c2'): [x for x in L if x['sec']==sec][-1]['w'][-1]['e']=83.75 if sec=='c1' else 141.3; 
L.sort(key=lambda l:l['s'])
cr=[i for i,l in enumerate(L)]
# ---- loudness curves at 30 per second
env={}
for n in('vocals','bass','drums','other'):
    x,sr=sf.read(f'stems/htdemucs/song/{n}.wav',dtype='float32'); x=x.mean(1); h=sr//30
    e=np.array([np.sqrt((x[i*h:(i+1)*h]**2).mean()) for i in range(len(x)//h)]); e=np.clip(e/np.percentile(e,97),0,1.2); env[n]=[round(float(v),2) for v in e]
json.dump(dict(env=env,lines=L,kick=[x for x in d['kick'] if x[1]>.3],snare=[x for x in d['snare'] if x[1]>.3]),open('src/data.json','w'))
S=json.loads(open('song.js').read().split('=',1)[1].rstrip().rstrip(';')) if not __import__('os').path.exists('song.orig.js') else json.loads(open('song.orig.js').read().split('=',1)[1].rstrip().rstrip(';'))
if not __import__('os').path.exists('song.orig.js'): open('song.orig.js','w').write(open('song.js').read())
S['beats']=[round(float(x),3) for x in B]; S['downbeats']=[round(float(x),3) for x in B[::4]]; S['duration']=227.23
open('song.js','w').write('window.SONG = '+json.dumps(S)+';'); np.save('beats.npy',B)
for i,l in enumerate(L): print(f"{i:2d} {l['s']:7.2f}-{l['e']:7.2f} [{l['sec']}]",' '.join(f"{q['w']}@{q['s']:.2f}" for q in l['w']))
print('section beats:',{n:round(bt(n),2) for n in(8,16,24,25,26,27,28,29,30,31,32,94,96,100,136,176,177,178,211,212,260,300,308,310,312,314,352,360,380,384,388,424,428,430,448,464,468,470,472,474,476)})
