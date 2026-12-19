import mlx_whisper, json, sys
for name in ('v16',):
    r = mlx_whisper.transcribe(f'stems/htdemucs/song/{name}.wav', path_or_hf_repo='mlx-community/whisper-large-v3-turbo', word_timestamps=True, language='en', condition_on_previous_text=False, initial_prompt='A funny study song about wind load on a water tank: Rajkot, K-one, K-two, K-three, overturning moment, pressure, force, shaft, conical dome, hoop tension, degree mode, figure fifteen.')
    json.dump(r, open(f'whisper_{name}.json', 'w'))
    for s in r['segments']: print(f"{s['start']:7.2f} {s['end']:7.2f} {s['text']}")
