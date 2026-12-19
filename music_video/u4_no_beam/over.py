import sys
from PIL import Image,ImageDraw,ImageFont
src,fps,out,step,cols,rows=sys.argv[1],float(sys.argv[2]),sys.argv[3],float(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6]); t0=float(sys.argv[7]) if len(sys.argv)>7 else 0; t1=float(sys.argv[8]) if len(sys.argv)>8 else 227.1
w=1950//cols; h=w*9//16; f=ImageFont.truetype('fonts/DelaFull.ttf',15); T=[]; t=t0
while t<t1: T.append(t); t+=step
for k in range(0,len(T),cols*rows):
    p=T[k:k+cols*rows]; im=Image.new('RGB',(w*cols,h*-(-len(p)//cols)))
    for i,x in enumerate(p):
        a=Image.open(f'{src}/{int(round(x*fps)):06d}.jpg').resize((w,h)); ImageDraw.Draw(a).text((4,2),f'{x:.1f}',font=f,fill='#0f0',stroke_width=3,stroke_fill='black'); im.paste(a,((i%cols)*w,(i//cols)*h))
    im.save(f'sheets/{out}{k//(cols*rows)+1}.jpg',quality=88); print(out,k//(cols*rows)+1,im.size)
