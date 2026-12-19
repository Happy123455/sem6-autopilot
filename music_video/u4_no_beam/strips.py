# strips.py out cols_of_cuts  -> frames just before and after every cut, from a frames folder
import json,sys
from PIL import Image,ImageDraw,ImageFont
src,fps,out=sys.argv[1],float(sys.argv[2]),sys.argv[3]; per=int(sys.argv[4]) if len(sys.argv)>4 else 15
c=json.load(open('cuts.json'))[1:]; D=[-.17,-.04,.04,.2]; w=243;h=137; f=ImageFont.truetype('fonts/DelaFull.ttf',15)
for k in range(0,len(c),per*2):
    part=c[k:k+per*2]; rows=-(-len(part)//2); im=Image.new('RGB',(w*8+14,h*rows+rows*4),'#fff')
    for i,x in enumerate(part):
        for j,d in enumerate(D):
            n=int(round((x+d)*fps)); n=max(0,n)
            a=Image.open(f'{src}/{n:06d}.jpg').resize((w,h)); ImageDraw.Draw(a).text((4,2),f'{x:.2f}' if j==0 else f'{d:+.2f}',font=f,fill='#0f0' if j<2 else '#ff0',stroke_width=3,stroke_fill='black')
            im.paste(a,((i%2)*(w*4+14)+j*w,(i//2)*(h+4)))
    im.save(f'sheets/{out}{k//(per*2)+1}.jpg',quality=88); print(out,k//(per*2)+1,im.size)
