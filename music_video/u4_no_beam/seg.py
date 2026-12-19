import mlx_whisper, soundfile as sf, numpy as np, sys
x,sr=sf.read('stems/htdemucs/song/v16.wav',dtype='float32')
import subprocess
subprocess.run(['ffmpeg','-y','-v','error','-i','song.mp3','-ac','1','-ar','16000','mix16.wav'],check=True)
m,_=sf.read('mix16.wav',dtype='float32')
W=[(0,2.6),(1.5,5.6),(5,12),(11,16),(17.5,20),(41,48),(50,66),(81,87),(90,93),(99,105),(103,112),(110,119),(118,123.5),(138,146),(151,161),(158,168),(165,176),(173,183),(196,202),(200,213),(211,219),(216,227.2)]
for a,b in W:
    for n,s in (('voc',x),('mix',m)):
        r=mlx_whisper.transcribe(s[int(a*16000):int(b*16000)],path_or_hf_repo='mlx-community/whisper-large-v3-turbo',language='en',word_timestamps=True,condition_on_previous_text=False,temperature=0.0)
        print(f"{a:6.1f}-{b:6.1f} {n}:",' '.join(f"{w['word'].strip()}@{a+w['start']:.2f}" for q in r['segments'] for w in q.get('words',[])))
