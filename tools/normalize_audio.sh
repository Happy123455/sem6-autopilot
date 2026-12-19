#!/bin/bash
# Two-pass loudness normalisation to -16 LUFS; video stream copied as is.
# usage: post.sh in.mp4 out.mp4
set -euo pipefail
in=$1; out=$2
J=$(ffmpeg -hide_banner -i "$in" -af loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
read I TP LRA TH OFF <<< "$(echo "$J" | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d["input_i"],d["input_tp"],d["input_lra"],d["input_thresh"],d["target_offset"])')"
ffmpeg -y -hide_banner -loglevel error -i "$in" -c:v copy \
  -af "loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=$I:measured_TP=$TP:measured_LRA=$LRA:measured_thresh=$TH:offset=$OFF:linear=true,alimiter=limit=0.79:attack=2:release=60:level=0" \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$out"
ffmpeg -hide_banner -i "$out" -af loudnorm=I=-16:print_format=summary -f null - 2>&1 | grep -E "Input Integrated|Input True Peak"
ffprobe -v error -show_entries format=duration,size -of default=nw=1 "$out"
