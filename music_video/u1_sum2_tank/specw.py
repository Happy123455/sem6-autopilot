# picture of the isolated voice with the caption word times drawn on it: specw.py name a-b,c-d [stem]
import json,sys,glob,os,numpy as np,soundfile as sf,librosa
from PIL import Image,ImageDraw,ImageFont
d=json.load(open('src/data.json'))['lines']; stem=sys.argv[3] if len(sys.argv)>3 else 'vocals'; v=[f for f in [f'stems/htdemucs/{stem}.wav']+glob.glob(f'stems/htdemucs/*/{stem}.wav') if os.path.exists(f)][0]; x,sr=sf.read(v); x=x.mean(1) if x.ndim>1 else x
R=[tuple(map(float,a.split('-'))) for a in sys.argv[2].split(',')]; W,H=1950,300; im=Image.new('RGB',(W,H*len(R)),'black'); f=ImageFont.truetype('fonts/DelaFull.ttf',17); f2=ImageFont.truetype('fonts/DelaFull.ttf',11)
for i,(p,q) in enumerate(R):
    s=x[int(p*sr):int(q*sr)]; S=librosa.power_to_db(librosa.feature.melspectrogram(y=s,sr=sr,n_fft=1024,hop_length=96,n_mels=90,fmax=10000),ref=np.max,top_db=50); a=((S+50)/50*255).clip(0,255).astype(np.uint8)[::-1]; g=Image.fromarray(a).resize((W,H-24),Image.BILINEAR); g=Image.merge('RGB',(g,g.point(lambda z:int(z*z/255)),g.point(lambda z:int(90*np.sin(z/255*3.14))))); im.paste(g,(0,i*H)); D=ImageDraw.Draw(im)
    X=lambda t:(t-p)/(q-p)*W
    for k in np.arange(np.ceil(p*10)/10,q,.1): D.line([(X(k),i*H+H-24),(X(k),i*H+H-14)],fill='#fff'); D.text((X(k)-10,i*H+H-14),f'{k:.1f}',font=f2,fill='#fff')
    for l in d:
        for w in l['w']:
            if p<=w['s']<=q: D.line([(X(w['s']),i*H),(X(w['s']),i*H+H-24)],fill='#0f0',width=3); D.text((X(w['s'])+4,i*H+2),w['w'],font=f,fill='#0f0',stroke_width=3,stroke_fill='black')
im.save(f'sheets/{sys.argv[1]}.jpg',quality=90)
