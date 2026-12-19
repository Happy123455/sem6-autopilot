#!/bin/bash
# usage: look.sh name t1,t2,...  [cols] -> sheets/name.jpg
rm -rf stills/$1; node ~/.claude/skills/music-mv/scripts/render_frames.mjs --page index.html --format jpg --times $2 --out stills/$1 --workers 1 2>&1 | grep -iE "报错|error|undefined|at |\.js" | head
.venv/bin/python - "$1" "$2" "${3:-3}" <<'P'
import sys,glob,os
from PIL import Image,ImageDraw,ImageFont
n,ts,c=sys.argv[1],sys.argv[2].split(','),int(sys.argv[3]); fs=sorted(glob.glob(f'stills/{n}/*.jpg'),key=lambda f:os.path.getmtime(f)); 
w=int(1950/c);h=w*9//16; r=-(-len(fs)//c); im=Image.new('RGB',(w*c,h*r)); f=ImageFont.truetype('fonts/DelaFull.ttf',22)
for i,p in enumerate(fs):
    a=Image.open(p).resize((w,h)); ImageDraw.Draw(a).text((6,4),ts[i] if i<len(ts) else '',font=f,fill='#0f0',stroke_width=4,stroke_fill='black'); im.paste(a,((i%c)*w,(i//c)*h))
os.makedirs('sheets',exist_ok=True); im.save(f'sheets/{n}.jpg',quality=88); print(len(fs),'frames')
P
