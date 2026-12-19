#!/bin/bash
# Builds "Syllabus Shorts Startup.app" in ~/Applications and adds it to the login items, so the feed server
# (localhost:5180) starts by itself after a restart: quietly (launch.sh --no-open), no browser, no Dock icon.
# Like "Syllabus Shorts.app" it is an AppleScript applet, because macOS asks once whether it may use the
# Downloads folder (where the project is). The first run shows that question: click Allow.
# Undo: System Settings → General → Login Items → remove "Syllabus Shorts Startup" (or run with --remove).
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$HOME/Applications/Syllabus Shorts Startup.app"
NAME="Syllabus Shorts Startup"

remove_item() {
  osascript -e "tell application \"System Events\" to if exists login item \"$NAME\" then delete login item \"$NAME\"" >/dev/null
}

if [ "$1" = "--remove" ]; then
  remove_item
  rm -rf "$APP"
  echo "Removed $APP and its login item"
  exit 0
fi

rm -rf "$APP"
mkdir -p "$HOME/Applications"
osacompile -o "$APP" -e "do shell script quoted form of \"$HERE/launch.sh\" & \" --no-open > /dev/null 2>&1\""
chmod +x "$HERE/launch.sh"
P="$APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleName $NAME" "$P"
/usr/libexec/PlistBuddy -c "Add :CFBundleIdentifier string local.syllabusshorts.startup" "$P" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier local.syllabusshorts.startup" "$P"
/usr/libexec/PlistBuddy -c "Add :NSDownloadsFolderUsageDescription string 'Syllabus Shorts starts its server from your Downloads folder.'" "$P" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :LSUIElement bool true" "$P" 2>/dev/null || true      # no Dock icon
# same icon as the main app, if it exists
MAIN_ICON="$HOME/Applications/Syllabus Shorts.app/Contents/Resources/applet.icns"
if [ -f "$MAIN_ICON" ]; then
  cp "$MAIN_ICON" "$APP/Contents/Resources/applet.icns"
  /usr/libexec/PlistBuddy -c "Delete :CFBundleIconName" "$P" 2>/dev/null || true
  rm -f "$APP/Contents/Resources/Assets.car"
fi
codesign --force --deep -s - "$APP" 2>/dev/null
touch "$APP"

remove_item
osascript -e "tell application \"System Events\" to make login item at end with properties {path:\"$APP\", hidden:true}" >/dev/null
echo "Made $APP and added it to the login items"
