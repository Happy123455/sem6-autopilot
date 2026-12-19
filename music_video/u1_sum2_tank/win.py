# whisper on one short window: win.py a b
import mlx_whisper,soundfile as sf,sys,numpy as np
x,sr=sf.read('stems/htdemucs/song/v16.wav',dtype='float32'); a,b=float(sys.argv[1]),float(sys.argv[2]); y=x[int(a*sr):int(b*sr)]; y=np.concatenate([np.zeros(sr//2,'float32'),y,np.zeros(sr//2,'float32')])
r=mlx_whisper.transcribe(y,path_or_hf_repo='mlx-community/whisper-large-v3-turbo',word_timestamps=True,language='en',condition_on_previous_text=False)
print(' '.join(f"{w['word'].strip()}@{w['start']+a-.5:.2f}" for s in r['segments'] for w in s['words']))
