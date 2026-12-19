# caption word starts corrected by eye on the isolated voice (wordfix.json: "line.word" -> second). Run again after final_timing.py.
import json, shutil, os
F='src/data.json'; d=json.load(open(F)); L=d['lines']; fx=json.load(open('wordfix.json'))
if not os.path.exists('review/data_before_fix.json'): shutil.copy(F,'review/data_before_fix.json')
n=0
for k,v in fx.items():
    i,j=map(int,k.split('.')); w=L[i]['w'][j]; n+=abs(w['s']-v)>1e-6; w['s']=v; w['e']=round(max(w['e'],v+.08),3)
for i,l in enumerate(L):
    for a,b in zip(l['w'],l['w'][1:]): assert a['s']<b['s'],(i,a,b)
for a,b in zip(L,L[1:]): assert a['w'][-1]['s']<b['w'][0]['s'],(a['t'],b['t'])
json.dump(d,open(F,'w'),ensure_ascii=False,separators=(',',':')); print('changed',n,'of',len(fx))
