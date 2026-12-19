# encode.sh out.mp4 : frames/ (60 fps) -> render.mp4 -> out.mp4 with the song. After changing a scene, render only its
# seconds with render_frames.mjs --from a --to b --out fix, copy fix/*.jpg into frames/, then run this.
set -e
ls frames | wc -l
ffmpeg -y -v error -framerate 60 -pattern_type glob -i 'frames/*.jpg' -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset medium -crf 19 -tune animation -g 120 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart render.mp4
.venv/bin/python ~/.claude/skills/music-mv/scripts/finalize_audio.py render.mp4 song.mp3 -o $1 2>&1 | tail -3
