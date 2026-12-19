import re,sys
from PIL import Image,ImageDraw,ImageFont
T=[]
for l in open('review/rhythm.txt'):
    m=re.match(r'- (\d+):([\d.]+)(?:–(\d+):([\d.]+))?.*计划外',l)
    if m: T.append(int(m[1])*60+float(m[2]))
print(len(T),T)
w,h=243,137; f=ImageFont.truetype('fonts/DelaFull.ttf',15); rows=-(-len(T)//2)
for k in range(0,len(T),30):
    part=T[k:k+30]; rows=-(-len(part)//2); im=Image.new('RGB',(w*8+14,(h+4)*rows),'#fff')
    for i,x in enumerate(part):
        n0=int(round(x*30))
        for j,d in enumerate((-2,-1,0,1)):
            a=Image.open(f'draft/{n0+d:06d}.jpg').resize((w,h)); ImageDraw.Draw(a).text((4,2),f'{x:.2f}' if j==0 else f'{d:+d}',font=f,fill='#0f0' if j<2 else '#ff0',stroke_width=3,stroke_fill='black'); im.paste(a,((i%2)*(w*4+14)+j*w,(i//2)*(h+4)))
    im.save(f'sheets/jump{k//30+1}.jpg',quality=88)
