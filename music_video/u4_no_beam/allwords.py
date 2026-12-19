# the whole vocal as a strip chart: green = caption word, orange ticks = measured voice onsets
import json,glob,os,numpy as np,soundfile as sf,librosa
from PIL import Image,ImageDraw,ImageFont
d=json.load(open('src/data.json'))['lines']; v=[f for f in ['stems/htdemucs/vocals.wav']+glob.glob('stems/htdemucs/*/vocals.wav') if os.path.exists(f)][0]; x,sr=sf.read(v); x=x.mean(1) if x.ndim>1 else x
hop=110; M=librosa.power_to_db(librosa.feature.melspectrogram(y=x,sr=sr,n_fft=1024,hop_length=hop,n_mels=72,fmin=80,fmax=9000),ref=1.0,top_db=None); k=6; fl=np.maximum(0,M[:,k:]-M[:,:-k]); 
m2=np.maximum(M,M.max()-58); f2=np.maximum(0,m2[:,k:]-m2[:,:-k]).mean(0); f2=np.concatenate([np.zeros(k),f2]); pk=[i for i in range(8,len(f2)-8) if f2[i]==f2[i-8:i+9].max() and f2[i]>3]; ON=[(i*hop/sr-.010,f2[i]) for i in pk]
W=sorted([(w['s'],w['w'],i,j) for i,l in enumerate(d) for j,w in enumerate(l['w'])]); SEG=[]; a=None; L=3.3
t=W[0][0]-.15
while t<W[-1][0]+.4:
    SEG.append((t,t+L)); nx=[w for w in W if w[0]>=t+L-.12]
    if not nx: break
    t=nx[0][0]-.28 if nx[0][0]-.28>t+L-.5 else t+L-.4
H=186; PW=1950; per=10; f=ImageFont.truetype('fonts/DelaFull.ttf',15); fs=ImageFont.truetype('fonts/DelaFull.ttf',10)
for q in range(0,len(SEG),per):
    part=SEG[q:q+per]; im=Image.new('RGB',(PW,H*len(part)),'black'); D=ImageDraw.Draw(im)
    for r,(p,e) in enumerate(part):
        s=M[:,int(p*sr/hop):int(e*sr/hop)]; a=((s-s.max()+46)/46*255).clip(0,255).astype(np.uint8)[::-1]; g=Image.fromarray(a).resize((PW,H-16),Image.BILINEAR); im.paste(Image.merge('RGB',(g,g.point(lambda z:int(z*z/255)),g.point(lambda z:int(90*np.sin(z/255*3.14))))),(0,r*H)); X=lambda t:(t-p)/(e-p)*PW
        for z in np.arange(np.ceil(p*10)/10,e,.1): D.line([(X(z),r*H+H-16),(X(z),r*H+H-11)],fill='#fff'); D.text((X(z)-9,r*H+H-12),f'{z:.1f}',font=fs,fill='#bbb')
        for z,s0 in ON:
            if p<=z<=e: D.line([(X(z),r*H+H-16),(X(z),r*H+H-16-min(60,5*s0))],fill='#ff8a1f',width=3)
        for t0,w,i,j in W:
            if p<=t0<=e: D.line([(X(t0),r*H),(X(t0),r*H+H-16)],fill='#0f0',width=2); D.text((X(t0)+3,r*H+1),f'{w}',font=f,fill='#0f0',stroke_width=3,stroke_fill='black'); D.text((X(t0)+3,r*H+19),f'{i}.{j}',font=fs,fill='#7ff',stroke_width=2,stroke_fill='black')
    im.save(f'sheets/aw{q//per+1}.jpg',quality=90); print('aw',q//per+1,im.size,round(part[0][0],1),round(part[-1][1],1))
