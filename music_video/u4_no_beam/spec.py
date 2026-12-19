import numpy as np,librosa,json,sys
from PIL import Image,ImageDraw,ImageFont
y,sr=librosa.load('stems/htdemucs/song/vocals.wav',sr=22050,mono=True); m,_=librosa.load('song.mp3',sr=22050,mono=True)
W=json.load(open('words.json')); B=np.load('b0.npy')
wins=[tuple(map(float,a.split('-'))) for a in sys.argv[2:]]
pps=150; rows=[]
f=ImageFont.truetype('fonts/RubikFull.ttf',15)
for a,b in wins:
    H=147; ims=[]
    for s in (y,m):
        seg=s[int(a*sr):int(b*sr)]; S=librosa.power_to_db(librosa.feature.melspectrogram(y=seg,sr=sr,n_fft=1024,hop_length=H,n_mels=80,fmax=8000),ref=np.max,top_db=70)
        im=Image.fromarray(((S[::-1]+70)/70*255).astype('uint8')).resize((int((b-a)*pps),110)); ims.append(im)
    w=int((b-a)*pps); R=Image.new('RGB',(w,270),'black'); R.paste(ims[0].convert('RGB'),(0,24)); R.paste(ims[1].convert('RGB'),(0,138)); d=ImageDraw.Draw(R)
    for l in W:
        for q in l['w']:
            if a<=q['s']<b: x=int((q['s']-a)*pps); d.line([(x,20),(x,250)],fill=(255,90,90)); d.text((x+2,4 if int(q['s']*10)%2 else 252),q['w'],fill=(255,220,80),font=f)
    for t in B:
        if a<=t<b: x=int((t-a)*pps); d.line([(x,134),(x,140)],fill=(80,255,120),width=3)
    for k in np.arange(np.ceil(a*2)/2,b,.5): x=int((k-a)*pps); d.text((x,118),f"{k:.1f}",fill=(120,220,255),font=f)
    rows.append(R)
w=max(r.width for r in rows); O=Image.new('RGB',(w,sum(r.height+6 for r in rows)),'#333'); yy=0
for r in rows: O.paste(r,(0,yy)); yy+=r.height+6
O.save(sys.argv[1]); print(O.size)
