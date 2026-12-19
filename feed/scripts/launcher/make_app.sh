#!/bin/bash
# Builds "Syllabus Shorts.app" in ~/Applications (so Spotlight finds it), puts it on the Desktop and in the Dock.
# Run again after moving the project folder.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../.." && pwd)"
APP="$HOME/Applications/Syllabus Shorts.app"
TMP="$(mktemp -d)"
rm -rf "$APP"
mkdir -p "$HOME/Applications"
# an AppleScript applet: macOS asks once whether it may use the Downloads folder (where the project is);
# a plain script app would just be refused
osacompile -o "$APP" -e "do shell script quoted form of \"$HERE/launch.sh\" & \" > /dev/null 2>&1\""
chmod +x "$HERE/launch.sh"
/usr/libexec/PlistBuddy -c "Set :CFBundleName Syllabus Shorts" -c "Add :CFBundleIdentifier string local.syllabusshorts.launcher" \
  -c "Add :NSDownloadsFolderUsageDescription string 'Syllabus Shorts starts its server from your Downloads folder.'" "$APP/Contents/Info.plist" 2>/dev/null || true
# icon
"$ROOT/tts/venv/bin/python" "$HERE/make_icon.py" "$TMP/icon1024.png"
mkdir -p "$TMP/icon.iconset"
for s in 16 32 128 256 512; do
  sips -z $s $s "$TMP/icon1024.png" --out "$TMP/icon.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) "$TMP/icon1024.png" --out "$TMP/icon.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$TMP/icon.iconset" -o "$APP/Contents/Resources/applet.icns"
rm -rf "$TMP"
/usr/libexec/PlistBuddy -c "Delete :CFBundleIconName" -c "Set :CFBundleIconFile applet" "$APP/Contents/Info.plist" 2>/dev/null || true
rm -f "$APP/Contents/Resources/Assets.car"
codesign --force --deep -s - "$APP" 2>/dev/null
touch "$APP"
# Desktop
ln -sfn "$APP" "$HOME/Desktop/Syllabus Shorts"
# Dock (once)
if ! defaults read com.apple.dock persistent-apps 2>/dev/null | grep -q "Syllabus%20Shorts.app"; then
  defaults write com.apple.dock persistent-apps -array-add "<dict><key>tile-data</key><dict><key>file-data</key><dict><key>_CFURLString</key><string>file://${APP// /%20}/</string><key>_CFURLStringType</key><integer>15</integer></dict></dict></dict>"
  killall Dock
fi
echo "Made $APP (Desktop and Dock too)"
