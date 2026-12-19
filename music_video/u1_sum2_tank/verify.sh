#!/bin/bash
# verify.sh file.mp4 : length, streams, full decode, loudness against the song, first/last frame
f=$1
ffprobe -v error -show_entries format=duration,size,bit_rate:stream=codec_name,width,height,r_frame_rate,nb_frames,pix_fmt,color_space,sample_rate,channels -of default=nw=1 "$f"
echo "--- decode errors:"; ffmpeg -v error -i "$f" -f null - 2>&1 | head -5; echo "(end)"
for x in "$f" song.mp3; do echo "--- loudness $x"; ffmpeg -hide_banner -nostats -i "$x" -vn -af ebur128=peak=true -f null - 2>&1 | grep -E "^ +(I|LRA|Peak):" | tr '\n' ' '; echo; done
ffmpeg -y -v error -i "$f" -frames:v 1 review/first.jpg; ffmpeg -y -v error -sseof -0.1 -i "$f" -update 1 review/last.jpg
