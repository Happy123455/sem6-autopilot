# spectrogram strips of voice / drums / other, with word marks: spec.py name a-b,c-d
import json,sys,numpy as np,soundfile as sf,librosa
from PIL import Image,ImageDraw,ImageFont
W=json.load(open('words.json')); R=[tuple(map(float,a.split('-'))) for a in sys.argv[2].split(',')]; f=ImageFont.truetype('fonts/DelaFull.ttf',15); f2=ImageFont.truetype('fonts/DelaFull.ttf',11)
B=np.load('b0.npy'); w=1900; rows=[]
S={n:sf.read(f'stems/htdemucs/song/{n}.wav') for n in ('vocals','drums','other','bass')}
for a,b in R:
    im=Image.new('RGB',(w,4*118+26),'black'); D=ImageDraw.Draw(im); X=lambda t:(t-a)/(b-a)*w
    for k,(n,(x,sr)) in enumerate(S.items()):
        s=x[int(a*sr):int(b*sr)].mean(1).astype('float32'); m=librosa.power_to_db(librosa.feature.melspectrogram(y=s,sr=sr,n_fft=1024,hop_length=220,n_mels=64,fmax=10000),ref=3.,top_db=None); q=((m+62)/62*255).clip(0,255).astype('uint8')[::-1]
        im.paste(Image.fromarray(q).resize((w,112)).convert('RGB'),(0,22+k*118)); D.text((4,24+k*118),n,font=f,fill='#ff0')
    for t in B[(B>a)&(B<b)]: D.line([(X(t),16),(X(t),22)],fill='#f80',width=2)
    for t in np.arange(np.ceil(a*2)/2,b,.5): D.text((X(t),4*118+12),f'{t:g}',font=f2,fill='#fff')
    for l in W:
        for q in l['w']:
            if a<=q['s']<=b: D.line([(X(q['s']),22),(X(q['s']),134)],fill='#0f0',width=2); D.text((X(q['s'])+2,2),q['w'][:12],font=f2,fill='#0f0')
    rows.append(im)
H=sum(r.size[1] for r in rows); o=Image.new('RGB',(w,H)); y=0
for r in rows: o.paste(r,(0,y)); y+=r.size[1]
o.save(f'sheets/{sys.argv[1]}.jpg',quality=88); print(o.size)
