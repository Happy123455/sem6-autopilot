# Tile check stills into labelled contact sheets.
# usage: python3 tools/contact_sheet.py <stills_dir> <names_file> <out_prefix> [per_sheet]
import sys,os,glob
from PIL import Image, ImageDraw
d=sys.argv[1]; names=open(sys.argv[2]).read().split(); out=sys.argv[3]; per=int(sys.argv[4]) if len(sys.argv)>4 else 6
files=sorted(glob.glob(d+'/*.jpeg'), key=lambda p:int(''.join(c for c in os.path.basename(p) if c.isdigit())))
W,H=960,540
for s in range(0,len(files),per):
    grp=files[s:s+per]; rows=(len(grp)+1)//2
    im=Image.new('RGB',(W*2,H*rows),'black')
    for i,fp in enumerate(grp):
        t=Image.open(fp).resize((W,H)); dr=ImageDraw.Draw(t); dr.rectangle([0,0,200,30],fill='black'); dr.text((6,6),names[s+i],fill='yellow')
        im.paste(t,((i%2)*W,(i//2)*H))
    im.save(f"{out}_{s//per}.jpg",quality=80)
print(len(files))
