import sys
from PIL import Image,ImageDraw,ImageFont
src,fps,out,ts,cols=sys.argv[1],float(sys.argv[2]),sys.argv[3],[float(x) for x in sys.argv[4].split(',')],int(sys.argv[5]); w=1950//cols; h=w*9//16; f=ImageFont.truetype('fonts/DelaFull.ttf',18); im=Image.new('RGB',(w*cols,h*-(-len(ts)//cols)))
for i,x in enumerate(ts):
    a=Image.open(f'{src}/{int(round(x*fps)):06d}.jpg').resize((w,h),Image.LANCZOS); ImageDraw.Draw(a).text((4,2),f'{x}',font=f,fill='#0f0',stroke_width=3,stroke_fill='black'); im.paste(a,((i%cols)*w,(i//cols)*h))
im.save(f'sheets/{out}.jpg',quality=90)
