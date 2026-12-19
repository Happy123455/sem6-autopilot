#!/bin/bash
# Re-render the unit videos that are missing from videos/, one at a time.
# Waits while any other Remotion render is running, so it never fights another render for the GPU.
# After each video it rebuilds the feed's clip list, so the new unit shows up in the feed.
# usage (from the repo root): feed/scripts/render_missing.sh 2>&1 | grep --line-buffered -v "^Rendered" > feed/data/render.log
set -uo pipefail
cd "$(dirname "$0")/../.."
ROOT=$(pwd)

while read -r script out final; do
  [ -z "$script" ] && continue
  if [ -f "videos/$final" ]; then echo "have $final"; continue; fi
  while pgrep -f "remotion render" >/dev/null; do sleep 60; done
  echo "$(date +%H:%M) rendering $final"
  # </dev/null: ffmpeg and npm would otherwise read (and eat) the list below from stdin
  if (cd explainer && npm run -s "$script" </dev/null) && tools/normalize_audio.sh "explainer/$out" "videos/$final" </dev/null; then
    echo "$(date +%H:%M) done $final"
    node feed/scripts/build_clips.mjs </dev/null || true
  else
    echo "$(date +%H:%M) FAILED $final"
  fi
done <<EOF
render:ppv1 out/PPV_Unit1.mp4 PPV_Unit1_Introduction_to_Estimation.mp4
render:ppv2 out/PPV_Unit2.mp4 PPV_Unit2_Quantities_of_Structural_Elements.mp4
render:ppv3 out/PPV_Unit3.mp4 PPV_Unit3_Specification_and_Rate_Analysis.mp4
render:ppv4 out/PPV_Unit4.mp4 PPV_Unit4_Construction_Economics.mp4
render:u1 out/DRCS_Unit1.mp4 DRCS_Unit1_Structural_Layout_and_Design.mp4
render:u2 out/DRCS_Unit2.mp4 DRCS_Unit2_Retaining_Wall.mp4
render:u3 out/DRCS_Unit3.mp4 DRCS_Unit3_Water_Tanks.mp4
render:u4 out/DRCS_Unit4.mp4 DRCS_Unit4_Flat_Slab.mp4
render:u5 out/DRCS_Unit5.mp4 DRCS_Unit5_Earthquake_Resistant_Design.mp4
EOF
echo "$(date +%H:%M) all done"
