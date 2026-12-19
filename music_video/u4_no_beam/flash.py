# photosensitivity check: opposing luminance swings >=10% of full white over >=25% of the picture; more than 3 flashes in any second is a fail
import subprocess,sys,numpy as np
v=sys.argv[1]; fps=float(sys.argv[2]); p=subprocess.Popen(['ffmpeg','-v','error','-i',v,'-vf','scale=96:54,format=gray','-f','rawvideo','-'],stdout=subprocess.PIPE); F=[]
while True:
    b=p.stdout.read(96*54)
    if len(b)<96*54: break
    F.append(np.frombuffer(b,np.uint8).astype(np.float32))
F=np.array(F)/255; L=F**2.2; n=len(L); ext=np.zeros(n)  # relative luminance
last=L[0].copy(); dirn=np.zeros(L.shape[1]); hi=L[0].copy(); lo=L[0].copy(); trans=[]
for i in range(1,n):
    x=L[i]; hi=np.maximum(hi,x); lo=np.minimum(lo,x)
    up=(x-lo>=.1)&(lo<.8)&(dirn<=0); dn=(hi-x>=.1)&(x<.8)&(dirn>=0)
    a,b=up.mean(),dn.mean()
    if up.any(): dirn[up]=1; hi[up]=x[up]; lo[up]=x[up]
    if dn.any(): dirn[dn]=-1; hi[dn]=x[dn]; lo[dn]=x[dn]
    if a>=.25: trans.append((i/fps,1,a))
    if b>=.25: trans.append((i/fps,-1,b))
T=[t for t,_,_ in trans]; bad=[]
for t in T:
    c=sum(1 for u in T if t<=u<t+1)
    if c>6: bad.append((round(t,2),c))
print('big swings',len(T)); print('windows over 3 flashes/s (more than 6 swings):',bad[:60])
