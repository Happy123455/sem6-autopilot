# popcheck.py framesdir fps : frames that differ from both neighbours while the neighbours agree (one-frame glitches)
import sys,glob,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
d,fps=sys.argv[1],float(sys.argv[2]); fs=sorted(glob.glob(d+'/*.jpg'))
def rd(p):
    a=Image.open(p); a.draft('RGB',(240,135)); return np.asarray(a.convert('RGB').resize((96,54),Image.BILINEAR),np.float32)/255
with ThreadPoolExecutor(6) as ex: F=np.stack(list(ex.map(rd,fs)))
print(F.shape)
R=[]
for i in range(1,len(F)-1):
    a,b,c=F[i-1],F[i],F[i+1]; far=np.abs(b-(a+c)/2).mean(2); near=np.abs(a-c).mean(2); m=(far>.12)&(near<.04); s=m.mean()
    if s>.012: R.append((round(i/fps,2),round(float(s),3)))
print(len(R),'suspects'); print(R)
