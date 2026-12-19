set -e
bash build.sh; rm -rf frames; node ~/.claude/skills/music-mv/scripts/render_frames.mjs --page index.html --fps 60 --out frames --workers 5 2>&1 | tail -2 | cut -c1-300
ls frames | head -2; ls frames | wc -l
ffmpeg -y -v error -framerate 60 -pattern_type glob -i 'frames/*.jpg' -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset medium -crf 19 -tune animation -g 120 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -movflags +faststart render.mp4
.venv/bin/python ~/.claude/skills/music-mv/scripts/finalize_audio.py render.mp4 song.mp3 -o $1 2>&1 | tail -3
