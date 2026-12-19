#!/bin/bash
# Syllabus Shorts launcher: starts the server on this Mac if it isn't running (it also links the phone
# when it's plugged in by USB), then opens the app in the browser. Used by "Syllabus Shorts.app".
FEED="$(cd "$(dirname "$0")/../.." && pwd)"
PORT=5180
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:$PATH"
up() { curl -fsS --max-time 2 "http://localhost:$PORT/api/ping" >/dev/null 2>&1; }
if ! up; then
  cd "$FEED" || exit 1
  [ -f dist/index.html ] || npx vite build >> data/server.log 2>&1
  nohup node server/server.mjs >> data/server.log 2>&1 &
  for _ in $(seq 1 60); do up && break; sleep 0.25; done
fi
[ "$1" = "--no-open" ] || open "http://localhost:$PORT"
