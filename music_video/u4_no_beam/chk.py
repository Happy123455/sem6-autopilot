import json,numpy as np,sys
B=np.load('b0.npy'); W=json.load(open('words.json'))
bi=lambda t: float(np.interp(t,B,np.arange(len(B))))
for l in W:
    if l['sec'] in sys.argv[1].split(','):
        b0=bi(l['s']); print(f"{l['s']:7.2f} {l['sec']} beat {b0:6.2f} | "," ".join(f"{w['w']}+{bi(w['s'])-int(b0):.2f}" for w in l['w']))
