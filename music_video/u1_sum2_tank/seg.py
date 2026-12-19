import mlx_whisper, soundfile as sf, sys, json
v,_=sf.read('stems/htdemucs/song/v16.wav',dtype='float32'); m,_=sf.read('mix16.wav',dtype='float32')
for a in sys.argv[1:]:
    p,q=map(float,a.split('-'))
    for n,s in (('voc',v),('mix',m)):
        r=mlx_whisper.transcribe(s[int(p*16000):int(q*16000)],path_or_hf_repo='mlx-community/whisper-large-v3-turbo',language='en',word_timestamps=True,condition_on_previous_text=False,temperature=0.0,initial_prompt='Boxing match song. Round one! Speed! K-one, K-two, K-three. Degree mode! Point eight two! Sixty-eight! Fourteen! Forty! Five!')
        print(f"{p:6.1f}-{q:6.1f} {n}:",' '.join(f"{w['word'].strip()}@{p+w['start']:.2f}" for g in r['segments'] for w in g.get('words',[])))
