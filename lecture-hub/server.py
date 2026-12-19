#!/usr/bin/env python3
"""
LectureSync Mac Hub
-------------------
Background receiver & study organizer running on macOS.
- Auto-registers Bonjour/mDNS service (_lecturesync._tcp.local on port 5055)
- Receives uploaded lecture recordings silently from S23 Ultra over Wi-Fi
- Automatically organizes files into ~/Documents/College_Lectures/<Subject>/
- Triggers native macOS notifications
- 17:00 Daily Smart Reminder: Discovers only the subjects recorded today,
  and provides 1-click access to the user's specific Gemini NotebookLM notebooks!
- 1-Click Drag-and-Drop Workflow:
  Clicking any notebook button copies the audio file path to clipboard,
  opens the Finder window as a compact top-right widget, and launches NotebookLM!
- Provides a clean local Web Dashboard at http://localhost:5055/
"""

import os
import sys
import json
import time
import threading
import subprocess
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import lecture_ai   # AI subject detection + titling (Whisper + Ollama, all local)
import usb_sync     # pulls recordings over USB/adb when the phone is plugged in
import timing       # times every step; on-screen "hands off" timer (hud.py)
import mindmap      # 'Sem 6 Mind Map.html' - lectures, summaries and infographics
import shorts       # NotebookLM Video Overview "Short" of each lecture (after its infographic)
import youtube
import pipeline      # uploads each Short to the owner's YouTube channel (Studio in Chrome), one playlist per unit
import base64
from http.server import HTTPServer, BaseHTTPRequestHandler
import urllib.parse
import re

PORT = 5055

def get_canonical_folder_name(subject_name):
    s = subject_name.lower().strip()
    if s in ("te", "transport", "transportation engineering", "transportation engineering (te)"):
        return "Transportation Engineering (TE)"
    if s in ("toa", "theory of architecture", "theory of architecture (toa)", "architecture"):
        return "Theory of Architecture (ToA)"
    if s in ("hydro", "hydrology", "engineering hydrology"):
        return "Engineering Hydrology"
    if s in ("esd", "environmental studies", "environmental studies and disaster management (esd)", "structure"):
        return "Environmental Studies and Disaster Management (ESD)"
    return subject_name

# User's personal NotebookLM links with addSource=true
NOTEBOOK_LINKS = {
    "transport": {
        "title": "Transportation Engineering (TE)",
        "url": "https://notebook.google.com/notebook/YOUR-NOTEBOOK-ID?addSource=true",
        "uuid": "YOUR-NOTEBOOK-ID",
        "keywords": ["transport", "te", "traffic", "highway"]
    },
    "hydro": {
        "title": "Engineering Hydrology",
        "url": "https://notebook.google.com/notebook/YOUR-NOTEBOOK-ID?addSource=true",
        "uuid": "YOUR-NOTEBOOK-ID",
        "keywords": ["hydro", "hydrology", "water"]
    },
    "architecture": {
        "title": "Architecture / Theory of Architecture (ToA)",
        "url": "https://notebook.google.com/notebook/YOUR-NOTEBOOK-ID?addSource=true",
        "uuid": "YOUR-NOTEBOOK-ID",
        "keywords": ["arch", "architecture", "toa"]
    },
    "structure": {
        "title": "Structure / Environmental Systems Design (ESD)",
        "url": "https://notebook.google.com/notebook/YOUR-NOTEBOOK-ID?addSource=true",
        "uuid": "YOUR-NOTEBOOK-ID",
        "keywords": ["struct", "structure", "esd"]
    }
}

def _uuid_from_url(url):
    m = re.search(r"notebook/([0-9a-f-]{36})", url or "")
    return m.group(1) if m else ""

def semester_notebook_for(short=None):
    """URL (with ?addSource=true) of the Sem 6 notebook for a CV-6 subject code."""
    tt = lecture_ai.load_timetable()
    sub = tt["subjects"].get(short or "", {})
    url = sub.get("notebook_url") or tt.get("semester_notebook_url") or ""
    if url and "addSource" not in url:
        url += ("&" if "?" in url else "?") + "addSource=true"
    return url

def semester_notebook_uuid_for_file(name):
    """Sem 6 recordings ('DRCS L03 - Topic - 2026-12-08 Tue 0745') -> semester notebook uuid.
    Checked before the old keyword guessing, which matched 'te' inside words like 'Lecture'."""
    try:
        tt = lecture_ai.load_timetable()
        m = re.match(r"\s*([A-Z]+) L\d+ - ", name or "")
        if m and m.group(1) in tt["subjects"]:
            return _uuid_from_url(semester_notebook_for(m.group(1)))
    except Exception:
        pass
    return ""

def get_notebook_uuid_for_hint(hint):
    if not hint:
        return ""
    h = hint.lower().strip()
    for key, data in NOTEBOOK_LINKS.items():
        if key in h or h in key:
            return data.get("uuid", "")
        for kw in data.get("keywords", []):
            if kw in h or h in kw:
                return data.get("uuid", "")
    return ""

def get_notebook_info_for_subject(subject_name):
    # CV-6 subjects (folders named "<Full Name> (<SHORT>)") use timetable_cv6.json
    try:
        for short, info in lecture_ai.load_timetable()["subjects"].items():
            if subject_name.strip() in (short, info["name"], f"{info['name']} ({short})"):
                url = semester_notebook_for(short) or "https://notebooklm.google.com/"
                return {"title": f"{info['name']} ({short})",
                        "url": url,
                        "uuid": _uuid_from_url(url),
                        "keywords": [short.lower()]}
    except Exception:
        pass
    s = subject_name.lower().strip()
    for key, data in NOTEBOOK_LINKS.items():
        if key == s:
            return data
        for kw in data["keywords"]:
            if kw == s or re.search(rf"\b{re.escape(kw)}\b", s):
                return data
    return {
        "title": subject_name,
        "url": "https://notebooklm.google.com/",
        "keywords": []
    }

def get_storage_dir():
    custom_dir = os.environ.get("LECTURE_STORAGE_DIR")
    if custom_dir:
        p = Path(custom_dir)
        p.mkdir(parents=True, exist_ok=True)
        return p
    for cand in [Path.home() / "College_Lectures", Path.home() / "Documents" / "College_Lectures", Path("/Users/you/.gemini/antigravity/scratch/College_Lectures")]:
        try:
            cand.mkdir(parents=True, exist_ok=True)
            return cand
        except Exception:
            continue
    scratch_dir = Path("/Users/you/.gemini/antigravity/scratch/College_Lectures")
    scratch_dir.mkdir(parents=True, exist_ok=True)
    return scratch_dir

BASE_DIR = get_storage_dir()

def show_macos_notification(title, message, subtitle="", sound="Glass", open_dashboard=False, dashboard_url=None):
    """Show a native macOS notification using osascript, and optionally open dashboard."""
    try:
        clean_title = title.replace('"', '\\"')
        clean_msg = message.replace('"', '\\"')
        clean_sub = subtitle.replace('"', '\\"')
        script = f'display notification "{clean_msg}" with title "{clean_title}"'
        if clean_sub:
            script += f' subtitle "{clean_sub}"'
        if sound:
            script += f' sound name "{sound}"'
        subprocess.run(["/usr/bin/osascript", "-e", script], check=False)

        if open_dashboard:
            target_url = dashboard_url or f"http://localhost:{PORT}/?filter=today"
            # Automatically open/focus the Web Dashboard in browser
            subprocess.run(["open", target_url], check=False)
    except Exception as e:
        print(f"Notification error: {e}", file=sys.stderr)

def open_split_windows(url, target_path, is_file=True, notebook_uuid=None):
    """
    Opens Google Chrome on the TOP-LEFT side of the screen (not full screen),
    reusing an already-open notebook tab if present to avoid duplicate windows,
    and opens/reveals the target file in Finder on the RIGHT side of the screen.
    Ensures Chrome exits any full-screen mode and enables instant side-by-side drag-and-drop!
    """
    posix_path = str(target_path)
    file_cmd = f'''
        set targetItem to POSIX file "{posix_path}" as alias
        reveal targetItem
    ''' if is_file else f'''
        set targetFolder to POSIX file "{posix_path}" as alias
        open targetFolder
    '''

    nb_uuid = (notebook_uuid or "").strip()
    if not nb_uuid:
        m = re.search(r"([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})", url)
        if m:
            nb_uuid = m.group(1)

    script = f'''
    -- 1. Get exact display resolution dynamically
    tell application "Finder"
        set screenBounds to bounds of window of desktop
        set screenWidth to item 3 of screenBounds
        set screenHeight to item 4 of screenBounds
    end tell
    set leftW to round ((screenWidth / 2) - 10)
    set rightX to round ((screenWidth / 2) + 10)
    set rightW to round (screenWidth - 20)
    set topY to 50
    set botY to round (screenHeight - 50)

    -- 2. Activate Chrome and exit full screen if it was running in full screen mode
    tell application "Google Chrome"
        activate
    end tell
    delay 0.2
    tell application "System Events"
        tell process "Google Chrome"
            try
                if exists (menu item "Exit Full Screen" of menu "View" of menu bar 1) then
                    click menu item "Exit Full Screen" of menu "View" of menu bar 1
                    delay 0.6
                end if
            end try
            try
                if value of attribute "AXFullScreen" of front window is true then
                    set value of attribute "AXFullScreen" of front window to false
                    delay 0.5
                end if
            end try
        end tell
    end tell

    -- 3. Check if notebook tab already exists in an open window
    set matchedWin to missing value
    set matchedTabIdx to 0
    tell application "Google Chrome"
        if "{nb_uuid}" is not "" then
            repeat with w in windows
                set currentIdx to 0
                repeat with t in tabs of w
                    set currentIdx to currentIdx + 1
                    set u to (URL of t as string)
                    if u contains "{nb_uuid}" then
                        set matchedWin to w
                        set matchedTabIdx to currentIdx
                        exit repeat
                    end if
                end repeat
                if matchedWin is not missing value then exit repeat
            end repeat
        end if

        if matchedWin is not missing value then
            set index of matchedWin to 1
            set active tab index of matchedWin to matchedTabIdx
            try
                set zoomed of matchedWin to false
            end try
            set bounds of matchedWin to {{20, topY, leftW, botY}}
        else
            try
                set newWin to make new window
                set URL of active tab of newWin to "{url}"
                try
                    set zoomed of newWin to false
                end try
                set bounds of newWin to {{20, topY, leftW, botY}}
            on error
                open location "{url}"
            end try
        end if
    end tell

    -- 4. Double check the newly opened window is not fullscreen and correctly positioned
    delay 0.3
    tell application "System Events"
        tell process "Google Chrome"
            try
                if exists (menu item "Exit Full Screen" of menu "View" of menu bar 1) then
                    click menu item "Exit Full Screen" of menu "View" of menu bar 1
                    delay 0.5
                end if
            end try
            try
                if value of attribute "AXFullScreen" of front window is true then
                    set value of attribute "AXFullScreen" of front window to false
                    delay 0.4
                end if
            end try
        end tell
    end tell

    tell application "Google Chrome"
        try
            set bounds of front window to {{20, topY, leftW, botY}}
        end try
    end tell

    -- 5. Open and position Finder on the right half with target audio file highlighted
    delay 0.3
    tell application "Finder"
        activate
        {file_cmd}
        delay 0.3
        try
            set win to front Finder window
            set bounds of win to {{rightX, topY, rightW, botY}}
        end try
    end tell
    '''
    try:
        subprocess.run(["/usr/bin/osascript", "-e", script], check=False)
    except Exception as e:
        print(f"Split window error: {e}")

def open_finder_top_right(target_path, is_file=False):
    """
    Opens/reveals the target folder or file in Finder on the RIGHT side of the screen.
    """
    posix_path = str(target_path)
    file_cmd = f'''
        set targetItem to POSIX file "{posix_path}" as alias
        reveal targetItem
    ''' if is_file else f'''
        set targetFolder to POSIX file "{posix_path}" as alias
        open targetFolder
    '''
    script = f'''
    tell application "Finder"
        activate
        {file_cmd}
        delay 0.3
        try
            set win to front Finder window
            set bounds of win to {{820, 50, 1420, 850}}
        end try
    end tell
    '''
    try:
        subprocess.run(["/usr/bin/osascript", "-e", script], check=False)
    except Exception as e:
        print(f"Finder positioning error: {e}")

def copy_to_clipboard(text):
    """Copy string to macOS clipboard."""
    try:
        subprocess.run(["/usr/bin/pbcopy"], input=text.encode("utf-8"), check=False)
    except Exception as e:
        print(f"Clipboard copy error: {e}")

HUB_DIR = Path(__file__).resolve().parent
MAC_CLICK_BIN = HUB_DIR / "mac_click"

def check_chrome_js_enabled():
    """Checks if 'Allow JavaScript from Apple Events' is enabled in Google Chrome."""
    check_script = '''
    tell application "Google Chrome"
        try
            execute front window's active tab javascript "1+1"
            return "ENABLED"
        on error errMsg
            return errMsg
        end try
    end tell
    '''
    try:
        res = subprocess.run(["/usr/bin/osascript", "-e", check_script], capture_output=True, text=True)
        return "ENABLED" in res.stdout
    except Exception:
        return False

def automate_notebooklm_upload(target_file, nb_uuid_override=None, chain_infographic=True):
    """Timed 'hands off' step around the upload clicks (see _automate_notebooklm_upload_raw)."""
    with timing.step("upload") as st:
        st.ok = bool(_automate_notebooklm_upload_raw(target_file, nb_uuid_override, chain_infographic))
        return st.ok


def _automate_notebooklm_upload_raw(target_file, nb_uuid_override=None, chain_infographic=True):
    """
    Automates clicking 'Upload files' in NotebookLM and choosing the target audio file:
    1. Verifies if Chrome has 'Allow JavaScript from Apple Events' enabled.
    2. Focuses Chrome and ensures frontmost state.
    3. Polls NotebookLM DOM for 'Upload files' button (or clicks 'Add sources' if modal closed) and computes exact screen coordinates.
    4. Dispatches native hardware-level click via mac_click binary (bypassing Chromium user-gesture restriction).
    5. Automates native macOS Open Sheet (Cmd+Shift+G -> Cmd+V -> Return -> Return).
    """
    time.sleep(2.5)  # Wait for Chrome window to render and page to load

    if not check_chrome_js_enabled():
        print("[Auto-Upload] Chrome AppleScript JavaScript is disabled.", flush=True)
        show_macos_notification(
            title="💡 Enable Hands-Free Upload",
            message="In Chrome top menu: View > Developer > Allow JavaScript from Apple Events",
            subtitle="Required once to auto-click Upload!"
        )
        return False

    clean_name = target_file.name.rsplit(".", 1)[0]
    subject_hint = ""
    clean_lower = clean_name.lower()
    if "hydro" in clean_lower:
        subject_hint = "hydro"
    elif "te" in clean_lower or "transport" in clean_lower:
        subject_hint = "transport"
    elif "arch" in clean_lower or "toa" in clean_lower:
        subject_hint = "architecture"
    elif "struct" in clean_lower or "esd" in clean_lower:
        subject_hint = "structure"

    nb_uuid = nb_uuid_override or semester_notebook_uuid_for_file(clean_name) or get_notebook_uuid_for_hint(subject_hint)
    print(f"[Auto-Upload] Chrome JS enabled. Targeting notebook '{subject_hint}' (uuid: {nb_uuid}) for {target_file.name}...", flush=True)

    js_coords_raw = """(function() {
        var btn = document.querySelector("[xapscottyuploadertrigger]") || 
                  document.querySelector("button.drop-zone-icon-button") ||
                  Array.from(document.querySelectorAll("button")).find(b => (b.innerText || '').includes('Upload files'));
        if (!btn) {
            var back = document.querySelector('button[aria-label="Close source view"]') ||
                       Array.from(document.querySelectorAll("button[aria-label=Back]")).find(b => (b.innerText || "").includes("arrow_back"));
            if (back && !document.querySelector("mat-dialog-container")) { back.click(); return "CLICKED_BACK"; }
            var addBtn = Array.from(document.querySelectorAll("button, [role=button]")).find(b => {
                var t = (b.innerText || b.getAttribute('aria-label') || '').toLowerCase();
                return t.includes('add source') || (t.includes('add') && t.includes('source'));
            });
            if (addBtn) {
                addBtn.click();
                return "CLICKED_ADD_SOURCES";
            }
            return "NOT_FOUND";
        }
        var rect = btn.getBoundingClientRect();
        var toolbarHeight = window.outerHeight - window.innerHeight;
        var sx = window.screenX + rect.left + (rect.width / 2);
        var sy = window.screenY + toolbarHeight + rect.top + (rect.height / 2);
        return JSON.stringify({sx: sx, sy: sy});
    })()"""

    coords = None
    for attempt in range(60):  # Poll up to 30 seconds
        time.sleep(0.5)
        out = run_chrome_notebooklm_js(js_coords_raw, subject_hint=subject_hint, notebook_uuid=nb_uuid)
        if "CLICKED_ADD_SOURCES" in out or "CLICKED_BACK" in out:
            time.sleep(0.8)
            continue
        if "sx" in out:
            try:
                coords = json.loads(out)
                print(f"[Auto-Upload] Found upload button at screen coords: {coords}", flush=True)
                break
            except Exception:
                pass
        elif attempt % 8 == 0:
            print(f"[Auto-Upload] Searching upload button in NotebookLM (tab result: {out})...", flush=True)

    if not coords:
        print("[Auto-Upload] Timed out waiting for upload button in NotebookLM.", flush=True)
        return False

    # 2. Bring the target NotebookLM window to the front and ensure focus
    run_chrome_notebooklm_js("true", bring_to_front=True, subject_hint=subject_hint, notebook_uuid=nb_uuid)
    time.sleep(0.4)

    # Re-verify exact coords now that window is frontmost
    coords_refresh = run_chrome_notebooklm_js(js_coords_raw, subject_hint=subject_hint, notebook_uuid=nb_uuid)
    if "sx" in coords_refresh:
        try:
            coords = json.loads(coords_refresh)
        except Exception:
            pass

    if MAC_CLICK_BIN.exists():
        subprocess.run([str(MAC_CLICK_BIN), str(coords["sx"]), str(coords["sy"])], check=False)
        print(f"[Auto-Upload] Dispatched native click at ({coords['sx']}, {coords['sy']})", flush=True)
    else:
        run_chrome_notebooklm_js("document.querySelector('button.drop-zone-icon-button')?.click()", subject_hint=subject_hint, notebook_uuid=nb_uuid)

    # 3. Automate the native macOS file picker.
    # On current macOS the picker is not exposed as a "sheet", so detect it from the page
    # instead: while the picker is open Chrome is frontmost but the page has lost focus.
    def _frontmost_is_chrome():
        r = subprocess.run(["/usr/bin/osascript", "-e",
                            'tell application "System Events" to return name of first process whose frontmost is true'],
                           capture_output=True, text=True)
        return "Google Chrome" in r.stdout

    picker_open = False
    for _ in range(30):  # up to 15 s (Chrome may first have to switch desktop Space)
        time.sleep(0.5)
        if _frontmost_is_chrome() and "false" in run_chrome_notebooklm_js(
                "String(document.hasFocus())", subject_hint=subject_hint, notebook_uuid=nb_uuid):
            picker_open = True
            break

    out_dialog = "PICKER_NOT_DETECTED"
    if picker_open:
        file_dialog_script = '''
        tell application "System Events"
            tell process "Google Chrome"
                set frontmost to true
                delay 0.4
                keystroke "g" using {command down, shift down}
                delay 0.6
                keystroke "v" using {command down}
                delay 0.5
                keystroke return
                delay 0.8
                keystroke return
            end tell
        end tell
        return "SUCCESS"
        '''
        res = subprocess.run(["/usr/bin/osascript", "-e", file_dialog_script], capture_output=True, text=True)
        out_dialog = res.stdout.strip() or res.stderr.strip()
    print(f"[Auto-Upload] File picker interaction: {out_dialog}", flush=True)

    if "SUCCESS" in out_dialog:
        show_macos_notification(
            title="🚀 Lecture Auto-Uploaded!",
            message=f"{target_file.name}",
            subtitle="Uploaded directly to NotebookLM"
        )
        # Chain into hands-free Infographic generation!
        if chain_infographic:
            automate_infographic_generation(target_file.name)
        return True
    return False

def run_chrome_notebooklm_js(js_code, bring_to_front=False, subject_hint=None, notebook_uuid=None):
    """
    Executes JavaScript specifically on a Google Notebook tab in Chrome.
    Uses high-speed batch tab querying (0.15s):
    - Matches notebook UUID or subject hint across open notebook tabs
    - Never loops through non-notebook tabs
    """
    js_no_comments = re.sub(r"//.*$", "", js_code, flags=re.MULTILINE)
    # Escape for an AppleScript string literal: backslashes first, then quotes.
    js_min = " ".join(line.strip() for line in js_no_comments.splitlines()).replace('\\', '\\\\').replace('"', '\\"')
    hint_str = (subject_hint or "").lower().strip()
    uuid_str = (notebook_uuid or get_notebook_uuid_for_hint(subject_hint) or "").strip()
    # An explicitly named notebook must be the one we act on - never fall back to another tab.
    strict = bool((notebook_uuid or "").strip())
    front_clause = """
        set index of targetWin to 1
        set active tab index of targetWin to targetIdx
        activate
        delay 0.5
    """ if bring_to_front else ""

    applescript = f'''
    tell application "Google Chrome"
        set hint to "{hint_str}"
        set nbUuid to "{uuid_str}"
        set targetTab to missing value
        set targetWin to missing value
        set targetIdx to 0
        repeat with w in windows
            set matchingTabs to (tabs of w whose URL contains "notebook.google.com" or URL contains "notebooklm.google.com")
            if (count of matchingTabs) > 0 then
                set currentIdx to 0
                repeat with t in tabs of w
                    set currentIdx to currentIdx + 1
                    set u to (URL of t as string)
                    if (u contains "notebook.google.com") or (u contains "notebooklm.google.com") then
                        if targetTab is missing value then
                            set targetTab to t
                            set targetWin to w
                            set targetIdx to currentIdx
                        end if
                        if nbUuid is not "" and u contains nbUuid then
                            set targetTab to t
                            set targetWin to w
                            set targetIdx to currentIdx
                            exit repeat
                        end if
                        if hint is not "" then
                            set tit to (title of t as string)
                            if (u contains hint) or (tit contains hint) then
                                set targetTab to t
                                set targetWin to w
                                set targetIdx to currentIdx
                                exit repeat
                            end if
                        end if
                    end if
                end repeat
            end if
            if nbUuid is not "" and targetTab is not missing value and (URL of targetTab as string) contains nbUuid then
                exit repeat
            end if
        end repeat
        if targetTab is missing value then
            return "NOTEBOOKLM_TAB_NOT_FOUND"
        end if
        if {"true" if strict else "false"} and (URL of targetTab as string) does not contain nbUuid then
            return "NOTEBOOKLM_TAB_NOT_FOUND"
        end if
        {front_clause}
        try
            return execute targetTab javascript "{js_min}"
        on error errMsg
            return "JS_ERR: " & errMsg
        end try
    end tell
    '''
    res = subprocess.run(["/usr/bin/osascript", "-e", applescript], capture_output=True, text=True)
    return res.stdout.strip()



# ─────────────── NotebookLM bridge: Gujarati transcript → AI title ───────────────
# New recordings are uploaded to the Sem 6 notebook first. NotebookLM transcribes the
# Gujarati audio and writes an English "Source guide" summary; lecture_ai uses that
# text (instead of Whisper) to pick the subject and title. Afterwards the source is
# renamed in NotebookLM to the same title, and the infographic is started.

NOTEBOOKLM_READ_TIMEOUT = 15 * 60   # audio processing can take a few minutes

_OPEN_TAB_SCRIPT = """
tell application "Google Chrome"
    if (count of windows) = 0 then make new window
    tell window 1 to make new tab with properties {URL:"%s"}
end tell
"""


def _nb(js, uuid):
    return run_chrome_notebooklm_js(js, notebook_uuid=uuid)


def notebooklm_ensure_tab(uuid):
    """Make sure a Chrome tab with this notebook is open and loaded."""
    if uuid in _nb("location.href", uuid):
        return True
    url = "https://notebook.google.com/notebook/" + uuid
    subprocess.run(["/usr/bin/osascript", "-e", _OPEN_TAB_SCRIPT % url], capture_output=True, text=True)
    ready_js = ("(location.href.indexOf('" + uuid + "') >= 0 && "
                "document.body.innerText.indexOf('Sources') >= 0) ? 'READY' : 'WAIT'")
    for _ in range(40):
        time.sleep(1)
        if "READY" in _nb(ready_js, uuid):
            time.sleep(2)
            return True
    return False


def _nb_row_js(name, body):
    """JS that finds the source row whose title is `name`, then runs `body` with `r` bound."""
    return ("(function(){var name=" + json.dumps(name) + ";"
            "var rows=Array.from(document.querySelectorAll('.single-source-container'));"
            "var r=rows.find(function(x){var b=x.querySelector('button.source-stretched-button');"
            "return b && (b.getAttribute('aria-label')||'').trim()===name;});"
            "if(!r) return 'NO_ROW';" + body + "})()")


def notebooklm_source_names(uuid):
    out = _nb("JSON.stringify(Array.from(document.querySelectorAll("
              "'.single-source-container button.source-stretched-button')).map(function(b){"
              "return (b.getAttribute('aria-label')||'').trim();}))", uuid)
    try:
        return json.loads(out)
    except Exception:
        return []


_CLOSE_VIEW_JS = ("(function(){var b=document.querySelector('button[aria-label=\"Close source view\"]')"
                  "||Array.from(document.querySelectorAll('button[aria-label=Back]')).find(function(x){"
                  "return (x.innerText||'').indexOf('arrow_back')>=0;});"
                  "if(b) b.click(); return 'ok';})()")
_PANEL_TEXT_JS = ("(function(){var p=document.querySelector('.source-panel, [class*=source-panel]');"
                  "return p ? p.innerText : '';})()")


_EXPAND_GUIDE_JS = ("(function(){var p=document.querySelector('.source-panel, [class*=source-panel]'); if(!p) return 'NO_PANEL';"
                    "var b=Array.from(p.querySelectorAll('button')).find(function(b){var t=(b.innerText||'').trim();"
                    "return t==='arrow_drop_down' || (t.indexOf('arrow_drop')===0 && b.getAttribute('aria-expanded')==='false');});"
                    "if(!b) return 'OPEN'; b.click(); return 'EXPANDED';})()")


def notebooklm_read_source(uuid, name, timeout=NOTEBOOKLM_READ_TIMEOUT):
    """Wait until NotebookLM has processed the source, then return summary + topics + transcript."""
    deadline = time.time() + timeout
    started = time.time()
    while time.time() < deadline:
        state = _nb(_nb_row_js(name,
            "if(r.querySelector('mat-progress-spinner, .mat-mdc-progress-spinner, mat-spinner')) return 'PROCESSING';"
            "if(r.getAttribute('data-error')==='true') return 'ERROR';"
            "r.querySelector('button.source-stretched-button').click(); return 'OPENED';"), uuid)
        if "ERROR" in state:
            print(f"[NotebookLM] Source '{name}' failed to process", flush=True)
            return None
        if "NO_ROW" in state and time.time() - started > 120:
            print(f"[NotebookLM] Source '{name}' never appeared (upload did not go through)", flush=True)
            return None
        if "OPENED" in state:
            time.sleep(4)
            # the Source guide (NotebookLM's summary + key topics) may be collapsed: expand it first
            if "EXPANDED" in _nb(_EXPAND_GUIDE_JS, uuid):
                time.sleep(2.5)
            text = _nb(_PANEL_TEXT_JS, uuid)
            i = text.find("Source guide")
            _nb(_CLOSE_VIEW_JS, uuid)
            head = text[i:i + 60] if i >= 0 else ""
            print(f"[NotebookLM] Source guide read: {text[i:i + 140]!r}" if i >= 0 else "[NotebookLM] Source guide not shown yet", flush=True)
            if name in text[:400] and i >= 0 and len(text) - i > 400 and "arrow_drop_down" not in head:
                body = re.sub(r"\barrow_drop_(up|down)\b", "", text[i + len("Source guide"):]).strip()
                return body[:4000]
            # opened before the guide was ready; try again shortly
        time.sleep(15)
    print(f"[NotebookLM] Timed out waiting for '{name}' to be processed", flush=True)
    return None


_RENAME_MENU_JS = ("(function(){var m=Array.from(document.querySelectorAll('[role=menuitem]')).find("
                   "function(b){return (b.innerText||'').indexOf('Rename')>=0;});"
                   "if(m){m.click(); return 'ok';} return 'none';})()")


def notebooklm_rename_source(uuid, old_name, new_name):
    out = _nb(_nb_row_js(old_name, "r.querySelector('button[aria-label=More]').click(); return 'MENU';"), uuid)
    if "MENU" not in out:
        return False
    time.sleep(1.2)
    _nb(_RENAME_MENU_JS, uuid)
    time.sleep(1.5)
    res = _nb("(function(){var v=" + json.dumps(new_name) + ";"
              "var d=Array.from(document.querySelectorAll('mat-dialog-container')).find(function(x){"
              "return (x.innerText||'').indexOf('Rename')>=0;}); if(!d) return 'NO_DIALOG';"
              "var inp=d.querySelector('input.title-input') || d.querySelector('input, textarea'); if(!inp) return 'NO_INPUT';"
              "var proto=inp.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;"
              "Object.getOwnPropertyDescriptor(proto,'value').set.call(inp,v);"
              "inp.dispatchEvent(new Event('input',{bubbles:true})); inp.dispatchEvent(new Event('change',{bubbles:true}));"
              "var btn=Array.from(d.querySelectorAll('button')).find(function(b){var t=(b.innerText||'').trim().toLowerCase();"
              "return t==='save'||t==='rename'||t==='ok'||t==='done';});"
              "if(!btn) return 'NO_BUTTON'; btn.click(); return 'RENAMED';})()", uuid)
    print(f"[NotebookLM] Rename '{old_name}' -> '{new_name}': {res}", flush=True)
    return "RENAMED" in res


_REMOVE_MENU_JS = ("(function(){var m=Array.from(document.querySelectorAll('[role=menuitem]')).find("
                   "function(b){return (b.innerText||'').indexOf('Remove')>=0;});"
                   "if(m){m.click(); return 'ok';} return 'none';})()")


def notebooklm_remove_failed_source(uuid, name):
    """Remove a source only if NotebookLM marked it as failed (red error row)."""
    out = _nb(_nb_row_js(name, "if(r.getAttribute('data-error')!=='true') return 'NOT_FAILED';"
                               "r.querySelector('button[aria-label=More]').click(); return 'MENU';"), uuid)
    if "MENU" not in out:
        return False
    time.sleep(1.2)
    _nb(_REMOVE_MENU_JS, uuid)
    time.sleep(1.5)
    # confirm dialog, if NotebookLM asks
    _nb("(function(){var d=document.querySelector('mat-dialog-container, [role=dialog]'); if(!d) return 'none';"
        "var b=Array.from(d.querySelectorAll('button')).find(function(x){var t=(x.innerText||'').trim().toLowerCase();"
        "return t==='delete'||t==='remove'||t==='confirm';}); if(b){b.click(); return 'ok';} return 'nobtn';})()", uuid)
    time.sleep(2)
    gone = name not in notebooklm_source_names(uuid)
    print(f"[NotebookLM] Removed failed source '{name}': {gone}", flush=True)
    return gone


def _sem6_uuid():
    return os.environ.get("LECTURE_NOTEBOOK_UUID") or _uuid_from_url(semester_notebook_for(None))


def notebooklm_text_provider(path, original_name):
    """lecture_ai hook: upload to NotebookLM and return its summary/transcript (None = use Whisper)."""
    uuid = _sem6_uuid()
    if not uuid or os.environ.get("LECTURE_USE_NOTEBOOKLM", "1") == "0":
        return None
    with timing.step("open") as st:
        tab_ok = st.ok = bool(notebooklm_ensure_tab(uuid) and "2" in _nb("1+1", uuid))
    if not tab_ok:
        print("[NotebookLM] Chrome/NotebookLM not available - falling back to Whisper", flush=True)
        return None
    for attempt in (1, 2):
        notebooklm_remove_failed_source(uuid, original_name)   # clear a broken earlier try
        if original_name not in notebooklm_source_names(uuid):
            if not upload_like_dashboard(Path(path), uuid):
                print("[NotebookLM] Upload failed - falling back to Whisper", flush=True)
                return None
        with timing.step("nlm_read") as st:
            text = notebooklm_read_source(uuid, original_name)
            st.ok = bool(text)
        if text:
            return text
        print(f"[NotebookLM] Attempt {attempt} gave no text for '{original_name}'", flush=True)
    return None


INFOGRAPHIC_TIMEOUT = 20 * 60   # NotebookLM usually needs 3-8 minutes for a detailed infographic

_ARTIFACTS_JS = ("JSON.stringify(Array.from(document.querySelectorAll('artifact-library-item')).map(function(x){"
                 "var t=(x.innerText||'').toLowerCase(), ic=((x.querySelector('mat-icon')||{}).textContent||'').trim();"
                 "return {t:(x.innerText||'').slice(0,120), vid: ic==='videocam' || t.indexOf('video overview')>=0, busy: !!x.querySelector('mat-progress-spinner, "
                 ".mat-mdc-progress-spinner, mat-spinner') || t.indexOf('generating')>=0,"
                 " failed: ic==='error' || ic==='error_outline' || ic==='warning' || "
                 "/generation failed|failed to generate|couldn.t (be )?(generate|create)|could not (be )?(generate|create)|went wrong|try again/.test(t)};}))")

INFOGRAPHIC_TRIES = 3   # owner (11 Dec 2026): delete a failed infographic and draw it again; the 2nd or 3rd try usually works

# Studio's non-video items (same filter as _artifacts), newest first
_NONVID_JS = ("Array.from(document.querySelectorAll('artifact-library-item')).filter(function(x){"
              "var t=(x.innerText||'').toLowerCase(), ic=((x.querySelector('mat-icon')||{}).textContent||'').trim();"
              "return !(ic==='videocam' || t.indexOf('video overview')>=0);})")


def _artifacts(uuid):
    """Studio's non-video items, newest first (Video Overview Shorts are generated alongside: see shorts.py)."""
    try:
        return [a for a in json.loads(_nb(_ARTIFACTS_JS, uuid)) if not a.get("vid")]
    except Exception:
        return None


def notebooklm_clear_overlays(uuid):
    """Close what a failed run leaves on the NotebookLM page (the 'infographic failed' message, a half-open
    Studio dialog, the Short's sheets) so the next Generate click lands."""
    for _ in range(2):
        _nb("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));'ok'", uuid)
        time.sleep(0.4)
    _nb("(function(){var n=0;"
        "document.querySelectorAll('mat-snack-bar-container button, simple-snack-bar button').forEach(function(b){b.click(); n++;});"
        "document.querySelectorAll('.cdk-overlay-container .cdk-global-overlay-wrapper, .cdk-overlay-container .cdk-overlay-pane,"
        " .cdk-overlay-backdrop').forEach(function(e){e.remove(); n++;}); return String(n);})()", uuid)


def notebooklm_failed_notice(uuid):
    """The text of NotebookLM's 'infographic failed' pop-up or snackbar, if one is showing ('' if none)."""
    return _nb("(function(){var e=Array.from(document.querySelectorAll('mat-snack-bar-container, simple-snack-bar,"
               " mat-dialog-container, [role=alertdialog]')).map(function(d){return d.innerText||'';}).join(' | ');"
               "return /fail|couldn.t|could not|went wrong|try again/i.test(e) ? e.slice(0,200) : '';})()", uuid).strip()


def _open_item_menu(uuid, k):
    """Open the more_vert menu of Studio's k-th non-video item. A plain click() sometimes doesn't open
    it (11 Dec 2026), so pointer events are sent when it didn't."""
    pick = f"var x={_NONVID_JS}[{int(k)}]; if(!x) return 'NO_ITEM';"
    out = _nb("(function(){" + pick + "var d=Array.from(x.querySelectorAll('button')).find(function(b){"
              "var t=(b.textContent||'').trim().toLowerCase(); return t==='delete' || (b.getAttribute('aria-label')||'').toLowerCase()==='delete';});"
              "if(d){d.click(); return 'DIRECT';}"
              "var b=Array.from(x.querySelectorAll('button')).find(function(b){return (b.textContent||'').indexOf('more_vert')>=0;});"
              "if(!b) return 'NO_MENU'; b.click(); return 'MENU';})()", uuid)
    if "DIRECT" in out:
        return "direct"
    if "MENU" not in out:
        return ""
    for i in range(4):
        time.sleep(0.8)
        if _nb("String(document.querySelectorAll('[role=menuitem]').length)", uuid).strip() not in ("", "0"):
            return "menu"
        if i == 1:
            _nb("(function(){" + pick + "var b=Array.from(x.querySelectorAll('button')).find(function(b){"
                "return (b.textContent||'').indexOf('more_vert')>=0;}); if(!b) return 'NO';"
                "['pointerdown','mousedown','pointerup','mouseup','click'].forEach(function(t){b.dispatchEvent(new "
                "(t.indexOf('pointer')===0?PointerEvent:MouseEvent)(t,{bubbles:true,cancelable:true,view:window}));});"
                "return 'OK';})()", uuid)
    return ""


def _delete_studio_item(uuid, k):
    """Delete Studio's k-th non-video item (menu -> Delete -> confirm). True when the list got shorter."""
    n0 = len(_artifacts(uuid) or [])
    how = _open_item_menu(uuid, k)
    if how == "menu":
        _nb("(function(){var m=Array.from(document.querySelectorAll('[role=menuitem]')).find(function(m){"
            "return /delete/i.test(m.textContent||'');}); if(m){m.click(); return 'ok';} return 'none';})()", uuid)
    elif not how:
        return False
    time.sleep(1.2)
    _nb("(function(){var d=Array.from(document.querySelectorAll('mat-dialog-container, [role=dialog], [role=alertdialog]')).pop();"
        "if(!d) return 'none'; var b=Array.from(d.querySelectorAll('button')).find(function(x){"
        "var t=(x.innerText||'').trim().toLowerCase(); return t==='delete'||t==='remove'||t==='confirm'||t==='yes';});"
        "if(b){b.click(); return 'ok';} return 'nobtn';})()", uuid)
    for _ in range(5):
        time.sleep(1)
        items = _artifacts(uuid)
        if items is not None and len(items) < n0:
            return True
    return False


def notebooklm_delete_new_infographics(uuid, before):
    """Delete what a failed infographic try left in Studio: every non-video item made since `before`
    (newest first: a failed or unsaveable infographic) and any older item NotebookLM marks as failed."""
    items = _artifacts(uuid)
    if items is None:
        return 0
    n_new = max(0, len(items) - len(before or []))
    targets = sorted(set(range(n_new)) | {i for i, a in enumerate(items) if a.get("failed")}, reverse=True)
    gone = 0
    for k in targets:      # from the bottom up, so the indexes above stay right
        notebooklm_clear_overlays(uuid)
        if _delete_studio_item(uuid, k):
            gone += 1
    if targets:
        print(f"[Infographic] Deleted {gone} of {len(targets)} failed infographic(s) in NotebookLM", flush=True)
    notebooklm_clear_overlays(uuid)
    return gone


def _draw_infographic(uuid, final, name, png=None, on_started=None, stem=None):
    """Start the infographic for source `name`, wait for it and save it. When it fails (NotebookLM's 'failed'
    message, its dialog not answering, an image that can't be saved, or a timeout) delete what it made, close
    the pop-ups and try again, up to INFOGRAPHIC_TRIES times. on_started() runs once, after the first start
    that went through (the Short, summary and flashcards while it draws). Returns the PNG path or None."""
    stem = stem or Path(final).stem
    side_done = False
    for attempt in range(1, INFOGRAPHIC_TRIES + 1):
        if attempt > 1:
            _job(stem, "generating", f"infographic try {attempt} of {INFOGRAPHIC_TRIES} (the failed one was deleted)")
        notebooklm_clear_overlays(uuid)
        before, t0 = _artifacts(uuid) or [], time.time()
        with timing.step("infographic_start") as st:
            started = st.ok = bool(_automate_infographic_worker(name, nb_uuid=uuid))
        if started:
            if on_started and not side_done:
                side_done = True
                on_started()
            with timing.step("infographic_draw") as st:
                out = _wait_and_save_infographic(uuid, final, before, t0, png=png)
                st.ok = bool(out)
            if out:
                return out
        print(f"[Infographic] Try {attempt} of {INFOGRAPHIC_TRIES} failed for {Path(final).stem}", flush=True)
        notebooklm_delete_new_infographics(uuid, before)
        time.sleep(5)
    return None


def _download_viewer_image(uuid, dest):
    """Fallback when the PNG is not in Chrome's cache: fetch the viewer image inside the page."""
    start = _nb("(function(){var i=Array.from(document.querySelectorAll('img')).find(function(x){"
                "return (x.src||'').indexOf('googleusercontent')>=0 && x.naturalWidth>800;});"
                "if(!i) return 'NO_IMG'; window.__ig=null;"
                "fetch(i.src,{credentials:'include'}).then(function(r){return r.blob();}).then(function(b){"
                "var f=new FileReader(); f.onload=function(){window.__ig=f.result.split(',')[1];}; f.readAsDataURL(b);})"
                ".catch(function(e){window.__ig='ERR';}); return 'STARTED';})()", uuid)
    if "STARTED" not in start:
        return False
    for _ in range(30):
        time.sleep(1)
        n = _nb("String(window.__ig ? window.__ig.length : 0)", uuid)
        if n.isdigit() and int(n) > 0:
            total, chunks = int(n), []
            for off in range(0, total, 900000):
                chunks.append(_nb(f"window.__ig.substr({off},900000)", uuid))
            _nb("window.__ig=null; 'ok'", uuid)
            data = base64.b64decode("".join(chunks))
            if data[:8] == b"\x89PNG\r\n\x1a\n" or data[:3] == b"\xff\xd8\xff":
                Path(dest).write_bytes(data)
                return True
            return False
    return False


def _wait_and_save_infographic(uuid, final, before, t0, png=None):
    """Wait until the infographic started at t0 is finished, open it and save the PNG next to the
    audio as '<lecture>_Infographic.png' (or `png`). Returns the PNG path or None."""
    final = Path(final)
    png = Path(png) if png else final.with_name(final.stem + "_Infographic.png")
    deadline, done = time.time() + INFOGRAPHIC_TIMEOUT, False
    while time.time() < deadline:
        time.sleep(10)
        items = _artifacts(uuid)
        if items is None:
            continue
        if len(items) > len(before) and items[0].get("failed"):
            print(f"[Infographic] NotebookLM marked the infographic of {final.stem} as failed", flush=True)
            return None
        if len(items) > len(before) and not items[0]["busy"]:   # newest is listed first
            done = True
            break
        notice = notebooklm_failed_notice(uuid) if time.time() - t0 > 20 else ""
        if notice and not (len(items) > len(before) and items[0]["busy"]):
            print(f"[Infographic] NotebookLM says it failed for {final.stem}: {notice[:120]!r}", flush=True)
            return None
    if not done:
        print(f"[Infographic] Timed out waiting for the infographic of {final.stem}", flush=True)
        return None
    print(f"[Infographic] Ready after {int(time.time() - t0)}s", flush=True)
    opened = _nb("(function(){var x=Array.from(document.querySelectorAll('artifact-library-item')).find(function(i){"
                 "var t=(i.innerText||''); return t.indexOf('videocam')!==0 && !/video overview/i.test(t);}); if(!x) return 'NONE';"
                 "var b=x.querySelector('button.artifact-stretched-button')||x.querySelector('button');"
                 "if(!b) return 'NO_BTN'; b.click(); return 'OPENED';})()", uuid)
    saved = False
    if "OPENED" in opened:
        time.sleep(4)
        saved = extract_infographic_from_chrome_cache(png, min_mtime=t0, timeout_sec=20)
        if not saved:
            saved = _download_viewer_image(uuid, png)
        _nb("(function(){var b=Array.from(document.querySelectorAll('button')).find(function(b){"
            "return (b.innerText||'').indexOf('arrow_back')>=0 || (b.getAttribute('aria-label')||'').indexOf('Back')>=0"
            " || (b.getAttribute('aria-label')||'')==='Close';}); if(b) b.click(); return 'ok';})()", uuid)
    if not saved or not png.exists():
        print(f"[Infographic] Generated, but could not save the image for {final.stem}", flush=True)
        return None
    print(f"[Infographic] ✅ Saved {png} ({png.stat().st_size // 1024} KB)", flush=True)
    show_macos_notification(title="🎨 Infographic ready", message=final.stem, subtitle="Added to Sem 6 Mind Map")
    return png


def notebooklm_after_filed(info):
    """lecture_ai hook: the lecture is filed. If NotebookLM read it, run the infographic chain now;
    if NotebookLM was out of reach (Mac locked, file picker, rejected audio), queue it."""
    if os.environ.get("LECTURE_USE_NOTEBOOKLM", "1") == "0" or os.environ.get("LECTURE_AUTO_INFOGRAPHIC", "1") == "0":
        return
    final = Path(info["final_path"])
    if info.get("text_source") != "notebooklm":
        queue_add(final, "NotebookLM was not reachable when the lecture arrived", counts=False)
        return
    make_lecture_infographic(final, original=info["original"])

def extract_infographic_from_chrome_cache(dest_path, min_mtime=None, timeout_sec=15):
    """
    Extracts the lossless, full-resolution Infographic PNG directly from Chrome's Simple Cache.
    Runs 100% silently in the background:
    - Zero window focus stealing
    - Independent of display resolution or Retina scaling
    - Extracts the original 2752x1536 PNG produced by Google
    """
    cache_dir = Path.home() / "Library/Caches/Google/Chrome/Default/Cache/Cache_Data"
    if not cache_dir.exists():
        print(f"[Auto-Capture] Cache directory not found: {cache_dir}", flush=True)
        return False

    dest = Path(dest_path)
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        candidates = []
        for p in cache_dir.glob("*_0"):
            try:
                st = p.stat()
                # Accept candidate files from the last 2 hours
                if min_mtime and st.st_mtime < min_mtime - 2:
                    continue
                if (time.time() - st.st_mtime) < 7200 and st.st_size > 50000:
                    candidates.append((p, st.st_mtime, st.st_size))
            except Exception:
                pass

        candidates.sort(key=lambda x: x[1], reverse=True)
        for p, mtime, size in candidates:
            try:
                with open(p, "rb") as f:
                    header = f.read(1500)
                    if b"notebooklm" in header:
                        f.seek(0)
                        data = f.read()
                        start = data.find(b"\x89PNG\r\n\x1a\n")
                        end = data.rfind(b"IEND\xaeB`\x82")
                        if start != -1 and end != -1 and end > start:
                            png_bytes = data[start:end + 8]
                            if len(png_bytes) > 50000:
                                dest.parent.mkdir(parents=True, exist_ok=True)
                                with open(dest, "wb") as out_f:
                                    out_f.write(png_bytes)
                                print(f"[Auto-Capture] ✅ Successfully extracted {len(png_bytes)} bytes lossless PNG from Chrome cache ({p.name}) to {dest}", flush=True)
                                return True
            except Exception:
                continue

        time.sleep(1.0)

    return False

def automate_infographic_generation(file_name):
    """
    Spawns a background worker so the upload never hangs while Google processes the audio.
    Sem 6 lectures (with an .ai.json sidecar) run the full chain, which saves the PNG next to the
    audio and refreshes the feed; older recordings launch the infographic and then capture it.
    """
    final = find_lecture_audio(file_name)
    if final and final.with_suffix(".ai.json").exists():
        start_lecture_infographic(final)
        return True

    def _launch_and_capture():
        if _automate_infographic_worker(file_name):
            capture_and_save_infographic(file_name, str(final.parent) if final else None)

    threading.Thread(target=_launch_and_capture, daemon=True).start()
    return True

def _automate_infographic_worker(file_name, nb_uuid=None, _retry=True):
    """
    Automates generating a Landscape Detailed Infographic for the uploaded lecture:
    1. Polls the NotebookLM Sources tab until the target file finishes uploading and transcribing.
    2. Unchecks all sources and selects ONLY the newly uploaded audio file.
    3. Navigates to Studio -> Infographic.
    4. Configures Landscape + Detailed (Beta).
    5. Clicks 'Generate now'.
    6. Displays native notification: '🎨 Generating Infographic!'
    7. Stops there — zero cache scraping, zero screencapture, zero mouse lockouts.
    """
    clean_name = file_name.rsplit(".", 1)[0]
    subject_hint = ""
    clean_lower = clean_name.lower()
    if "hydro" in clean_lower:
        subject_hint = "hydro"
    elif "te" in clean_lower or "transport" in clean_lower:
        subject_hint = "transport"
    elif "arch" in clean_lower or "toa" in clean_lower:
        subject_hint = "architecture"
    elif "struct" in clean_lower or "esd" in clean_lower:
        subject_hint = "structure"

    nb_uuid = nb_uuid or semester_notebook_uuid_for_file(clean_name) or get_notebook_uuid_for_hint(subject_hint)
    print(f"[Auto-Infographic] Background worker started for '{clean_name}' (hint: '{subject_hint}', uuid: '{nb_uuid}')...", flush=True)

    # 1. Wait for source to appear and finish audio synthesis (poll up to 120 x 4s = 8 minutes)
    source_ready = False
    for attempt in range(120):
        time.sleep(4.0)
        js_code = f"""(function() {{
            var tabs = Array.from(document.querySelectorAll(".mdc-tab, [role=tab]"));
            var sTab = tabs.find(t => (t.innerText || "").trim().toLowerCase().includes("sources"));
            if (sTab && !sTab.classList.contains("mdc-tab--active")) sTab.click();

            var all = Array.from(document.querySelectorAll(".single-source-container"));
            var target = all.find(el => (el.innerText || "").toLowerCase().includes("{clean_name.lower()}"));
            if (!target) return "WAITING_FOR_SOURCE";

            var txt = (target.innerText || "").toLowerCase();
            var hasSpinner = target.querySelector("mat-progress-spinner, .mat-mdc-progress-spinner, mat-spinner") !== null;
            if (hasSpinner || txt.includes("uploading") || txt.includes("converting") || txt.includes("processing") || txt.includes("transcribing")) {{
                return "SOURCE_PROCESSING";
            }}

            return "SOURCE_READY";
        }})()"""
        out = run_chrome_notebooklm_js(js_code, subject_hint=subject_hint, notebook_uuid=nb_uuid)
        if "SOURCE_READY" in out:
            print(f"[Auto-Infographic] Source '{clean_name}' ready!", flush=True)
            source_ready = True
            break
        elif "PROCESSING" in out:
            if (attempt + 1) % 5 == 0:
                print(f"[Auto-Infographic] Audio is transcribing/converting... ({(attempt + 1) * 4}s elapsed)", flush=True)

    if not source_ready:
        print(f"[Auto-Infographic] Timed out waiting for audio synthesis of '{clean_name}'.", flush=True)
        return False

    time.sleep(1.0)

    # 2. Switch to Sources section and select ONLY the recent audio file via Select All deselect
    js_nav_sources = """(function() {
        var tabs = Array.from(document.querySelectorAll('.mdc-tab, [role=tab]'));
        var srcTab = tabs.find(t => (t.innerText || '').trim().toLowerCase().includes('sources'));
        if (srcTab && !srcTab.classList.contains('mdc-tab--active')) srcTab.click();
        return 'SOURCES_TAB';
    })()"""
    run_chrome_notebooklm_js(js_nav_sources, subject_hint=subject_hint, notebook_uuid=nb_uuid)
    time.sleep(0.5)

    # Deselect all using the 'Select all' checkbox
    for attempt in range(5):
        js_count_checked = """(function() {
            var chks = Array.from(document.querySelectorAll('mat-checkbox'));
            return chks.filter(c => c.classList.contains('mat-mdc-checkbox-checked')).length;
        })()"""
        out_cnt = run_chrome_notebooklm_js(js_count_checked, subject_hint=subject_hint, notebook_uuid=nb_uuid)
        try:
            cnt = int(out_cnt.strip())
        except Exception:
            cnt = -1

        if cnt == 0:
            print("[Auto-Infographic] Sources cleanly deselected (0 checked).", flush=True)
            break

        js_click_select_all = """(function() {
            var chks = Array.from(document.querySelectorAll('mat-checkbox'));
            var selectAll = chks.find(function(c) {
                var inp = c.querySelector('input');
                var l = (inp ? inp.getAttribute('aria-label') : '') || c.innerText || '';
                return l.toLowerCase().indexOf('select all') !== -1;
            }) || document.querySelector('.select-checkbox-all-sources');
            if (selectAll) {
                var l = selectAll.querySelector('label') || selectAll;
                l.click();
                return 'CLICKED_SELECT_ALL';
            }
            return 'NO_SELECT_ALL';
        })()"""
        run_chrome_notebooklm_js(js_click_select_all, subject_hint=subject_hint, notebook_uuid=nb_uuid)
        time.sleep(0.5)

    # Click ONLY the target audio file checkbox
    clean_target = clean_name.lower().strip()
    file_target = file_name.lower().strip()
    js_select_target = f"""(function() {{
        var cleanTarget = '{clean_target}';
        var fileTarget = '{file_target}';
        var chks = Array.from(document.querySelectorAll('mat-checkbox'));
        var targetChk = chks.find(function(c) {{
            var inp = c.querySelector('input');
            var l = ((inp ? inp.getAttribute('aria-label') : '') || c.innerText || '').toLowerCase();
            return l.indexOf(cleanTarget) !== -1 || (fileTarget && l.indexOf(fileTarget) !== -1);
        }});
        if (!targetChk) return 'ERR_TARGET_NOT_FOUND';
        if (!targetChk.classList.contains('mat-mdc-checkbox-checked')) {{
            var l = targetChk.querySelector('label') || targetChk;
            l.click();
        }}
        return 'TARGET_SELECTED';
    }})()"""
    out_sel = run_chrome_notebooklm_js(js_select_target, subject_hint=subject_hint, notebook_uuid=nb_uuid)
    print(f"[Auto-Infographic] Target source select: {out_sel}", flush=True)
    time.sleep(0.5)

    # Verification of single source isolation
    js_verify = """(function() {
        var chks = Array.from(document.querySelectorAll('mat-checkbox'));
        var checked = chks.filter(c => c.classList.contains('mat-mdc-checkbox-checked')).map(c => {
            var inp = c.querySelector('input');
            return inp?.getAttribute('aria-label') || c.innerText || '';
        });
        return JSON.stringify(checked);
    })()"""
    final_checked = run_chrome_notebooklm_js(js_verify, subject_hint=subject_hint, notebook_uuid=nb_uuid)
    print(f"[Auto-Infographic] Verified checked source: {final_checked}", flush=True)
    time.sleep(0.5)

    # 3. Switch to Studio section
    js_nav_studio = """(function() {
        var tabs = Array.from(document.querySelectorAll(".mdc-tab, [role=tab]"));
        var studioTab = tabs.find(t => (t.innerText || "").trim().toLowerCase().includes("studio"));
        if (studioTab) {
            if (!studioTab.classList.contains("mdc-tab--active")) studioTab.click();
            return "ON_STUDIO_TAB";
        }
        return "NO_STUDIO_TAB";
    })()"""
    run_chrome_notebooklm_js(js_nav_studio, subject_hint=subject_hint, notebook_uuid=nb_uuid)
    time.sleep(1.0)

    # 4. Open Infographic Customizer in Studio
    dialog_opened = False
    for _ in range(15):
        js_open_info = """(function() {
            if (document.querySelector(".cdk-overlay-pane, mat-dialog-container")) return "DIALOG_ALREADY_OPEN";
            var infoBtn = document.querySelector("[aria-label=Infographic]") || 
                          Array.from(document.querySelectorAll(".create-artifact-button-container, button")).find(e => (e.innerText || "").includes("Infographic"));
            if (infoBtn) {
                infoBtn.click();
                return "CLICKED_INFOGRAPHIC";
            }
            return "WAITING_FOR_BUTTON";
        })()"""
        out_info = run_chrome_notebooklm_js(js_open_info, subject_hint=subject_hint, notebook_uuid=nb_uuid)
        if "CLICKED_INFOGRAPHIC" in out_info or "DIALOG_ALREADY_OPEN" in out_info:
            dialog_opened = True
            break
        time.sleep(1.0)

    if not dialog_opened:
        print("[Auto-Infographic] Failed to open Infographic menu in Studio.", flush=True)
        return False

    time.sleep(1.2)

    # 5. Verify 1 source, select Landscape + Detailed (Beta) + Click Generate now
    generation_started = False
    states = []                 # what the dialog looked like, logged if Generate never gets clicked
    for _ in range(60):
        time.sleep(1.0)
        # NotebookLM's dialog (Dec 2026): Language / Orientation / Level of detail are dropdown
        # menus (menuitemradio), "N sources" opens a source sub-view, then "Generate now".
        js_config = f"""(function() {{
            var overlay = document.querySelector("mat-dialog-container");
            if (!overlay) return "WAITING_FOR_DIALOG";
            var label = function(b) {{ return (b.innerText || "").replace(/keyboard_arrow_(down|right)|check|BETA/g, "").replace(/\\s+/g, " ").trim(); }};

            var menu = Array.from(document.querySelectorAll("[role=menuitemradio]"));
            if (menu.length) {{
                var want = menu.find(function(i) {{ return /^(Detailed|Landscape)/.test(label(i)); }});
                if (want) {{ want.click(); return "PICKED_" + label(want); }}
                document.body.dispatchEvent(new KeyboardEvent("keydown", {{key: "Escape", bubbles: true}}));
                return "CLOSED_OTHER_MENU";
            }}

            var options = Array.from(overlay.querySelectorAll("mat-list-option"));
            if (options.length > 0) {{
                var target = {json.dumps(clean_name.lower())};
                for (var o of options) {{
                    var name = (o.querySelector(".item-name") ? o.querySelector(".item-name").textContent : o.textContent).toLowerCase();
                    var isTarget = name.includes(target);
                    var isSel = o.getAttribute("aria-selected") === "true";
                    if (isTarget !== isSel) o.click();
                }}
                var done = Array.from(overlay.querySelectorAll("button")).find(function(b) {{
                    return ["confirm", "done", "save"].indexOf(label(b).toLowerCase()) >= 0; }})
                    || overlay.querySelector("button[aria-label=Back]");
                if (done) {{ done.click(); return "CONFIRMED_SOURCES"; }}
                return "WAITING_SOURCE_CONFIRM";
            }}

            var btns = Array.from(overlay.querySelectorAll("button"));
            var src = btns.find(function(b) {{ return /^\\d+ sources?$/.test(label(b)); }});
            if (src && label(src) !== "1 source") {{ src.click(); return "OPENING_SOURCE_PICKER"; }}
            var orient = btns.find(function(b) {{ return /^(Landscape|Portrait|Square)/.test(label(b)); }});
            if (orient && label(orient).indexOf("Landscape") !== 0) {{ orient.click(); return "OPEN_ORIENTATION"; }}
            var det = btns.find(function(b) {{ return /^(Concise|Standard|Detailed)/.test(label(b)); }});
            if (det && label(det).indexOf("Detailed") !== 0) {{ det.click(); return "OPEN_DETAIL"; }}

            var genBtn = btns.find(function(b) {{ return label(b).toLowerCase() === "generate now" || label(b).toLowerCase() === "generate"; }});
            if (genBtn && !genBtn.disabled && genBtn.getAttribute("aria-disabled") !== "true") {{
                genBtn.click();
                return "SUCCESS_GENERATING";
            }}
            return "WAITING_FOR_GENERATE";
        }})()"""
        out_gen = run_chrome_notebooklm_js(js_config, subject_hint=subject_hint, notebook_uuid=nb_uuid)
        st = (out_gen or "").strip()[:40]
        if not states or states[-1] != st:
            states.append(st)
        if "SUCCESS_GENERATING" in out_gen:
            print(f"[Auto-Infographic] Successfully launched Infographic generation for {file_name} (Single Source Verified)!", flush=True)
            show_macos_notification(
                title="🎨 Generating Infographic!",
                message="Landscape • Detailed (Beta) • 1 Source",
                subtitle=f"Created from {file_name}"
            )
            generation_started = True
            break

    if not generation_started:
        print(f"[Auto-Infographic] Timed out waiting to click Generate now. Dialog states: {' > '.join(states)}", flush=True)
        run_chrome_notebooklm_js("""(function(){var b=Array.from(document.querySelectorAll("mat-dialog-container button"))
            .find(function(b){return (b.innerText||"").trim()==="close";}); if(b) b.click(); return "ok";})()""",
            subject_hint=subject_hint, notebook_uuid=nb_uuid)
        if _retry:
            print("[Auto-Infographic] Closing the dialog and trying once more...", flush=True)
            time.sleep(3)
            return _automate_infographic_worker(file_name, nb_uuid, _retry=False)
        return False

    return True

def capture_and_save_infographic(file_name=None, target_dir_path=None):
    with timing.step("capture") as st:
        st.ok = bool(_capture_and_save_infographic(file_name, target_dir_path))
        return st.ok


def _capture_and_save_infographic(file_name=None, target_dir_path=None):
    """
    100% Background Infographic Capture:
    1. Determines target lecture and subject directory.
    2. Polls NotebookLM in the background until the infographic finishes generating
       (or detects if the viewer is already open).
    3. Silently clicks the artifact in the background tab to open the viewer (NO focus stealing).
    4. Extracts the pristine lossless 2752x1536 PNG directly from Chrome cache.
    5. Fallback: screencapture if cache is disabled.
    6. Copies image to macOS clipboard as «class PNGf».
    7. Silently closes the viewer so NotebookLM returns to the Studio library.
    8. Dispatches native macOS notification.
    """
    if not file_name:
        all_m4a = []
        for d in BASE_DIR.iterdir():
            if d.is_dir():
                for f in d.glob("*.m4a"):
                    all_m4a.append(f)
        if all_m4a:
            all_m4a.sort(key=lambda x: x.stat().st_mtime, reverse=True)
            file_name = all_m4a[0].name
        else:
            file_name = f"Lecture_{time.strftime('%Y-%m-%d')}.m4a"

    clean_name = file_name.rsplit(".", 1)[0]
    subject_hint = ""
    clean_lower = clean_name.lower()
    if "hydro" in clean_lower:
        subject_hint = "hydro"
    elif "te" in clean_lower or "transport" in clean_lower:
        subject_hint = "transport"
    elif "arch" in clean_lower or "toa" in clean_lower:
        subject_hint = "architecture"
    elif "struct" in clean_lower or "esd" in clean_lower:
        subject_hint = "structure"

    nb_uuid = semester_notebook_uuid_for_file(clean_name) or get_notebook_uuid_for_hint(subject_hint)
    start_time = time.time()

    print(f"[Auto-Capture] Polling NotebookLM for Infographic completion for '{clean_name}' (uuid: {nb_uuid or 'auto'})...", flush=True)

    ready = False
    is_viewer_open = False
    for attempt in range(90):
        time.sleep(4.0)
        js_check = """(function() {
            if (document.querySelector(".artifact-viewer-container, image-viewer img")) {
                return "VIEWER_ALREADY_OPEN";
            }
            var topItem = document.querySelector("artifact-library-item");
            if (!topItem) return "WAITING";
            var txt = (topItem.innerText || "").toLowerCase();
            var hasSpinner = topItem.querySelector("mat-progress-spinner, .mat-mdc-progress-spinner, mat-spinner") !== null;
            if (hasSpinner || txt.includes("generating") || txt.includes("sync")) {
                return "STILL_GENERATING";
            }
            return "READY_TO_OPEN";
        })()"""
        out_check = run_chrome_notebooklm_js(js_check, subject_hint=subject_hint, notebook_uuid=nb_uuid)
        if "VIEWER_ALREADY_OPEN" in out_check:
            print("[Auto-Capture] Infographic is already open in viewer!", flush=True)
            ready = True
            is_viewer_open = True
            break
        elif "READY_TO_OPEN" in out_check:
            print("[Auto-Capture] Infographic finished generating in Studio!", flush=True)
            ready = True
            break
        elif "STILL_GENERATING" in out_check:
            elapsed = (attempt + 1) * 4
            if elapsed % 24 == 0:
                print(f"[Auto-Capture] Infographic still generating in NotebookLM... ({elapsed}s elapsed)", flush=True)

    if not ready:
        print("[Auto-Capture] Timed out waiting for Infographic in NotebookLM.", flush=True)
        return False

    # If viewer is not open, trigger opening it in the background tab
    if not is_viewer_open:
        js_open = """(function() {
            if (document.querySelector(".artifact-viewer-container, image-viewer img")) return "VIEWER_ALREADY_OPEN";
            var topItem = document.querySelector("artifact-library-item");
            if (!topItem) return "NO_ARTIFACT";
            var btn = topItem.querySelector("button.artifact-stretched-button") || topItem.querySelector("button");
            if (btn) {
                btn.click();
                return "OPENED_VIEWER";
            }
            return "NO_BTN";
        })()"""
        run_chrome_notebooklm_js(js_open, bring_to_front=False, subject_hint=subject_hint, notebook_uuid=nb_uuid)
        time.sleep(2.0)

    # Determine destination PNG path
    out_png = None
    if target_dir_path:
        out_png = Path(target_dir_path) / f"{clean_name}_Infographic.png"
    else:
        for sub_dir in BASE_DIR.iterdir():
            if sub_dir.is_dir() and (sub_dir / file_name).exists():
                out_png = sub_dir / f"{clean_name}_Infographic.png"
                break
        if not out_png:
            for sub_dir in BASE_DIR.iterdir():
                if sub_dir.is_dir() and subject_hint and subject_hint in sub_dir.name.lower():
                    out_png = sub_dir / f"{clean_name}_Infographic.png"
                    break
        if not out_png:
            out_png = BASE_DIR / "General" / f"{clean_name}_Infographic.png"
            out_png.parent.mkdir(parents=True, exist_ok=True)

    # Primary method: 100% Background extraction from Chrome Cache
    extracted = extract_infographic_from_chrome_cache(out_png, min_mtime=start_time, timeout_sec=15)

    # Fallback method: screencapture if cache extraction was unable to find entry
    if not extracted or not out_png.exists() or out_png.stat().st_size < 50000:
        print("[Auto-Capture] Cache extraction unavailable, attempting screencapture fallback...", flush=True)
        js_bounds = """(function() {
            var img = Array.from(document.querySelectorAll("img")).find(i => (i.src || "").includes("googleusercontent.com/notebooklm")) ||
                      document.querySelector("image-viewer img");
            if (!img) return "NO_IMG";
            var rect = img.getBoundingClientRect();
            var toolbarHeight = window.outerHeight - window.innerHeight;
            var sx = Math.round(window.screenX + rect.left);
            var sy = Math.round(window.screenY + toolbarHeight + rect.top);
            var sw = Math.round(rect.width);
            var sh = Math.round(rect.height);
            return JSON.stringify({sx: sx, sy: sy, sw: sw, sh: sh});
        })()"""
        out_bounds = run_chrome_notebooklm_js(js_bounds, bring_to_front=True, subject_hint=subject_hint, notebook_uuid=nb_uuid)
        if "sx" in out_bounds:
            try:
                b = json.loads(out_bounds)
                cmd = ["/usr/sbin/screencapture", "-x", "-R", f"{b['sx']},{b['sy']},{b['sw']},{b['sh']}", str(out_png)]
                subprocess.run(cmd, check=False)
            except Exception as e:
                print(f"[Auto-Capture] Error during fallback screencapture: {e}", flush=True)

    if out_png.exists() and out_png.stat().st_size > 5000:
        print(f"[Auto-Capture] ✅ Successfully saved Infographic: {out_png} ({round(out_png.stat().st_size / (1024*1024), 2)} MB)", flush=True)
        # Copy to macOS clipboard as «class PNGf»
        clip_script = f'set the clipboard to (read (POSIX file "{out_png}") as «class PNGf»)'
        subprocess.run(["/usr/bin/osascript", "-e", clip_script], check=False)
        show_macos_notification(
            title="🎉 Infographic Ready & Copied!",
            message=f"{out_png.name}",
            subtitle="Ready to paste into Obsidian or Notes (Cmd+V)",
            sound="Glass"
        )
        lec = find_lecture_audio(clean_name)
        if lec and lec.with_suffix(".ai.json").exists() and lec.with_name(lec.stem + "_Infographic.png") == out_png:
            _record_png(lec, out_png)
            queue_remove(lec)
            _job(lec.stem, "done")

    # Silently close viewer in NotebookLM (background tab)
    js_close = """(function() {
        var backBtn = Array.from(document.querySelectorAll("button")).find(b => (b.innerText || "").includes("arrow_back") || (b.getAttribute("aria-label") || "").includes("Back"));
        if (backBtn) backBtn.click();
    })()"""
    run_chrome_notebooklm_js(js_close, bring_to_front=False, subject_hint=subject_hint, notebook_uuid=nb_uuid)
    return True

# ───────── Lecture infographics: one chain that always ends with a saved PNG ─────────
# upload (if needed) → NotebookLM reads it → better summary → rename source → infographic → PNG
# saved next to the audio → sidecar + Sem 6 mind map (the feed app reads both). When the Mac is
# locked or the file picker can't be driven, the lecture waits in a queue that runs from 17:15
# (after the daily review) the next time the Mac is unlocked.
import datetime as _dt

QUEUE_FILE = BASE_DIR / ".notebooklm_queue.json"
QUEUE_FROM = (17, 15)          # queued lectures run from 17:15 (the 17:00 review comes first)
QUEUE_MAX_TRIES = 3            # attempts that reach NotebookLM; a locked Mac doesn't count
QUEUE_RETRY_MIN = 15           # wait between failed attempts (each attempt already tries the infographic 3 times)
_job_lock = threading.Lock()   # one NotebookLM job at a time
_queue_lock = threading.Lock()
JOBS = {}                      # stem -> {"state", "msg", "at"}, shown by the feed's button


def _job(stem, state, msg=""):
    JOBS[stem] = {"state": state, "msg": msg, "at": int(time.time())}
    print(f"[Infographic job] {stem}: {state}{' - ' + msg if msg else ''}", flush=True)


def mac_unlocked():
    """True when someone could be at the Mac: logged-in console session, screen not locked."""
    try:
        import Quartz
        d = Quartz.CGSessionCopyCurrentDictionary()
        return bool(d) and bool(d.get("kCGSSessionOnConsoleKey", True)) and not d.get("CGSSessionScreenIsLocked")
    except Exception:
        return True


def _load_queue():
    try:
        return json.loads(QUEUE_FILE.read_text())
    except Exception:
        return []


def _save_queue(q):
    QUEUE_FILE.write_text(json.dumps(q, indent=1, ensure_ascii=False))


def queue_add(final_path, reason, counts=True):
    """Put a lecture in the NotebookLM queue (or update its entry). Returns False once it ran out of tries."""
    p, stem = str(final_path), Path(final_path).stem
    with _queue_lock:
        q = _load_queue()
        it = next((x for x in q if x["path"] == p), None)
        if it is None:
            it = {"path": p, "added": _dt.datetime.now().isoformat(timespec="seconds"), "tries": 0}
            q.append(it)
        it["reason"] = reason
        if counts:
            it["tries"] += 1
            it["next_try"] = int(time.time()) + QUEUE_RETRY_MIN * 60
        if it["tries"] >= QUEUE_MAX_TRIES:
            q.remove(it)
            _save_queue(q)
            _job(stem, "failed", f"{reason} (gave up after {QUEUE_MAX_TRIES} tries)")
            show_macos_notification(title="⚠️ No infographic", message=stem, subtitle=reason)
            return False
        _save_queue(q)
    _job(stem, "queued", reason)
    return True


def queue_remove(final_path):
    with _queue_lock:
        q = [x for x in _load_queue() if x["path"] != str(final_path)]
        _save_queue(q)


def find_lecture_audio(name):
    """'BUM L01 - … .m4a', its stem, or 'Folder/file.m4a' → path of a filed lecture (or None)."""
    name = (name or "").strip().lstrip("/")
    if not name:
        return None
    p = (BASE_DIR / name).resolve()
    if str(p).startswith(str(BASE_DIR)) and p.suffix == ".m4a" and p.exists():
        return p
    base = Path(name).name
    if not base.endswith(".m4a"):
        base += ".m4a"
    for d in BASE_DIR.iterdir():
        if d.is_dir() and (d / base).exists():
            return d / base
    return None


def _record_png(final, png):
    """Note the saved infographic in the lecture's sidecar and refresh the mind map / feed."""
    sidecar = Path(final).with_suffix(".ai.json")
    if sidecar.exists():
        try:
            data = json.loads(sidecar.read_text())
            data["infographic"] = str(png)
            sidecar.write_text(json.dumps(data, indent=2, ensure_ascii=False))
        except Exception as e:
            print(f"[Infographic] Could not update {sidecar.name}: {e}", flush=True)
    try:
        mindmap.rebuild()
    except Exception as e:
        print(f"[Infographic] Mind map update failed: {e}", flush=True)


def _upgrade_sidecar(final, text, force=False):
    """A lecture first titled from Whisper gets NotebookLM's summary/topics/transcript once
    NotebookLM has read it. The file name stays; title and summary in the sidecar improve."""
    sidecar = Path(final).with_suffix(".ai.json")
    try:
        data = json.loads(sidecar.read_text())
    except Exception:
        return
    if data.get("text_source") == "notebooklm" and not force:
        return
    try:
        tt = lecture_ai.load_timetable()
        start = _dt.datetime.fromisoformat(data["recorded_start"])
        d = lecture_ai.decide(text, lecture_ai.slot_for(start, tt), start, tt, "notebooklm")
    except Exception as e:
        print(f"[NotebookLM] Re-titling failed: {e}", flush=True)
        d = {}
    data.update(text_source="notebooklm", transcript_excerpt=text)
    data.setdefault("whisper_title", data.get("title"))
    if d.get("subject") == data.get("subject") and int(d.get("confidence") or 0) >= 40:
        data.update(title=d["title"], summary=d.get("summary", ""), confidence=d["confidence"],
                    reason=d.get("reason", ""), engine=d.get("engine"))
    sidecar.write_text(json.dumps(data, indent=2, ensure_ascii=False))
    print(f"[NotebookLM] Sidecar upgraded for {Path(final).stem}: {data.get('title')}", flush=True)
    try:
        mindmap.rebuild()
    except Exception:
        pass


def upload_like_dashboard(final, uuid):
    """Upload the way the dashboard's notebook button does, which works in one go: path on the
    clipboard, the notebook in a visible Chrome window (left) and Finder on the file (right), then
    the native click on 'Upload files' and the file picker."""
    final = Path(final)
    with timing.step("upload") as st:
        st.ok = bool(_upload_like_dashboard(final, uuid))
        return st.ok


def _upload_like_dashboard(final, uuid):
    copy_to_clipboard(str(final))
    open_split_windows("https://notebook.google.com/notebook/" + uuid + "?addSource=true", final,
                       is_file=True, notebook_uuid=uuid)
    return automate_notebooklm_upload(final, nb_uuid_override=uuid, chain_infographic=False)


def _source_state(uuid, name, timeout=600):
    """Wait for NotebookLM to finish processing a source: 'READY', 'ERROR' (the red row) or 'MISSING'."""
    t0 = time.time()
    while time.time() - t0 < timeout:
        st = _nb(_nb_row_js(name, "if(r.getAttribute('data-error')==='true') return 'ERROR';"
                                  "if(r.querySelector('mat-progress-spinner, .mat-mdc-progress-spinner, mat-spinner')) return 'PROCESSING';"
                                  "return 'READY';"), uuid)
        if "ERROR" in st:
            return "ERROR"
        if "READY" in st:
            return "READY"
        if "NO_ROW" in st and time.time() - t0 > 120:
            return "MISSING"
        time.sleep(5)
    return "MISSING"


# ───────── Flashcards from NotebookLM, and two infographics for a 100-min tutorial ─────────
# Flashcards: NotebookLM's chat, with only this lecture's source ticked, writes the few most important
# cards as JSON (the Studio "Flashcards" draw inside a sandboxed frame that can't be read back).
# They go in the sidecar as "nlm_cards"; the mind map JSON carries them to the feed app.
# Tutorials (100 min): the audio is cut at the 50-minute mark into "Tutorial parts/<stem> - Part 1/2.m4a",
# each half is uploaded and gets its own infographic: <stem>_Infographic.png and <stem>_Infographic_2.png.
FLASH_PROMPT = ("Make flashcards from the selected source only, for a B.Tech civil engineering MCQ test. "
                "Pick only the {n} most important facts, definitions, rules or numbers taught in it. "
                "Skip course admin, attendance, exam pattern and marks. Short question, short answer (under 20 words). "
                'Reply with only a JSON array, no other text: [{{"q": "...", "a": "..."}}]')
FFMPEG = next((p for p in ("/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg") if os.path.exists(p)), "ffmpeg")  # launchd has no Homebrew PATH
TUTORIAL_MIN = 80               # a recording this long in a Tutorial slot is a 100-min tutorial


def _sidecar(final):
    try:
        return json.loads(Path(final).with_suffix(".ai.json").read_text())
    except Exception:
        return {}


def _sidecar_update(final, **kw):
    sc = Path(final).with_suffix(".ai.json")
    try:
        data = json.loads(sc.read_text())
    except Exception:
        return
    data.update(kw)
    sc.write_text(json.dumps(data, indent=2, ensure_ascii=False))
    try:
        mindmap.rebuild()
    except Exception as e:
        print(f"[Flashcards] Mind map update failed: {e}", flush=True)


def _mega_next(slot, tt):
    """The second period of a mega lecture: the same subject's lecture straight after this one (no break)."""
    if not slot or slot.get("type") != "Lecture":
        return None
    day = lecture_ai.day_slots(_dt.datetime.strptime(slot["date"], "%Y-%m-%d"), tt) if slot.get("date") else tt["slots"]
    return next((s for s in day if s["day"] == slot["day"] and s["start"] == slot["end"]
                 and s.get("mine") == slot.get("mine") and s.get("type") == "Lecture"), None)


def is_tutorial(final):
    """True for a recording that gets two infographics: a 100-min tutorial, or a mega lecture (two periods of one
    subject back to back) recorded as one file. Mega lectures recorded period by period are two lectures already."""
    d = _sidecar(final)
    try:
        if float(d.get("duration_min") or 0) < TUTORIAL_MIN:
            return False
        tt = lecture_ai.load_timetable()
        start = _dt.datetime.fromisoformat(d["recorded_start"])
        slot = lecture_ai.slot_for(start, tt)
        return bool(slot) and (slot.get("type") == "Tutorial" or _mega_next(slot, tt) is not None)
    except Exception:
        return False


def _select_only_source(uuid, name):
    js = ("(function(){var tabs=Array.from(document.querySelectorAll('.mdc-tab, [role=tab]'));"
          "var t=tabs.find(function(x){return (x.innerText||'').toLowerCase().indexOf('sources')>=0});"
          "if(t&&!t.classList.contains('mdc-tab--active')) t.click();"
          "var target=" + json.dumps(name) + ", n=0;"
          "Array.from(document.querySelectorAll('mat-checkbox')).forEach(function(c){var i=c.querySelector('input');"
          "var l=((i&&i.getAttribute('aria-label'))||'').trim(); if(!l||/select all/i.test(l)) return;"
          "var want=(l===target||l==='Select '+target)&&!n; if(want) n++;"   # listed twice (a slow upload sent again): the first copy
          "var on=c.classList.contains('mat-mdc-checkbox-checked'); if(want!==on) (c.querySelector('label')||c).click();});"
          "return n?'SELECTED':'NOT_FOUND';})()")
    for _ in range(3):
        if "SELECTED" in _nb(js, uuid):
            time.sleep(0.8)
            checked = _nb("JSON.stringify(Array.from(document.querySelectorAll('mat-checkbox.mat-mdc-checkbox-checked input'))"
                          ".map(function(i){return i.getAttribute('aria-label')}))", uuid)
            if checked.count("Select ") == 1 and name in checked:
                return True
        time.sleep(1)
    return False


def _parse_cards(text):
    m = re.search(r"\[.*\]", text or "", re.S)
    if not m:
        return None
    try:
        arr = json.loads(m.group(0))
    except Exception:
        return None
    cards = [{"q": str(c.get("q", "")).strip(), "a": str(c.get("a", "")).strip()} for c in arr if isinstance(c, dict)]
    return [c for c in cards if c["q"] and c["a"]][:8] or None


def notebooklm_flashcards(uuid, name, n="3 to 6"):
    """Ask NotebookLM's chat for flashcards from one source. Returns [{q, a}] or None."""
    cards = _parse_cards(notebooklm_ask(uuid, name, FLASH_PROMPT.format(n=n)))
    print(f"[Flashcards] {name}: {len(cards) if cards else 0} cards", flush=True)
    return cards


MINDMAP_PROMPT = ("Make a mind map of the selected source only, for revising a B.Tech civil engineering lecture. "
                  "Root = the lecture's main subject. 3 to 7 main branches for the ideas actually taught, each with "
                  "up to 5 sub-points, and at most one level below that. Labels of 2 to 7 words; put a key number or "
                  "rule in the label when there is one. Skip course admin, attendance and exam pattern. "
                  'Reply with only JSON, no other text: {"t": "root", "c": [{"t": "branch", "c": [{"t": "point"}]}]}')


def _parse_tree(text):
    m = re.search(r"\{.*\}", text or "", re.S)
    if not m:
        return None
    try:
        root = json.loads(m.group(0))
    except Exception:
        return None
    def clean(n, depth):
        if not isinstance(n, dict) or not str(n.get("t", "")).strip():
            return None
        kids = [k for k in (clean(c, depth + 1) for c in (n.get("c") or [])[:8]) if k] if depth < 3 else []
        return {"t": str(n["t"]).strip()[:80], **({"c": kids} if kids else {})}
    root = clean(root, 0)
    return root if root and root.get("c") else None


def notebooklm_mindmap(uuid, name):
    """Ask NotebookLM's chat for a mind map (a JSON tree) of one source. Returns {t, c} or None."""
    tree = _parse_tree(notebooklm_ask(uuid, name, MINDMAP_PROMPT))
    print(f"[Mind map] {name}: {len(tree['c']) if tree else 0} branches", flush=True)
    return tree


def notebooklm_ask(uuid, name, prompt):
    """Tick only this source, send a prompt to NotebookLM's chat, return the answer's text (or '')."""
    if not _select_only_source(uuid, name):
        print(f"[NotebookLM chat] Could not tick only '{name}'", flush=True)
        return ""
    count_js = "String(document.querySelectorAll('chat-message').length)"
    before = _nb(count_js, uuid)
    typed = _nb("(function(){var t=document.querySelector('textarea.query-box-input'); if(!t) return 'NO_BOX';"
                "t.focus(); t.value=" + json.dumps(prompt) + ";"
                "t.dispatchEvent(new Event('input',{bubbles:true})); return 'TYPED';})()", uuid)
    if "TYPED" not in typed:
        return ""
    time.sleep(0.8)
    sent = _nb("(function(){var b=Array.from(document.querySelectorAll('button[aria-label=Submit]')).find(function(b){"
               "return !b.disabled && b.closest('form')}); if(!b) return 'NO_SUBMIT'; b.click(); return 'SENT';})()", uuid)
    if "SENT" not in sent:
        return ""
    last, same = "", 0
    read_js = ("(function(){var m=Array.from(document.querySelectorAll('chat-message')); var l=m[m.length-1];"
               "return JSON.stringify({n:m.length, t:l?Array.from(l.querySelectorAll('labs-tailwind-structural-element-view-v2'))"
               ".map(function(e){return e.innerText||''}).join('\\n'):''});})()")
    for _ in range(90):
        time.sleep(2)
        try:
            d = json.loads(_nb(read_js, uuid))
        except Exception:
            continue
        if str(d["n"]) == before.strip():
            continue
        same = same + 1 if d["t"] and d["t"] == last else 0
        last = d["t"]
        if same >= 2:
            break
    return last


def _source_name(uuid, final, original=None):
    names = notebooklm_source_names(uuid)
    if original is None:
        original = _sidecar(final).get("original")
    return next((n for n in (Path(final).name, original, Path(final).stem) if n and n in names), None)


CARDS_TRIES = 3     # owner, 18 Dec 2026: a recording with only class chatter (DRCS L11) was asked every half hour for days


def _cards_done(d):
    """A lecture needs no more flashcard asks: it has them, or CARDS_TRIES asks already came back empty."""
    return bool(d.get("nlm_cards")) or d.get("nlm_cards_fails", 0) >= CARDS_TRIES


def lecture_flashcards(final, uuid, name):
    """Make and store NotebookLM flashcards for a lecture (needs the source in the notebook)."""
    n = "4 to 8" if is_tutorial(final) else "3 to 6"
    cards = notebooklm_flashcards(uuid, name, n)
    if cards:
        _sidecar_update(final, nlm_cards=cards, nlm_cards_at=_dt.datetime.now().isoformat(timespec="seconds"))
    else:
        fails = _sidecar(final).get("nlm_cards_fails", 0) + 1
        _sidecar_update(final, nlm_cards_fails=fails)
        if fails >= CARDS_TRIES:
            print(f"[Flashcards] {name}: gave up after {fails} tries", flush=True)
    return cards


# Tasks and IMPs (owner's request, 11 Dec 2026): what the teacher set (homework, drawings, assignments, with any deadline)
# and what they flagged as important (a sum that will come in the exam for so many marks, a point that will be in this
# unit's MCQ test). Stored as sidecar "nlm_tasks" = {"tasks": [...], "imps": [...]}, even when both are empty (asked once).
TASKS_PROMPT = ("From the selected source only (a lecture recorded on {date}, a {weekday}): list exactly what the teacher said, nothing invented. "
                "1) tasks: homework, assignments, drawings, sheets, submissions or anything to prepare that the teacher GAVE the class. "
                "For each: what to do, and the deadline if one was said (due: the date as YYYY-MM-DD worked out from the lecture date, "
                "for example 'next Monday'; \"\" if none). 2) imps: things the teacher flagged as important for exams: "
                "'this sum will come in the exam', 'remember this for the MCQ', 'this is a 7-mark question', 'very important'. "
                "For each: the point, exam: 'mcq', 'unit test', 'final' or '' if not said; marks: a number if said, else null. "
                "Quote the teacher's own emphasis in 'said' (under 15 words). Empty lists if nothing like that was said. "
                'Reply with only JSON, no other text: {{"tasks": [{{"what": "...", "due": "", "said": "..."}}], '
                '"imps": [{{"what": "...", "exam": "", "marks": null, "said": "..."}}]}}')


def _parse_tasks(text):
    m = re.search(r"\{.*\}", text or "", re.S)
    if not m:
        return None
    try:
        d = json.loads(m.group(0))
    except Exception:
        return None
    if not isinstance(d, dict) or not isinstance(d.get("tasks", []), list) or not isinstance(d.get("imps", []), list):
        return None
    tasks = [{"what": str(t.get("what", "")).strip()[:200], "due": str(t.get("due") or "").strip()[:10],
              "said": str(t.get("said") or "").strip()[:160]} for t in d.get("tasks", []) if isinstance(t, dict)]
    imps = []
    for t in d.get("imps", []):
        if not isinstance(t, dict):
            continue
        try:
            marks = float(t["marks"]) if t.get("marks") not in (None, "") else None
        except Exception:
            marks = None
        imps.append({"what": str(t.get("what", "")).strip()[:200], "exam": str(t.get("exam") or "").strip().lower()[:12],
                     "marks": marks, "said": str(t.get("said") or "").strip()[:160]})
    tasks = [t for t in tasks if t["what"] and re.fullmatch(r"(\d{4}-\d\d-\d\d)?", t["due"])][:10]
    return {"tasks": tasks, "imps": [t for t in imps if t["what"]][:12]}


def lecture_tasks(final, uuid, name):
    """Ask NotebookLM's chat for the tasks set and the IMPs flagged in one lecture; store them in the sidecar."""
    try:
        start = _dt.datetime.fromisoformat(_sidecar(final)["recorded_start"])
    except Exception:
        start = _dt.datetime.fromtimestamp(Path(final).stat().st_mtime)
    out = _parse_tasks(notebooklm_ask(uuid, name, TASKS_PROMPT.format(date=start.strftime("%Y-%m-%d"), weekday=start.strftime("%A"))))
    print(f"[Tasks] {name}: {len(out['tasks']) if out else '-'} tasks, {len(out['imps']) if out else '-'} IMPs", flush=True)
    if out is not None:
        _sidecar_update(final, nlm_tasks=out, nlm_tasks_at=_dt.datetime.now().isoformat(timespec="seconds"))
    return out


MINDMAP_TRIES = 3   # owner, 13 Dec 2026: stop re-asking NotebookLM's chat after 3 failed mind maps


def _mindmap_done(d):
    """A lecture needs no more mind-map asks: it has one, or MINDMAP_TRIES asks already failed."""
    return bool(d.get("nlm_mindmap")) or d.get("nlm_mindmap_fails", 0) >= MINDMAP_TRIES


def lecture_mindmap(final, uuid, name):
    tree = notebooklm_mindmap(uuid, name)
    if tree:
        _sidecar_update(final, nlm_mindmap=tree, nlm_mindmap_at=_dt.datetime.now().isoformat(timespec="seconds"))
    else:
        fails = _sidecar(final).get("nlm_mindmap_fails", 0) + 1
        _sidecar_update(final, nlm_mindmap_fails=fails)
        if fails >= MINDMAP_TRIES:
            print(f"[Mind map] {name}: gave up after {fails} tries", flush=True)
    return tree


def _split_tutorial(final):
    """Cut a tutorial's audio at the 50-minute mark of its slot; a mega lecture's at the end of its first period
    (55 min for the morning periods, 50 later); otherwise in the middle. Returns [part1, part2]."""
    final = Path(final)
    d = _sidecar(final)
    dur = float(d.get("duration_min") or 0) * 60
    cut = dur / 2
    try:
        start = _dt.datetime.fromisoformat(d["recorded_start"])
        slot = lecture_ai.slot_for(start, lecture_ai.load_timetable())
        sh, sm = map(int, slot["start"].split(":"))
        first = 50
        if slot.get("type") == "Lecture":   # mega lecture: the first period's own length
            eh, em = map(int, slot["end"].split(":"))
            first = (eh * 60 + em) - (sh * 60 + sm)
        mid = start.replace(hour=sh, minute=sm, second=0) + _dt.timedelta(minutes=first)
        c = (mid - start).total_seconds()
        if 0.3 * dur <= c <= 0.7 * dur:
            cut = c
    except Exception:
        pass
    folder = final.parent / "Tutorial parts"
    folder.mkdir(exist_ok=True)
    parts = [folder / f"{final.stem} - Part 1.m4a", folder / f"{final.stem} - Part 2.m4a"]
    for i, p in enumerate(parts):
        if p.exists() and p.stat().st_size > 10000:
            continue
        args = ["-t", f"{cut:.1f}"] if i == 0 else ["-ss", f"{cut:.1f}"]
        subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", str(final), *args, "-c", "copy", str(p)], check=True)
    return parts


def make_tutorial_parts(final, uuid):
    """Two infographics for a 100-min tutorial, one per 50-minute half. Returns True when both exist."""
    final = Path(final)
    pngs = [final.with_name(final.stem + "_Infographic.png"), final.with_name(final.stem + "_Infographic_2.png")]
    if pngs[0].exists() and not pngs[1].exists() and not _sidecar(final).get("tutorial_parts"):
        pngs[0].rename(final.with_name(final.stem + "_Infographic_whole.png"))   # the old single one, kept aside
    try:
        parts = _split_tutorial(final)
    except Exception as e:
        print(f"[Tutorial] Could not split {final.name}: {e}", flush=True)
        return False
    _sidecar_update(final, tutorial_parts=[str(p) for p in parts])
    for i, (part, png) in enumerate(zip(parts, pngs)):
        if png.exists():
            continue
        _job(final.stem, "generating", f"tutorial part {i + 1} of 2")
        if part.name not in notebooklm_source_names(uuid):
            notebooklm_remove_failed_source(uuid, part.name)
            if not upload_like_dashboard(part, uuid):
                return False
        if _source_state(uuid, part.name) != "READY":
            notebooklm_remove_failed_source(uuid, part.name)
            return False
        if not _draw_infographic(uuid, part, part.name, png=png, stem=final.stem):
            return False
        _record_png(final, pngs[0] if pngs[0].exists() else png)
    return all(p.exists() for p in pngs)


_cards_tried = {}


def backfill_flashcards():
    """Lectures NotebookLM already has but with no flashcards yet: make them (chat only, no upload)."""
    if _job_lock.locked() or not mac_unlocked():
        return 0
    todo = []
    for sc in BASE_DIR.glob("*/*.ai.json"):
        try:
            d = json.loads(sc.read_text())
        except Exception:
            continue
        if (_cards_done(d) and _mindmap_done(d) and "nlm_tasks" in d) or d.get("quiet") or d.get("test") or d.get("text_source") != "notebooklm" \
                or d.get("not_taken") or lecture_ai.not_taken(d.get("subject")):
            continue
        if time.time() - _cards_tried.get(str(sc), 0) < 30 * 60:   # retry a miss after half an hour
            continue
        todo.append(sc)
    done = 0
    for sc in todo[:4]:
        final = sc.with_name(sc.name[: -len(".ai.json")] + ".m4a")
        _cards_tried[str(sc)] = time.time()
        if not final.exists():
            continue
        with _job_lock:
            uuid = semester_notebook_uuid_for_file(final.stem) or _sem6_uuid()
            if not uuid or not notebooklm_ensure_tab(uuid):
                return done
            name = _source_name(uuid, final)
            if not name:
                continue
            d = _sidecar(final)
            ok = _cards_done(d) or bool(lecture_flashcards(final, uuid, name))
            ok = (_mindmap_done(d) or bool(lecture_mindmap(final, uuid, name))) and ok
            ok = ("nlm_tasks" in d or lecture_tasks(final, uuid, name) is not None) and ok
            done += ok
    return done


def make_lecture_infographic(final_path, original=None):
    """Timed wrapper: shows the on-screen timer for the whole chain."""
    final = Path(final_path)
    if final.with_name(final.stem + "_Infographic.png").exists():
        return _make_lecture_infographic(final_path, original)
    timing.begin("Infographic · " + timing.short(final.name),
                 ["open", "upload", "nlm_process", "infographic_start", "summary", "infographic_draw"])
    t0 = time.time()
    try:
        out = _make_lecture_infographic(final_path, original)
        if out:
            pipeline.record("chain_total", time.time() - t0)
        return out
    finally:
        timing.end()


def _make_lecture_infographic(final_path, original=None):
    """The whole chain for one filed lecture: upload (like the dashboard button) → infographic →
    summary → saved PNG + feed. Returns the PNG path, or None (queued / failed)."""
    final = Path(final_path)
    stem = final.stem
    original = original or _sidecar(final).get("original")   # NotebookLM keeps the phone's file name
    png = final.with_name(stem + "_Infographic.png")
    tut = is_tutorial(final)
    need_img = not png.exists() or (tut and not final.with_name(stem + "_Infographic_2.png").exists())
    if _sidecar(final).get("test"):
        log(f"Skipping {Path(final).name}: marked as a test recording")
        return
    if _sidecar(final).get("not_taken") or lecture_ai.not_taken(_sidecar(final).get("subject")):
        log(f"Skipping {Path(final).name}: not one of your subjects (timetable not_taken)")
        queue_remove(final)
        return
    need_cards = not _cards_done(_sidecar(final)) and not _sidecar(final).get("quiet")
    need_mm = not _mindmap_done(_sidecar(final)) and not _sidecar(final).get("quiet")
    need_vid = need_short(final)
    need_vid2 = tut and need_short2(final)
    if not need_img and not need_cards and not need_mm and not need_vid and not need_vid2:
        queue_remove(final)
        _job(stem, "done")
        return png
    _job(stem, "waiting", "another NotebookLM job is running" if _job_lock.locked() else "")
    with _job_lock:
        if not mac_unlocked():
            queue_add(final, "Mac locked - NotebookLM needs Chrome on screen", counts=False)
            return None
        uuid = semester_notebook_uuid_for_file(stem) or _sem6_uuid()
        if not uuid:
            _job(stem, "failed", "no NotebookLM notebook for this subject")
            return None
        _job(stem, "opening", "NotebookLM")
        with timing.step("open") as st:
            tab_ok = st.ok = bool(notebooklm_ensure_tab(uuid))
        if not tab_ok:
            queue_add(final, "NotebookLM did not open (Chrome closed or signed out?)")
            return None
        names = notebooklm_source_names(uuid)
        name = next((n for n in (final.name, original, stem) if n and n in names), None)
        if name is not None:
            timing.drop("upload")
        else:
            notebooklm_remove_failed_source(uuid, final.name)
            _job(stem, "uploading", f"Chrome takes focus for about {timing.estimate('upload')} s")
            if not upload_like_dashboard(final, uuid):
                queue_add(final, "upload did not go through (file picker did not open)")
                return None
            name = final.name
        _job(stem, "reading", "NotebookLM is processing the audio")
        with timing.step("nlm_process") as st:
            state = _source_state(uuid, name)
            st.ok = state == "READY"
        if state != "READY":
            notebooklm_remove_failed_source(uuid, name)
            queue_add(final, "NotebookLM could not read this audio (too quiet, or no speech?)"
                      if state == "ERROR" else "the upload never showed up in NotebookLM")
            return None

        if not need_img or tut:
            # flashcards (and, for a tutorial, one infographic per 50-minute half)
            if _sidecar(final).get("text_source") != "notebooklm":
                text = notebooklm_read_source(uuid, name, timeout=300)
                if text:
                    _upgrade_sidecar(final, text)
            if need_cards:
                _job(stem, "generating", "flashcards from NotebookLM")
                lecture_flashcards(final, uuid, name)
            if need_mm:
                _job(stem, "generating", "mind map from NotebookLM")
                lecture_mindmap(final, uuid, name)
            if "nlm_tasks" not in _sidecar(final) and not _sidecar(final).get("quiet"):
                _job(stem, "generating", "tasks and IMPs from NotebookLM")
                lecture_tasks(final, uuid, name)
            if need_img and not make_tutorial_parts(final, uuid):
                queue_add(final, "a tutorial half's infographic did not finish")
                return None
            if need_vid:
                _job(stem, "generating", "starting the NotebookLM Short")
                start_lecture_short(final, uuid, name)
            if need_short2(final):      # the second half gets its own Short (its Part 2 source)
                part2 = Path(_sidecar(final)["tutorial_parts"][1])
                p2name = _part_source_name(notebooklm_source_names(uuid), part2)
                if p2name:
                    part2 = part2.with_name(p2name)
                if p2name or _source_state(uuid, part2.name) == "READY":
                    _job(stem, "generating", "starting the NotebookLM Short of Part 2")
                    start_lecture_short(final, uuid, part2.name, part="2")
            queue_remove(final)
            _job(stem, "done")
            return png if png.exists() else None

        _job(stem, "generating", "starting the infographic")

        def while_it_draws():
            if need_vid:   # drawn alongside the infographic; shorts_collector_thread saves it
                _job(stem, "generating", "starting the NotebookLM Short while the infographic draws")
                start_lecture_short(final, uuid, name)
            _job(stem, "generating", "reading the summary while NotebookLM draws (3-8 min)")
            with timing.step("summary") as st:
                text = notebooklm_read_source(uuid, name, timeout=300)
                st.ok = bool(text)
            if text:
                _upgrade_sidecar(final, text)
            if need_cards:
                lecture_flashcards(final, uuid, name)      # NotebookLM's chat, while it draws
            if need_mm:
                lecture_mindmap(final, uuid, name)
            if "nlm_tasks" not in _sidecar(final) and not _sidecar(final).get("quiet"):
                lecture_tasks(final, uuid, name)           # homework set and exam IMPs flagged in class
            if need_vid and YOUTUBE_ON:
                ask_youtube_meta(final, uuid, name)       # ready for the upload as soon as the Short is saved

        png = _draw_infographic(uuid, final, name, on_started=while_it_draws)
        if not png:
            queue_add(final, f"infographic failed {INFOGRAPHIC_TRIES} times in NotebookLM (each failed one deleted)")
            return None
        _record_png(final, png)
        queue_remove(final)
        _job(stem, "done")
        return png


SHORTS_ON = os.environ.get("LECTURE_AUTO_SHORT", "1") != "0"


def _short_path(final, part=""):
    """part '' = the lecture's Short; '2' = a tutorial's Part 2 Short (_Short2.mp4, sidecar keys short2_*)."""
    return Path(final).with_name(Path(final).stem + f"_Short{part}.mp4")


def need_short(final):
    sc = _sidecar(final)
    return SHORTS_ON and not _short_path(final).exists() and not sc.get("quiet") and not sc.get("no_short") \
        and not sc.get("short_pending")


def _part_source_name(names, part):
    """A tutorial half's name in NotebookLM. NotebookLM keeps the name it was uploaded with, and the hub never renames
    sources, so a lecture refiled afterwards (DRCS L06 was first filed as 'ST L02 - Software Tools…', 9 Dec 2026)
    has its halves under the old name: match on the recording's date, time and part ('2026-12-09 Wed 0950 - Part 2.m4a')."""
    part = Path(part)
    if part.name in names:
        return part.name
    m = re.search(r"\d{4}-\d\d-\d\d \w{3} \d{4} - Part \d\.m4a$", part.name)
    hits = [n for n in names if m and n.endswith(m.group(0))]
    return hits[0] if len(hits) == 1 else ""


def need_short2(final):
    """A tutorial (two halves, two infographics) also gets a Short of its Part 2 (owner, 11 Dec 2026):
    the lecture's own Short covers the first half's source or the whole recording, this one the second half."""
    sc = _sidecar(final)
    parts = sc.get("tutorial_parts") or []
    return SHORTS_ON and len(parts) == 2 and Path(parts[1]).exists() and not _short_path(final, "2").exists() \
        and not sc.get("quiet") and not sc.get("no_short") and not sc.get("short2_pending")


def start_lecture_short(final, uuid, name, part=""):
    """Start this lecture's Short (Studio -> Video Overview -> Short, only this source) and return at once:
    it is drawn while the infographic is, and shorts_collector_thread saves it when ready.
    Returns 'started', 'later' (usage full: booked with Generate later, or retried in 3 h) or 'failed'."""
    final = Path(final)
    plog = lambda m: print(m, flush=True)
    def failed():   # try again later (the collector, every 3 h), 3 times at most: before 17 Dec 2026 it was just forgotten
        n = ((_sidecar(final).get(f"short{part}_pending") or {}).get("fails") or 0) + 1
        _sidecar_update(final, **{f"short{part}_pending": None if n > 3 else {
            "uuid": uuid, "name": name, "vidx": None, "state": "retry", "fails": n, "at": int(time.time())}})
        plog(f"[Short] {final.stem}: start failed ({n}), " + ("giving up" if n > 3 else "will try again in 3 h"))
        return "failed"

    before = shorts.videos(_nb, uuid)
    if before is None:
        return failed()
    r = shorts.start_short(_nb, uuid, name, log=plog)
    if r == "failed":       # e.g. stuck on 'STUDIO_TAB' (11 Dec 2026): close what's open, reload the tab, try once more
        notebooklm_clear_overlays(uuid)
        notebooklm_ensure_tab(uuid)
        time.sleep(3)
        r = shorts.start_short(_nb, uuid, name, log=plog)
    if r in ("started", "later"):
        # its place among the notebook's videos, oldest first (videos are never deleted, so this stays put).
        # Wait until it is listed: Studio can take several seconds, and the next start's count must include it.
        vidx = None
        for _ in range(15):
            time.sleep(2)
            if len(shorts.videos(_nb, uuid) or []) > len(before):
                vidx = len(before)
                break
        _sidecar_update(final, **{f"short{part}_pending": {"uuid": uuid, "name": name, "vidx": vidx, "state": r,
                                                            "at": int(time.time())}})
        return r
    if r == "usage_full":   # no Generate later button: the collector tries again in 3 hours
        _sidecar_update(final, **{f"short{part}_pending": {"uuid": uuid, "name": name, "vidx": None, "state": "retry",
                                                            "at": int(time.time())}})
        return "later"
    return failed()


SHORT_RETRY_S = 3 * 3600


def _pending_shorts():
    out = []
    for sc in lecture_ai.BASE_DIR.glob("*/*.ai.json"):
        try:
            d = json.loads(sc.read_text())
        except Exception:
            continue
        for part in ("", "2"):
            if d.get(f"short{part}_pending") and not d.get("no_short"):
                out.append((sc.with_name(sc.name[:-len(".ai.json")] + ".m4a"), {**d[f"short{part}_pending"], "part": part}))
    return out


_src_warned = 0.0
SHORTS_SEEN = lecture_ai.BASE_DIR / ".shorts_seen.json"   # ready videos already matched to a lecture (or not ours)


def collect_shorts():
    """Save every pending Short NotebookLM has finished. Each ready video's source (menu -> View sources) says
    which lecture it is: Studio's list order can't be trusted (booked "after 6pm" entries sit out of order)."""
    pend = _pending_shorts()
    if not pend:
        return 0
    try:
        seen = set(json.loads(SHORTS_SEEN.read_text()))
    except Exception:
        seen = set()
    saved = 0
    plog = lambda m: print(m, flush=True)
    with _job_lock:
        for uuid in sorted({p["uuid"] for _, p in pend}):
            mine = {p["name"]: (f, p["part"]) for f, p in pend if p["uuid"] == uuid and f.exists()}
            if not mine or not notebooklm_ensure_tab(uuid):
                continue
            for _round in range(len(mine) + 1):
                vs = shorts.videos(_nb, uuid) or []
                todo = [v for v in vs if v["state"] == "ready" and shorts.key_of(v) and shorts.key_of(v) not in seen]
                if not todo or not mine:
                    break
                v, key = todo[0], shorts.key_of(todo[0])
                src = shorts.video_source(_nb, uuid, v["i"])
                final, part = mine.pop(src, (None, ""))
                if final is None:
                    if src:
                        seen.add(key)      # another lecture's, already saved, or made by hand
                    else:              # could not read its source now: try next minute (say so every 30 min)
                        global _src_warned
                        if time.time() - _src_warned > 1800:
                            _src_warned = time.time()
                            plog(f"[Short] Could not read which lecture '{shorts.title_of(v)}' is from (NotebookLM's menu changed?)")
                        break
                elif _short_path(final, part).exists():
                    seen.add(key)
                    _sidecar_update(final, **{f"short{part}_pending": None})
                else:
                    _job(final.stem, "saving", "the NotebookLM Short" + (" (Part 2)" if part else ""))
                    dest = _short_path(final, part)
                    secs = shorts.download_short(_nb, uuid, v["i"], dest, log=plog)
                    if not secs:
                        break
                    seen.add(key)
                    pend = _sidecar(final).get(f"short{part}_pending") or {}
                    if pend.get("state") == "started" and pend.get("at") and time.time() - pend["at"] < 1800:
                        # longer means it sat ready but unsaved (e.g. the collector was stuck): not a real drawing time
                        pipeline.record("short_total", time.time() - pend["at"])
                    _sidecar_update(final, **{f"short{part}": str(dest), f"short{part}_secs": secs,
                                              f"short{part}_title": shorts.title_of(v), f"short{part}_pending": None})
                    show_macos_notification(title="🎬 Lecture short ready", message=final.stem,
                                            subtitle=f"{shorts.title_of(v)} · {int(secs)} s")
                    _job(final.stem, "done")
                    saved += 1
                SHORTS_SEEN.write_text(json.dumps(sorted(seen), ensure_ascii=False))
            # usage was full and there was no Generate later: start it again every 3 hours
            for name, (final, part) in mine.items():
                p = _sidecar(final).get(f"short{part}_pending") or {}
                if p.get("state") == "retry" and time.time() - p.get("tried", p.get("at", 0)) >= SHORT_RETRY_S:
                    start_lecture_short(final, uuid, name, part)
                    q = _sidecar(final).get(f"short{part}_pending") or {}
                    if q:
                        _sidecar_update(final, **{f"short{part}_pending": {**q, "tried": int(time.time())}})
    if saved:
        try:
            import mindmap
            mindmap.rebuild()        # the planner's day card and the app show the new Shorts straight away
        except Exception as e:
            plog(f"[Short] lecture list not rebuilt: {e}")
    return saved


YOUTUBE_ON = os.environ.get("LECTURE_AUTO_YOUTUBE", "1") != "0"
YT_RETRY_S = 3600
# Owner's rule (14 Dec 2026): a Short uploaded on day D is scheduled on D+1 to go public on D+2 at this time.
# Shorts uploaded before YT_SCHEDULE_FROM stay as they are (the owner publishes those). Sidecar `no_publish` skips one.
YT_SCHEDULE_FROM = "2026-12-09"   # college started 9 Dec (owner, 14 Dec 2026)
YT_PUBLISH_AT = (18, 0)


def ask_youtube_meta(final, uuid, name, u=None):
    """NotebookLM's chat writes the Short's YouTube title, description and tags (cached in the sidecar). Asked in
    the lecture chain while the infographic draws, so the upload later needs no NotebookLM step; the unit is
    included when the feed already knows it."""
    final = Path(final)
    meta = _sidecar(final).get("short_yt_meta")
    if meta:
        return meta
    code = final.stem.split()[0].upper()
    tt = lecture_ai.load_timetable()["subjects"].get(code, {})
    subj = f"{code} ({tt.get('name', code)})"
    u = u or {}
    un = u.get("unitName") if u.get("unitName") not in (None, "", "From your lectures") else ""
    unit = (f", unit {u['unit']}" + (f": {un}" if un else "")) if u.get("unit") else ""
    _job(final.stem, "generating", "YouTube title, description and tags (NotebookLM)")
    meta = youtube.parse_meta(notebooklm_ask(uuid, name, youtube.META_PROMPT.format(subj=subj, unit=unit)))
    if meta:
        _sidecar_update(final, short_yt_meta=meta)
    return meta


def _record_saved_short(final, saved):
    """An "unfinished" upload that was really saved already: keep what Studio says about it. A video still to go public
    is private until then, so the feed needs short_yt_pub to play the Mac's own file meanwhile."""
    vis = saved.get("vis")
    if vis == "public":
        _sidecar_update(final, short_yt_vis="public")
    elif vis == "scheduled":
        try:
            _sidecar_update(final, short_yt_vis="scheduled",
                            short_yt_pub=time.mktime(time.strptime(saved.get("when", ""), "%d %b %Y %I:%M %p")))
        except ValueError:      # date not read: stays "unlisted" so schedule_due_shorts reads it tomorrow
            _sidecar_update(final, short_yt_pub=time.time() + 2 * 86400)


def upload_lecture_short(final):
    """Publish one saved Short on YouTube: unit playlist, NotebookLM's title/description/tags.
    Returns the video id, '' on failure, or None when it has to wait (unit not known yet, feed not up)."""
    final = Path(final)
    sc = _sidecar(final)
    rel = final.relative_to(lecture_ai.BASE_DIR).as_posix()
    u = youtube.unit_of(rel)
    mid = youtube.short_media_id(rel)
    if not u.get("unit") or not mid:
        return None          # the feed has not linked this lecture to the syllabus yet (it retries every 3 h)
    plog = lambda m: print(m, flush=True)
    meta = sc.get("short_yt_meta")
    if not meta:
        with _job_lock:          # NotebookLM's tab is shared with the lecture chain; Studio is its own tab
            uuid = semester_notebook_uuid_for_file(final.stem) or _sem6_uuid()
            if not uuid or not notebooklm_ensure_tab(uuid):
                return None
            names = notebooklm_source_names(uuid)
            name = next((n for n in (final.name, sc.get("original"), final.stem + ".m4a") if n and n in names), None)
            if not name:
                return ""
            meta = ask_youtube_meta(final, uuid, name, u)
        if not meta:
            plog(f"[YouTube] NotebookLM gave no usable metadata for {final.stem}")
            return ""
    tt = lecture_ai.load_timetable()["subjects"].get(u["subject"].upper(), {})
    pl = youtube.playlist_name(u)
    pl_desc = (f"1-minute Shorts from my B.Tech Civil (semester 6) lectures, made with NotebookLM: "
               f"{tt.get('name', u['subject'].upper())} ({u.get('code') or tt.get('code', '')}), Unit {u['unit']}"
               + (f" - {u['unitName']}" if u.get("unitName") not in (None, "", "From your lectures") else "") + ". In lecture order.")
    _job(final.stem, "uploading", "the Short to YouTube")
    t_up = time.time()
    # an upload left unfinished is continued, never uploaded a second time (PPV L05, 15 Dec 2026)
    draft = sc.get("short_yt_draft") or ""
    if draft and (sc.get("short_yt_draft_fails") or 0) >= 3:
        plog(f"[YouTube] The unfinished upload {draft} can't be opened any more: uploading {final.stem} afresh")
        draft = ""
    vid = youtube.upload(mid, final.stem + ".mp4", meta, pl, pl_desc, log=plog, draft=draft,
                         on_draft=lambda v: _sidecar_update(final, short_yt_draft=v, short_yt_draft_fails=0))
    saved = dict(youtube.LAST_SAVED) if vid else {}
    if saved.get("vis") == "private":       # someone made it private: never schedule it, and don't upload a second copy
        _sidecar_update(final, no_youtube=True)
        plog(f"[YouTube] {vid} is private in Studio: left alone, {final.stem} is not uploaded again")
        _job(final.stem, "done")
        return vid
    if vid:
        if not saved:
            pipeline.record("youtube_total", time.time() - t_up)
        _yt_fails.pop(str(final), None)
        _yt_next.pop(str(final), None)
        _sidecar_update(final, short_yt_draft=None, short_yt_pl_ok=youtube.LAST_PLAYLIST_OK)
        _sidecar_update(final, short_yt=vid, short_yt_title=meta["title"], short_yt_playlist=pl,
                        short_yt_vis="unlisted", short_yt_at=time.time())
        if saved:
            _record_saved_short(final, saved)
        show_macos_notification(title="▶️ Short on YouTube (unlisted)", message=meta["title"], subtitle=pl)
        try:
            import mindmap
            mindmap.rebuild()        # the app and planner pick up the YouTube id
        except Exception as e:
            plog(f"[YouTube] lecture list not rebuilt: {e}")
        _job(final.stem, "done")
    elif vid == "":
        # a failed upload must not look like one still going (the time bar waited for it, 11 Dec 2026)
        why = youtube.LAST_ERROR or "it did not go through"
        if "did not open in Studio" in why:
            _sidecar_update(final, short_yt_draft_fails=(_sidecar(final).get("short_yt_draft_fails") or 0) + 1)
        n = _yt_fails[str(final)] = _yt_fails.get(str(final), 0) + 1
        _yt_next[str(final)] = time.time() + YT_FAIL_WAITS[min(n, len(YT_FAIL_WAITS)) - 1]
        at = time.strftime("%H:%M", time.localtime(_yt_next[str(final)]))
        _job(final.stem, "failed", f"YouTube upload: {why}; tries again at {at}")
        if n == len(YT_FAIL_WAITS):
            show_macos_notification(title="⚠️ Short not on YouTube yet", message=why, subtitle=final.stem)
    return vid


_yt_fails, _yt_next = {}, {}             # upload failures in a row, and when each may be tried again
YT_FAIL_WAITS = (15 * 60, 15 * 60, 3 * 3600)   # was always 3 h; each try already reloads Studio and tries twice


def fix_playlists(rows, tried):
    """A Short that went up without reaching its unit playlist is added to it here, until it sticks."""
    for final, d in rows:
        vid, pl = d.get("short_yt"), d.get("short_yt_playlist")
        if _yt_paused() or not vid or not pl or d.get("short_yt_pl_ok") is not False:
            continue
        key = "pl:" + vid
        if time.time() - tried.get(key, 0) < YT_RETRY_S:
            continue
        tried[key] = time.time()
        if youtube.add_to_playlist(vid, pl, "", log=lambda x: print(x, flush=True)):
            _sidecar_update(final, short_yt_pl_ok=True)


def _yt_paused():
    return (lecture_ai.BASE_DIR / ".youtube_paused").exists()   # touch this file to stop uploads


def pipeline_status():
    """The whole run's progress and time left (pipeline.py), for the app's and planner's time bar."""
    cut = time.time() - 2 * 86400
    rows = []
    for sc in lecture_ai.BASE_DIR.glob("*/*.ai.json"):
        try:
            if sc.stat().st_mtime < cut:
                continue
            rows.append((sc.with_name(sc.name[:-len(".ai.json")] + ".m4a"), json.loads(sc.read_text())))
        except Exception:
            pass
    known = {}
    def unit_known(final):
        k = str(final)
        if k not in known:
            known[k] = bool(youtube.unit_of(final.relative_to(lecture_ai.BASE_DIR).as_posix()).get("unit"))
        return known[k]
    return pipeline.status(JOBS, rows, YOUTUBE_ON and not _yt_paused(), timing.snapshot(), unit_known,
                           queue=_load_queue(), queue_from=QUEUE_FROM)


def schedule_due_shorts(rows, tried):
    """Owner's rule (14 Dec 2026): uploaded on D, scheduled on D+1 to go public on D+2 at YT_PUBLISH_AT."""
    today = time.strftime("%Y-%m-%d")
    h, m = YT_PUBLISH_AT
    at = f"{(h - 1) % 12 + 1}:{m:02d} {'AM' if h < 12 else 'PM'}"
    for final, d in rows:
        if _yt_paused():
            return
        vid = d.get("short_yt")
        if not vid or d.get("short_yt_vis") != "unlisted" or d.get("no_publish") or d.get("short_yt_issue"):
            continue
        up = time.strftime("%Y-%m-%d", time.localtime(d.get("short_yt_at") or 0))
        if not (YT_SCHEDULE_FROM <= up < today):
            continue
        key = "sched:" + vid
        if time.time() - tried.get(key, 0) < YT_RETRY_S:
            continue
        tried[key] = time.time()
        res = youtube.schedule_tomorrow(vid, at=at, log=lambda x: print(x, flush=True))
        if res.startswith("Already"):       # scheduled earlier in Studio: keep that date, just record it
            try:
                pub = time.mktime(time.strptime(res[len("Already "):], "%d %b %Y %I:%M %p"))
            except ValueError:
                pub = 0
            _sidecar_update(final, short_yt_vis="scheduled", short_yt_pub=pub)
        elif res.startswith("Scheduled"):
            t = time.localtime(time.time() + 86400)
            pub = time.mktime((t.tm_year, t.tm_mon, t.tm_mday, h, m, 0, 0, 0, -1))
            _sidecar_update(final, short_yt_vis="scheduled", short_yt_pub=pub, short_yt_sched_at=time.time())
            show_macos_notification(title="🗓 Short scheduled", message=d.get("short_yt_title") or final.stem,
                                    subtitle=f"public tomorrow {at}")
        elif res == "PUBLIC":
            _sidecar_update(final, short_yt_vis="public")
        elif res == "ISSUE":
            _sidecar_update(final, short_yt_issue=True)
        else:
            continue
        try:
            import mindmap
            mindmap.rebuild()
        except Exception as e:
            print(f"[YouTube] lecture list not rebuilt: {e}", flush=True)


def youtube_thread():
    """Uploads saved Shorts as Unlisted, back to back (they play in the app straight away). The owner
    publishes the ones they like in Studio themselves (their choice, 10 Dec 2026)."""
    time.sleep(150)
    tried = {}
    while True:
        busy = False
        try:
            if YOUTUBE_ON and not _yt_paused() and mac_unlocked():
                rows = []
                for sc in sorted(lecture_ai.BASE_DIR.glob("*/*.ai.json")):
                    try:
                        rows.append((sc.with_name(sc.name[:-len(".ai.json")] + ".m4a"), json.loads(sc.read_text())))
                    except Exception:
                        pass
                # 1. upload the next one (the NotebookLM lock is only taken for its title/description)
                for final, d in rows:
                    if _yt_paused():
                        break
                    if _job_lock.locked() and not d.get("short_yt_meta"):
                        continue        # needs NotebookLM's chat for its title: after the lecture line
                    if d.get("short_yt") or d.get("no_youtube") or not _short_path(final).exists():
                        continue
                    if time.time() < _yt_next.get(str(final), 0):
                        continue
                    vid = upload_lecture_short(final)
                    if not vid and time.time() >= _yt_next.get(str(final), 0):     # nothing set by a failed upload
                        _yt_next[str(final)] = time.time() + (YT_RETRY_S if vid is None else 3 * YT_RETRY_S)
                    if vid:
                        busy = True    # straight on to the next one
                        break
                # 2. schedule yesterday's (and any missed earlier) uploads to go public tomorrow
                if not busy:
                    schedule_due_shorts(rows, tried)
                    fix_playlists(rows, tried)
        except Exception as e:
            print(f"[YouTube] error: {e}", flush=True)
        time.sleep(60 if busy else 120)   # 60 s: Studio settles after an upload (back-to-back failed, 14 Dec 2026)


def shorts_collector_thread():
    """Every minute: save the Shorts NotebookLM has finished (Mac unlocked, no other NotebookLM job running)."""
    time.sleep(90)
    while True:
        try:
            if SHORTS_ON and mac_unlocked() and not _job_lock.locked():
                collect_shorts()
        except Exception as e:
            print(f"[Short] Collector error: {e}", flush=True)
        time.sleep(60)


def refresh_summary(final):
    """Read NotebookLM's summary again for a lecture already in the notebook (fixes a bad read)."""
    final = Path(final)
    with _job_lock:
        uuid = semester_notebook_uuid_for_file(final.stem) or _sem6_uuid()
        if not uuid or not notebooklm_ensure_tab(uuid):
            return False
        try:
            original = json.loads(final.with_suffix(".ai.json").read_text()).get("original")
        except Exception:
            original = None
        names = notebooklm_source_names(uuid)
        name = next((n for n in (final.name, original, final.stem) if n and n in names), None)
        text = name and notebooklm_read_source(uuid, name, timeout=120)
        if not text:
            print(f"[NotebookLM] No summary for {final.stem}", flush=True)
            return False
        _upgrade_sidecar(final, text, force=True)
        return True


def start_lecture_infographic(final_path, original=None):
    threading.Thread(target=make_lecture_infographic, args=(final_path, original), daemon=True).start()


def run_queue(force=False, retries_only=False):
    """Run queued lectures one by one (force = the feed's button: ignore the 17:15 rule and retry delays).
    retries_only: just the ones that already reached NotebookLM and failed there (a failed infographic):
    those retry any time of day once their wait is over (owner, 11 Dec 2026)."""
    q = _load_queue()
    now = int(time.time())
    due = [x for x in q if force or (x.get("next_try", 0) <= now and (not retries_only or x.get("tries", 0) >= 1))]
    if not due or not mac_unlocked():
        return 0
    show_macos_notification(title="📤 NotebookLM queue",
                            message=f"{len(due)} lecture(s): upload + infographic",
                            subtitle="Chrome will take focus for a moment")
    for it in due:
        p = Path(it["path"])
        if not p.exists():
            queue_remove(p)
            continue
        make_lecture_infographic(p)
    return len(due)


def notebooklm_queue_thread():
    """From 17:15 each day, run the queue whenever the Mac is unlocked (checked every minute). Before 17:15 only
    the retries of lectures that already reached NotebookLM (a failed infographic) run."""
    while True:
        try:
            now = time.localtime()
            if not _job_lock.locked() and _load_queue():
                run_queue(retries_only=(now.tm_hour, now.tm_min) < QUEUE_FROM)
            backfill_flashcards()          # chat only: no upload, so any time the Mac is unlocked
        except Exception as e:
            print(f"[Queue] error: {e}", flush=True)
        time.sleep(60)


def handle_notebook_open_and_prep(subject_key_or_name, file_name=None):
    """
    1. Finds corresponding notebook link.
    2. Locates target subject folder and audio file.
    3. Copies absolute file path to macOS clipboard.
    4. Opens Chrome in a new window on the LEFT side.
    5. Opens Finder on the RIGHT side with the file highlighted.
    6. Asynchronously automates 'Upload files' and file picker in background.
    """
    nb_info = get_notebook_info_for_subject(subject_key_or_name)
    url = nb_info["url"]

    # Locate directory matching canonical name or keywords
    canonical = get_canonical_folder_name(subject_key_or_name)
    matched_dir = None
    if (BASE_DIR / canonical).is_dir():
        matched_dir = BASE_DIR / canonical
    elif (BASE_DIR / subject_key_or_name).is_dir():
        matched_dir = BASE_DIR / subject_key_or_name
    else:
        for d in sorted(BASE_DIR.iterdir()):
            if d.is_dir():
                d_lower = d.name.lower()
                # Whole word match on keywords so 'te' never matches 'architecture'
                if any(re.search(rf"\b{re.escape(kw)}\b", d_lower) for kw in nb_info["keywords"]):
                    matched_dir = d
                    break

    if not matched_dir:
        matched_dir = BASE_DIR / canonical
        matched_dir.mkdir(parents=True, exist_ok=True)

    # Locate audio file
    target_file = None
    if file_name:
        f = matched_dir / file_name
        if f.exists():
            target_file = f

    if not target_file:
        files = sorted(matched_dir.glob("*.m4a"), key=lambda p: p.stat().st_mtime, reverse=True)
        if files:
            target_file = files[0]

    if target_file and target_file.exists():
        copy_to_clipboard(str(target_file))
        open_split_windows(url, target_file, is_file=True, notebook_uuid=nb_info.get("uuid"))
        show_macos_notification(
            title="📋 Audio Path Copied!",
            message=f"{target_file.name}",
            subtitle="Chrome Top-Left • Finder on Right"
        )
        # Launch hands-free auto upload in background
        threading.Thread(target=automate_notebooklm_upload, args=(target_file,), daemon=True).start()
    else:
        copy_to_clipboard(str(matched_dir))
        open_split_windows(url, matched_dir, is_file=False, notebook_uuid=nb_info.get("uuid"))

    return {
        "status": "ok",
        "subject": nb_info["title"],
        "url": url,
        "copied_path": str(target_file) if target_file else str(matched_dir),
        "filename": target_file.name if target_file else None
    }

def get_todays_recordings():
    """Find all lecture recordings modified or created today."""
    today_str = time.strftime("%Y-%m-%d")
    results = {}
    for subject_dir in sorted(BASE_DIR.iterdir()):
        if subject_dir.is_dir():
            files = []
            for f in sorted(subject_dir.glob("*.m4a"), key=lambda p: p.stat().st_mtime, reverse=True):
                mod_date = time.strftime("%Y-%m-%d", time.localtime(f.stat().st_mtime))
                if mod_date == today_str:
                    files.append(f)
            if files:
                results[subject_dir.name] = files
    return results

def trigger_daily_review(force=False):
    """Checks recordings from today and prompts user with specific NotebookLM links."""
    todays = get_todays_recordings()
    if not todays and not force:
        print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] Daily check at 17:00: No recordings today.")
        return False

    subjects = list(todays.keys())
    if not subjects:
        subjects = ["Engineering Hydrology", "TE"]

    subj_list_str = ", ".join(subjects)
    print(f"📢 Triggering 17:00 Daily Reminder for: {subj_list_str}")

    show_macos_notification(
        title="📚 17:00 Review Time!",
        message=f"Today's lectures ready: {subj_list_str}",
        subtitle="Opening Today's Dashboard...",
        open_dashboard=True
    )

    btn_label = "Open Notebooks"
    osascript_code = f'''
    tell application "System Events"
        activate
        set response to display dialog "Today's recorded lectures ({subj_list_str}) are synced on your Mac!\\n\\nReady to upload to Gemini NotebookLM?" with title "🎓 College Lecture Daily Review" buttons {{"Later", "{btn_label}"}} default button "{btn_label}" with icon note giving up after 120
        if button returned of response is "{btn_label}" then
            tell application "Finder"
                activate
                open POSIX file "{str(BASE_DIR)}"
                delay 0.3
                set win to front Finder window
                set bounds of win to {{820, 50, 1420, 850}}
            end tell
        end if
    end tell
    '''
    try:
        res = subprocess.run(["/usr/bin/osascript", "-e", osascript_code], capture_output=True, text=True)
        if btn_label in res.stdout:
            for s in subjects:
                handle_notebook_open_and_prep(s)
            return True
    except Exception as e:
        print(f"Error displaying dialog: {e}")

    return False

def daily_1700_scheduler_thread():
    """Background thread that monitors clock and triggers review at 17:00 every day."""
    last_triggered_date = ""
    while True:
        try:
            now = time.localtime()
            current_date = time.strftime("%Y-%m-%d", now)
            if now.tm_hour == 17 and now.tm_min == 0 and last_triggered_date != current_date:
                last_triggered_date = current_date
                trigger_daily_review(force=False)
            time.sleep(30)
        except Exception as e:
            print(f"Scheduler error: {e}", file=sys.stderr)
            time.sleep(60)

class LectureSyncHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        print(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {self.address_string()} - {format % args}")

    def _send_json(self, status_code, data):
        response = json.dumps(data).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(response)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(response)

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, HEAD")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.end_headers()

    def do_HEAD(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        if path.startswith("/media/"):
            rel_path = urllib.parse.unquote(path[7:])
            full_path = (BASE_DIR / rel_path).resolve()
            if full_path.exists() and str(full_path).startswith(str(BASE_DIR)):
                content_type = "image/png" if full_path.suffix.lower() in (".png", ".jpg", ".jpeg") else "audio/mp4"
                self.send_response(200)
                self.send_header("Content-Type", content_type)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.send_header("Content-Length", str(full_path.stat().st_size))
                self.end_headers()
                return
            self.send_error(404, "Media Not Found")
            return
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        if path == "/ping":
            self._send_json(200, {
                "status": "ok",
                "service": "LectureSync Mac Hub",
                "hostname": os.uname().nodename,
                "port": PORT,
                "time": time.time()
            })
            return

        if path == "/list":
            lectures = {}
            for subject_dir in sorted(BASE_DIR.iterdir()):
                if subject_dir.is_dir():
                    subject_name = subject_dir.name
                    files = []
                    for f in sorted(subject_dir.glob("*.m4a"), key=lambda p: p.stat().st_mtime, reverse=True):
                        nb_info = get_notebook_info_for_subject(subject_name)
                        files.append({
                            "name": f.name,
                            "size_bytes": f.stat().st_size,
                            "size_mb": round(f.stat().st_size / (1024 * 1024), 2),
                            "modified": time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(f.stat().st_mtime)),
                            "notebook_url": nb_info["url"],
                            "notebook_title": nb_info["title"],
                            "full_path": str(f)
                        })
                    lectures[subject_name] = files
            self._send_json(200, {"base_dir": str(BASE_DIR), "subjects": lectures})
            return

        # Main interactive endpoint: Copies path to clipboard, opens Finder top-right, and opens NotebookLM
        if path == "/open-notebook-action":
            key = query.get("key", [None])[0]
            subject = query.get("subject", [None])[0]
            filename = query.get("file", [None])[0]
            target = key or subject or "General"
            res = handle_notebook_open_and_prep(target, file_name=filename)
            self._send_json(200, res)
            return

        if path == "/trigger-review":
            threading.Thread(target=trigger_daily_review, kwargs={"force": True}).start()
            self._send_json(200, {"status": "triggered_1700_review"})
            return

        if path == "/open-folder":
            subject = query.get("subject", [None])[0]
            target_path = BASE_DIR / subject if subject else BASE_DIR
            open_finder_top_right(target_path, is_file=False)
            self._send_json(200, {"status": "opened_folder", "path": str(target_path)})
            return

        if path.startswith("/media/"):
            rel_path = urllib.parse.unquote(path[7:])
            full_path = (BASE_DIR / rel_path).resolve()
            if full_path.exists() and str(full_path).startswith(str(BASE_DIR)):
                content_type = "image/png" if full_path.suffix.lower() in (".png", ".jpg", ".jpeg") else "audio/mp4"
                self.send_response(200)
                self.send_header("Content-Type", content_type)
                self.send_header("Access-Control-Allow-Origin", "*")
                self.send_header("Content-Length", str(full_path.stat().st_size))
                self.end_headers()
                with open(full_path, "rb") as f:
                    self.wfile.write(f.read())
                return
            self.send_error(404, "Media Not Found")
            return

        if path == "/api/copy-image":
            img_rel = query.get("path", [None])[0]
            if img_rel:
                full_img = (BASE_DIR / img_rel).resolve()
                if full_img.exists() and str(full_img).startswith(str(BASE_DIR)):
                    copy_script = f'''set the clipboard to (read (POSIX file "{full_img}") as «class PNGf»)'''
                    subprocess.run(["/usr/bin/osascript", "-e", copy_script], check=False)
                    show_macos_notification(
                        title="📋 Image Copied to Clipboard!",
                        message=f"{full_img.name}",
                        subtitle="Ready to paste into Obsidian, Notes, or Messages"
                    )
                    self._send_json(200, {"status": "copied", "file": full_img.name})
                    return
            self._send_json(400, {"error": "Invalid image path"})
            return

        if path == "/api/generate-infographic":
            target_file = query.get("file", [None])[0]
            subject = query.get("subject", [None])[0]
            if not target_file:
                all_m4a = []
                for d in BASE_DIR.iterdir():
                    if d.is_dir() and (not subject or subject.lower() in d.name.lower()):
                        for f in d.glob("*.m4a"):
                            all_m4a.append(f)
                if all_m4a:
                    all_m4a.sort(key=lambda x: x.stat().st_mtime, reverse=True)
                    target_file = all_m4a[0].name
            if target_file:
                automate_infographic_generation(target_file)
                self._send_json(200, {"status": "started", "file": target_file})
            else:
                self._send_json(404, {"error": "No audio file found"})
            return

        if path == "/api/make-infographic":
            final = find_lecture_audio(query.get("file", [""])[0])
            if not final:
                self._send_json(404, {"error": "lecture not found"})
                return
            if query.get("queue", ["0"])[0] == "1":
                queue_add(final, "queued from the feed", counts=False)
            else:
                start_lecture_infographic(final)
            self._send_json(200, {"status": "started", "file": final.name, "unlocked": mac_unlocked()})
            return

        if path == "/api/refresh-summary":
            final = find_lecture_audio(query.get("file", [""])[0])
            if not final:
                self._send_json(404, {"error": "lecture not found"})
                return
            threading.Thread(target=refresh_summary, args=(final,), daemon=True).start()
            self._send_json(200, {"status": "started", "file": final.name})
            return

        if path == "/api/automation-times":
            self._send_json(200, timing.history())
            return

        if path == "/api/pipeline":
            self._send_json(200, pipeline_status())
            return

        if path == "/api/infographic-jobs":
            self._send_json(200, {"jobs": JOBS, "queue": _load_queue(), "unlocked": mac_unlocked(), "now": timing.snapshot(),
                                  "busy": _job_lock.locked(), "queue_from": "%02d:%02d" % QUEUE_FROM})
            return

        if path == "/api/run-queue":
            threading.Thread(target=run_queue, kwargs={"force": True}, daemon=True).start()
            self._send_json(200, {"status": "started", "queued": len(_load_queue()), "unlocked": mac_unlocked()})
            return

        if path == "/api/capture-latest":
            target_file = query.get("file", [None])[0]
            subject = query.get("subject", [None])[0]
            if not target_file:
                all_m4a = []
                for d in BASE_DIR.iterdir():
                    if d.is_dir() and (not subject or subject.lower() in d.name.lower()):
                        for f in d.glob("*.m4a"):
                            all_m4a.append(f)
                if all_m4a:
                    all_m4a.sort(key=lambda x: x.stat().st_mtime, reverse=True)
                    target_file = all_m4a[0].name
            threading.Thread(target=capture_and_save_infographic, args=(target_file,), daemon=True).start()
            self._send_json(200, {"status": "started", "file": target_file or "latest"})
            return

        # Local Web Dashboard with personalized subject notebook buttons
        if path == "/" or path == "/index.html":
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()

            todays_files = get_todays_recordings()
            items_html = ""
            total_count = 0

            # Collect all generated infographics across subject folders
            all_infographics = []
            for d in sorted(BASE_DIR.iterdir()):
                if d.is_dir():
                    for p in d.glob("*.png"):
                        all_infographics.append({
                            "subject": d.name,
                            "filename": p.name,
                            "rel_path": f"{d.name}/{p.name}",
                            "size_mb": round(p.stat().st_size / (1024 * 1024), 2),
                            "mod_time": time.strftime("%b %d, %Y - %I:%M %p", time.localtime(p.stat().st_mtime))
                        })

            infographics_html = ""
            if all_infographics:
                cards_html = ""
                for info in sorted(all_infographics, key=lambda x: x["mod_time"], reverse=True):
                    img_url = f"/media/{urllib.parse.quote(info['rel_path'])}"
                    title_display = info["filename"].replace("_Infographic.png", "").replace("_", " ")
                    cards_html += f"""
                    <div class="info-card">
                        <div class="info-img-wrapper" onclick="openLightbox('{img_url}', '{title_display}')">
                            <img src="{img_url}" alt="{title_display}" loading="lazy" />
                            <div class="info-overlay">🔍 Click to View Fullscreen</div>
                        </div>
                        <div class="info-details">
                            <div class="info-tag">{info['subject']}</div>
                            <strong class="info-title">{title_display}</strong>
                            <div class="info-meta">{info['mod_time']} • {info['size_mb']} MB</div>
                            <div class="info-actions">
                                <button class="btn-sm btn-primary" onclick="copyImage('{info['rel_path']}')">📋 Copy Image</button>
                                <button class="btn-sm" onclick="fetch('/open-folder?subject=' + encodeURIComponent('{info['subject']}'))">📂 Reveal</button>
                            </div>
                        </div>
                    </div>
                    """
                infographics_html = f"""
                <div class="infographics-section">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; flex-wrap:wrap; gap:0.5rem;">
                        <h2 style="margin:0; font-size:1.3rem; display:flex; align-items:center; gap:0.5rem;">
                            🎨 Study Infographics & Visual Summaries
                            <span class="badge" style="background:#818cf8;">{len(all_infographics)} Ready</span>
                        </h2>
                        <div style="display:flex; align-items:center; gap:0.6rem;">
                            <button class="btn-sm" onclick="triggerManualCapture()" style="background:#3b82f6; color:#fff; border:none; border-radius:6px; font-weight:600; cursor:pointer; padding:0.4rem 0.8rem; display:inline-flex; align-items:center; gap:0.3rem;">
                                📸 Capture Open Infographic
                            </button>
                            <small style="color:var(--text-muted);">Auto-extracted • 1-Click Copy</small>
                        </div>
                    </div>
                    <div class="info-grid">
                        {cards_html}
                    </div>
                </div>
                """

            today_str = time.strftime("%Y-%m-%d")
            today_total_count = 0

            for subject_dir in sorted(BASE_DIR.iterdir()):
                if subject_dir.is_dir():
                    subject_name = subject_dir.name
                    files = list(subject_dir.glob("*.m4a"))
                    if not files:
                        continue
                    total_count += len(files)
                    nb_info = get_notebook_info_for_subject(subject_name)

                    subj_today_count = 0
                    files_html = ""
                    for f in sorted(files, key=lambda p: p.stat().st_mtime, reverse=True):
                        size_mb = round(f.stat().st_size / (1024 * 1024), 2)
                        mod_time = time.strftime("%b %d, %Y - %I:%M %p", time.localtime(f.stat().st_mtime))
                        mod_date = time.strftime("%Y-%m-%d", time.localtime(f.stat().st_mtime))
                        is_today = (today_str in f.name) or (mod_date == today_str)
                        if is_today:
                            subj_today_count += 1
                            today_total_count += 1

                        today_badge = ""
                        if is_today:
                            today_badge = '<span class="badge badge-today">TODAY</span>'

                        stem = f.stem
                        infographic_file = subject_dir / f"{stem}_Infographic.png"
                        info_badge = ""
                        if infographic_file.exists():
                            info_url = f"/media/{urllib.parse.quote(subject_name)}/{urllib.parse.quote(infographic_file.name)}"
                            info_badge = f"""<span class="info-badge-ready" onclick="openLightbox('{info_url}', '{stem}')">🖼️ Infographic Available</span>"""

                        files_html += f"""
                            <li class="file-item {'is-today-item' if is_today else ''}" data-is-today="{str(is_today).lower()}" data-filename="{f.name.lower()}" data-subject="{subject_name.lower()}">
                                <div class="file-info">
                                    <div style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
                                        <strong>🎵 {f.name}</strong>
                                        {today_badge}
                                        {info_badge}
                                    </div>
                                    <span class="file-meta">{mod_time} • {size_mb} MB</span>
                                </div>
                                <div style="display:flex; gap:0.5rem;">
                                    <button onclick="launchNotebook('{subject_name}', '{f.name}')" class="btn-sm btn-primary">📋 Copy Path & Split Screen</button>
                                </div>
                            </li>
                        """

                    items_html += f"""
                    <div class="subject-card" data-subject="{subject_name.lower()}" data-has-today="{str(subj_today_count > 0).lower()}">
                        <div class="subject-header">
                            <div>
                                <h3 style="margin:0; display:flex; align-items:center; gap:0.5rem;">
                                    📁 {subject_name}
                                    {f'<span class="badge badge-today" style="font-size:0.7rem;">{subj_today_count} Today</span>' if subj_today_count > 0 else ''}
                                </h3>
                                <small style="color:var(--text-muted);">{nb_info['title']}</small>
                            </div>
                            <div style="display:flex; gap:0.5rem; align-items:center;">
                                <span class="badge">{len(files)} lectures</span>
                                <button onclick="launchNotebook('{subject_name}')" class="btn-sm btn-notebook">⚡ Open Notebook & Finder</button>
                            </div>
                        </div>
                        <ul class="file-list">
                            {files_html}
                        </ul>
                    </div>
                    """

            filter_bar_html = f"""
            <div class="filter-toolbar">
                <div class="filter-tabs">
                    <button class="filter-tab active" id="tab-all" onclick="filterLectures('all')">
                        📚 All Lectures <span class="filter-count">{total_count}</span>
                    </button>
                    <button class="filter-tab" id="tab-today" onclick="filterLectures('today')">
                        📅 Today Only <span class="filter-count filter-count-today">{today_total_count}</span>
                    </button>
                </div>
                <div class="filter-search-box">
                    <input type="text" id="lectureSearch" placeholder="🔍 Search lecture name, date..." oninput="onSearchInput()" class="filter-input" />
                </div>
            </div>
            <div id="filter-empty-state" style="display:none; text-align:center; padding:3rem 1rem; background:var(--card); border:1px dashed var(--border); border-radius:12px; margin-bottom:1.5rem;">
                <div style="font-size:2rem; margin-bottom:0.5rem;">🔍</div>
                <strong style="color:var(--text);">No lectures found for this filter.</strong>
                <div style="font-size:0.85rem; color:var(--text-muted); margin-top:0.3rem;">Switch to 'All Lectures' to see full catalog.</div>
            </div>
            """

            notebook_links_bar = f"""
            <div class="notebooks-bar">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.8rem;">
                    <div style="font-size:0.85rem; font-weight:700; color:#38bdf8; text-transform:uppercase; letter-spacing:0.5px;">YOUR PERSONAL GEMINI NOTEBOOKS (1-Click Drag & Drop):</div>
                    <small style="color:var(--text-muted);">Clicks automatically copy file path & arrange Chrome (Top-Left) and Finder (Right)!</small>
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:0.7rem;">
                    <button onclick="launchNotebook('transport')" class="nb-pill">🚆 Transport Notebook</button>
                    <button onclick="launchNotebook('hydro')" class="nb-pill">💧 Hydrology Notebook</button>
                    <button onclick="launchNotebook('architecture')" class="nb-pill">🏛️ Architecture Notebook</button>
                    <button onclick="launchNotebook('structure')" class="nb-pill">🏗️ Structure / ESD Notebook</button>
                </div>
            </div>
            """

            today_alert = ""
            if todays_files:
                today_subjs = ", ".join(todays_files.keys())
                today_alert = f"""
                <div class="today-alert">
                    <div>
                        <strong>📅 Recorded Today ({today_subjs}) — {today_total_count} Files Ready</strong>
                        <div style="font-size:0.85rem; color:#bfdbfe;">Files are ready to review and drag into your NotebookLM.</div>
                    </div>
                    <div style="display:flex; gap:0.6rem; align-items:center;">
                        <button class="btn-sm" style="background:#38bdf8; color:#0f172a; font-weight:700; border:none;" onclick="filterLectures('today')">🔍 Show Today ({today_total_count})</button>
                        <button class="btn-primary" onclick="fetch('/trigger-review')">🔔 Test 17:00 Review</button>
                    </div>
                </div>
                """
            else:
                today_alert = """
                <div class="today-alert" style="border-color:#334155; background:rgba(30,41,59,0.5);">
                    <div>
                        <strong>📅 Ready for today's lectures.</strong>
                        <div style="font-size:0.85rem; color:var(--text-muted);">When lectures are synced, clicking any notebook button positions Finder in the top-right corner with the file selected!</div>
                    </div>
                    <button class="btn-sm" onclick="fetch('/trigger-review')">Test 17:00 Prompt Demo</button>
                </div>
                """

            html = f"""<!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>LectureSync Mac Hub</title>
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <style>
                    :root {{
                        --bg: #0f172a;
                        --card: #1e293b;
                        --text: #f8fafc;
                        --text-muted: #94a3b8;
                        --primary: #38bdf8;
                        --accent: #818cf8;
                        --border: #334155;
                    }}
                    body {{
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                        background: var(--bg);
                        color: var(--text);
                        margin: 0;
                        padding: 2rem;
                    }}
                    .container {{ max-width: 900px; margin: 0 auto; }}
                    header {{
                        display: flex; justify-content: space-between; align-items: center;
                        border-bottom: 1px solid var(--border); padding-bottom: 1.5rem; margin-bottom: 1.5rem;
                    }}
                    h1 {{ margin: 0; font-size: 1.8rem; display: flex; align-items: center; gap: 0.6rem; }}
                    .actions {{ display: flex; gap: 0.8rem; }}
                    button, a.btn-sm, button.nb-pill {{
                        background: var(--card); color: var(--text); border: 1px solid var(--border);
                        padding: 0.6rem 1.2rem; border-radius: 8px; cursor: pointer; font-weight: 500;
                        text-decoration: none; display: inline-flex; align-items: center; transition: all 0.2s;
                    }}
                    button:hover, a.btn-sm:hover, button.nb-pill:hover {{ background: #2d3748; border-color: var(--primary); }}
                    .btn-primary {{ background: linear-gradient(135deg, #0284c7, #6366f1); border: none; color: white !important; font-weight:600; }}
                    .btn-primary:hover {{ opacity: 0.9; }}
                    .btn-notebook {{ background: #1e3a8a; border-color: #3b82f6; color: #93c5fd !important; font-weight:600; }}
                    .btn-sm {{ padding: 0.35rem 0.8rem; font-size: 0.85rem; }}
                    .notebooks-bar {{
                        background: var(--card); border: 1px solid var(--border); border-radius: 12px;
                        padding: 1.2rem; margin-bottom: 1.5rem;
                    }}
                    button.nb-pill {{
                        font-size: 0.85rem; padding: 0.5rem 1rem; background: #0f172a; border-color: #334155;
                        color: #f8fafc; font-weight:600;
                    }}
                    button.nb-pill:hover {{ border-color: var(--primary); background: #1e293b; }}
                    .today-alert {{
                        background: #1e3a8a; border: 1px solid #3b82f6; border-radius: 12px;
                        padding: 1rem 1.5rem; display: flex; justify-content: space-between; align-items: center;
                        margin-bottom: 1.5rem;
                    }}
                    .stats-banner {{
                        background: var(--card); border: 1px solid var(--border); border-radius: 12px;
                        padding: 1.2rem; display: flex; justify-content: space-around; margin-bottom: 1.5rem;
                    }}
                    .stat-box {{ text-align: center; }}
                    .stat-num {{ font-size: 1.8rem; font-weight: bold; color: var(--primary); }}
                    .stat-lbl {{ font-size: 0.85rem; color: var(--text-muted); }}
                    .subject-card {{
                        background: var(--card); border: 1px solid var(--border); border-radius: 12px;
                        margin-bottom: 1.5rem; overflow: hidden;
                    }}
                    .subject-header {{
                        display: flex; justify-content: space-between; align-items: center;
                        padding: 1rem 1.5rem; background: rgba(255,255,255,0.02); border-bottom: 1px solid var(--border);
                    }}
                    .badge {{ background: #0284c7; color: white; font-size: 0.75rem; padding: 0.2rem 0.6rem; border-radius: 9999px; }}
                    .file-list {{ list-style: none; margin: 0; padding: 0; }}
                    .file-item {{
                        display: flex; justify-content: space-between; align-items: center;
                        padding: 1rem 1.5rem; border-bottom: 1px solid rgba(255,255,255,0.05);
                    }}
                    .file-item:last-child {{ border-bottom: none; }}
                    .file-info {{ display: flex; flex-direction: column; gap: 0.3rem; }}
                    .file-meta {{ font-size: 0.8rem; color: var(--text-muted); }}

                    /* Infographics Gallery Styles */
                    .infographics-section {{
                        background: var(--card); border: 1px solid var(--border); border-radius: 12px;
                        padding: 1.5rem; margin-bottom: 1.5rem;
                    }}
                    .info-grid {{
                        display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 1rem;
                    }}
                    .info-card {{
                        background: #0f172a; border: 1px solid var(--border); border-radius: 10px; overflow: hidden;
                        display: flex; flex-direction: column; transition: transform 0.2s, border-color 0.2s;
                    }}
                    .info-card:hover {{ transform: translateY(-3px); border-color: var(--primary); }}
                    .info-img-wrapper {{
                        position: relative; width: 100%; height: 160px; background: #1e293b; cursor: pointer; overflow: hidden;
                    }}
                    .info-img-wrapper img {{
                        width: 100%; height: 100%; object-fit: cover; transition: transform 0.3s;
                    }}
                    .info-img-wrapper:hover img {{ transform: scale(1.04); }}
                    .info-overlay {{
                        position: absolute; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center;
                        justify-content: center; opacity: 0; transition: opacity 0.2s; color: white; font-size: 0.85rem; font-weight: 600;
                    }}
                    .info-img-wrapper:hover .info-overlay {{ opacity: 1; }}
                    .info-details {{ padding: 0.9rem; display: flex; flex-direction: column; gap: 0.3rem; flex: 1; }}
                    .info-tag {{ font-size: 0.7rem; color: #38bdf8; font-weight: 700; text-transform: uppercase; }}
                    .info-title {{ font-size: 0.95rem; color: #f8fafc; line-height: 1.3; }}
                    .info-meta {{ font-size: 0.75rem; color: var(--text-muted); margin-bottom: 0.5rem; }}
                    .info-actions {{ margin-top: auto; display: flex; gap: 0.5rem; }}
                    .info-badge-ready {{
                        background: linear-gradient(135deg, #10b981, #059669); color: white; font-size: 0.72rem;
                        padding: 0.2rem 0.6rem; border-radius: 9999px; cursor: pointer; font-weight: 600;
                        transition: opacity 0.2s; display: inline-flex; align-items: center;
                    }}
                    .info-badge-ready:hover {{ opacity: 0.85; }}

                    /* Lightbox Modal */
                    #lightbox {{
                        display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.85); z-index: 200;
                        align-items: center; justify-content: center; backdrop-filter: blur(4px); padding: 1.5rem;
                    }}
                    #lightbox.active {{ display: flex; }}
                    .lightbox-content {{
                        background: var(--card); border: 1px solid var(--border); border-radius: 12px;
                        max-width: 95vw; max-height: 92vh; overflow: hidden; display: flex; flex-direction: column;
                        box-shadow: 0 25px 50px -12px rgba(0,0,0,0.7);
                    }}
                    .lightbox-content img {{
                        max-width: 100%; max-height: 80vh; object-fit: contain; background: #000;
                    }}
                    .lightbox-bar {{
                        display: flex; justify-content: space-between; align-items: center; padding: 0.8rem 1.2rem;
                        background: #0f172a; border-top: 1px solid var(--border);
                    }}

                    .badge-today {{
                        background: linear-gradient(135deg, #10b981, #059669); color: white;
                        font-weight: 700; letter-spacing: 0.5px;
                    }}
                    .is-today-item {{
                        background: rgba(16, 185, 129, 0.05); border-left: 3px solid #10b981;
                    }}
                    .filter-toolbar {{
                        background: var(--card); border: 1px solid var(--border); border-radius: 12px;
                        padding: 0.9rem 1.2rem; margin-bottom: 1.5rem; display: flex;
                        justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.8rem;
                    }}
                    .filter-tabs {{ display: flex; gap: 0.6rem; align-items: center; }}
                    .filter-tab {{
                        background: #0f172a; color: var(--text-muted); border: 1px solid var(--border);
                        padding: 0.5rem 1rem; border-radius: 8px; font-size: 0.85rem; font-weight: 600;
                        cursor: pointer; transition: all 0.2s; display: inline-flex; align-items: center; gap: 0.4rem;
                    }}
                    .filter-tab:hover {{ border-color: var(--primary); color: var(--text); }}
                    .filter-tab.active {{
                        background: #1e3a8a; border-color: #3b82f6; color: #93c5fd !important;
                    }}
                    .filter-count {{
                        font-size: 0.72rem; padding: 0.15rem 0.5rem; border-radius: 9999px;
                        background: var(--border); color: var(--text);
                    }}
                    .filter-count-today {{
                        background: #10b981; color: #ffffff;
                    }}
                    .filter-search-box {{ flex: 1; max-width: 320px; min-width: 200px; }}
                    .filter-input {{
                        width: 100%; box-sizing: border-box; background: #0f172a; border: 1px solid var(--border);
                        color: var(--text); padding: 0.5rem 0.9rem; border-radius: 8px; font-size: 0.85rem; outline: none;
                        transition: border-color 0.2s;
                    }}
                    .filter-input:focus {{ border-color: var(--primary); }}

                    #toast {{
                        visibility: hidden; min-width: 250px; background-color: #0284c7; color: #fff;
                        text-align: center; border-radius: 8px; padding: 14px 20px; position: fixed;
                        z-index: 300; right: 30px; bottom: 30px; font-size: 14px; font-weight: 600;
                        box-shadow: 0 10px 15px -3px rgba(0,0,0,0.5);
                    }}
                    #toast.show {{ visibility: visible; -webkit-animation: fadein 0.3s, fadeout 0.3s 2.7s; animation: fadein 0.3s, fadeout 0.3s 2.7s; }}
                    @keyframes fadein {{ from {{ bottom: 0; opacity: 0; }} to {{ bottom: 30px; opacity: 1; }} }}
                    @keyframes fadeout {{ from {{ bottom: 30px; opacity: 1; }} to {{ bottom: 0; opacity: 0; }} }}
                </style>
                <script>
                    let currentLightboxRelPath = '';
                    let currentFilter = 'all';

                    function filterLectures(type) {{
                        currentFilter = type;
                        document.querySelectorAll('.filter-tab').forEach(el => el.classList.remove('active'));
                        const btn = document.getElementById('tab-' + type);
                        if (btn) btn.classList.add('active');
                        applyLectureFilter();
                    }}

                    function onSearchInput() {{
                        applyLectureFilter();
                    }}

                    function applyLectureFilter() {{
                        const query = (document.getElementById('lectureSearch')?.value || '').toLowerCase().trim();
                        let totalVisible = 0;

                        document.querySelectorAll('.subject-card').forEach(card => {{
                            let visibleInCard = 0;
                            card.querySelectorAll('.file-item').forEach(item => {{
                                const isToday = item.getAttribute('data-is-today') === 'true';
                                const filename = (item.getAttribute('data-filename') || '').toLowerCase();
                                const text = item.innerText.toLowerCase();

                                const matchFilter = (currentFilter === 'all') || (currentFilter === 'today' && isToday);
                                const matchSearch = !query || filename.includes(query) || text.includes(query);

                                if (matchFilter && matchSearch) {{
                                    item.style.display = 'flex';
                                    visibleInCard++;
                                    totalVisible++;
                                }} else {{
                                    item.style.display = 'none';
                                }}
                            }});
                            card.style.display = visibleInCard > 0 ? 'block' : 'none';
                        }});

                        const noMatchesEl = document.getElementById('filter-empty-state');
                        if (noMatchesEl) {{
                            noMatchesEl.style.display = totalVisible === 0 ? 'block' : 'none';
                        }}
                    }}

                    window.addEventListener('DOMContentLoaded', () => {{
                        const params = new URLSearchParams(window.location.search);
                        if (params.get('filter') === 'today') {{
                            filterLectures('today');
                        }}
                    }});

                    function showToast(msg) {{
                        const x = document.getElementById("toast");
                        x.innerText = msg;
                        x.className = "show";
                        setTimeout(() => {{ x.className = x.className.replace("show", ""); }}, 3000);
                    }}

                    function openLightbox(imgUrl, title, relPath) {{
                        document.getElementById('lightbox-img').src = imgUrl;
                        document.getElementById('lightbox-title').innerText = title || 'Infographic';
                        currentLightboxRelPath = relPath || '';
                        document.getElementById('lightbox').classList.add('active');
                    }}

                    function closeLightbox(e) {{
                        if (e.target.id === 'lightbox') {{
                            document.getElementById('lightbox').classList.remove('active');
                        }}
                    }}

                    function copyCurrentLightbox() {{
                        if (currentLightboxRelPath) {{
                            copyImage(currentLightboxRelPath);
                        }}
                    }}

                    function copyImage(relPath) {{
                        fetch('/api/copy-image?path=' + encodeURIComponent(relPath))
                            .then(r => r.json())
                            .then(d => {{
                                showToast('📋 Image copied! Ready to paste into Obsidian.');
                            }})
                            .catch(err => {{
                                showToast('Error copying image');
                            }});
                    }}

                    function launchNotebook(keyOrSubject, filename) {{
                        let url = '/open-notebook-action?key=' + encodeURIComponent(keyOrSubject);
                        if (filename) {{
                            url += '&file=' + encodeURIComponent(filename);
                        }}
                        fetch(url)
                            .then(r => r.json())
                            .then(data => {{
                                showToast("📋 Path copied • Auto-upload & Infographic running!");
                            }})
                            .catch(err => {{
                                showToast("Opened notebook!");
                            }});
                    }}

                    function triggerManualCapture() {{
                        showToast("📸 Connecting to NotebookLM...");
                        fetch('/api/capture-latest')
                            .then(r => r.json())
                            .then(d => {{
                                showToast("⏳ Capturing in background... Reloading gallery in 4s!");
                                setTimeout(() => {{ location.reload(); }}, 4000);
                            }})
                            .catch(e => {{
                                showToast("❌ Capture request failed");
                            }});
                    }}
                </script>
            </head>
            <body>
                <div class="container">
                    <header>
                        <div>
                            <h1>🎓 LectureSync Mac Hub</h1>
                            <small style="color: var(--text-muted);">Listening on port {PORT} • Auto-Upload & Infographic Generator Active</small>
                        </div>
                        <div class="actions">
                            <button onclick="fetch('/open-folder')">📂 Open All in Finder</button>
                        </div>
                    </header>

                    {today_alert}
                    {notebook_links_bar}

                    <div class="stats-banner">
                        <div class="stat-box">
                            <div class="stat-num">{total_count}</div>
                            <div class="stat-lbl">Total Synced Lectures</div>
                        </div>
                        <div class="stat-box">
                            <div class="stat-num">{len(list(BASE_DIR.iterdir()))}</div>
                            <div class="stat-lbl">Active Subjects</div>
                        </div>
                        <div class="stat-box">
                            <div class="stat-num">{len(all_infographics)}</div>
                            <div class="stat-lbl">Saved Infographics</div>
                        </div>
                        <div class="stat-box">
                            <div class="stat-num">17:00 Daily</div>
                            <div class="stat-lbl">Review Reminder</div>
                        </div>
                    </div>

                    {infographics_html}

                    <div id="subjects">
                        {filter_bar_html}
                        {items_html}
                    </div>
                </div>
                <div id="toast">📋 Path copied & Finder opened in top-right!</div>

                <!-- Lightbox Zoom Modal -->
                <div id="lightbox" onclick="closeLightbox(event)">
                    <div class="lightbox-content">
                        <img id="lightbox-img" src="" alt="Infographic" />
                        <div class="lightbox-bar">
                            <strong id="lightbox-title">Infographic</strong>
                            <div style="display:flex; gap:0.5rem;">
                                <button class="btn-primary" onclick="copyCurrentLightbox()">📋 Copy to Clipboard</button>
                                <button class="btn-sm" onclick="document.getElementById('lightbox').classList.remove('active')">✕ Close</button>
                            </div>
                        </div>
                    </div>
                </div>
            </body>
            </html>"""
            self.wfile.write(html.encode("utf-8"))
            return

        self.send_error(404, "Not Found")

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/upload":
            try:
                subject = self.headers.get("X-Subject", "General")
                safe_subject = "".join(c for c in subject if c.isalnum() or c in (" ", "-", "_")).strip()
                if not safe_subject:
                    safe_subject = "General"

                filename = self.headers.get("X-Filename")
                if not filename:
                    filename = f"{safe_subject}_{time.strftime('%Y-%m-%d_%H-%M-%S')}.m4a"

                filename = Path(filename).name  # never allow path components
                canonical_subject = get_canonical_folder_name(safe_subject)
                recorded_start_ms = self.headers.get("X-Recorded-Start")

                content_length = int(self.headers.get("Content-Length", 0))
                if content_length <= 0:
                    self._send_json(400, {"error": "Invalid Content-Length"})
                    return

                # Already arrived earlier (e.g. pulled over USB): accept so the phone marks it synced
                if lecture_ai.already_processed(filename):
                    remaining = content_length
                    while remaining > 0:
                        chunk = self.rfile.read(min(remaining, 64 * 1024))
                        if not chunk:
                            break
                        remaining -= len(chunk)
                    print(f"↩️  {filename} already processed – skipped duplicate upload")
                    self._send_json(200, {"status": "duplicate", "filename": filename})
                    return

                # Land in the AI inbox; lecture_ai decides the real subject + title
                out_path = lecture_ai.INBOX_DIR / filename
                with open(out_path, "wb") as f:
                    remaining = content_length
                    chunk_size = 64 * 1024
                    while remaining > 0:
                        chunk = self.rfile.read(min(remaining, chunk_size))
                        if not chunk:
                            break
                        f.write(chunk)
                        remaining -= len(chunk)

                file_size_mb = round(out_path.stat().st_size / (1024 * 1024), 2)
                print(f"✅ Received {out_path.name} ({file_size_mb} MB) for subject '{safe_subject}'")

                nb_info = get_notebook_info_for_subject(safe_subject)
                lecture_ai.enqueue(out_path, original_name=filename,
                                   phone_subject=canonical_subject,
                                   recorded_start_ms=recorded_start_ms)

                self._send_json(200, {
                    "status": "success",
                    "filename": out_path.name,
                    "subject": safe_subject,
                    "notebook_url": nb_info["url"],
                    "saved_path": str(out_path),
                    "size_bytes": out_path.stat().st_size
                })
                return

            except Exception as e:
                print(f"Error handling upload: {e}", file=sys.stderr)
                self._send_json(500, {"error": str(e)})
                return

        self.send_error(404, "Not Found")

def start_bonjour_advertisement():
    try:
        proc = subprocess.Popen(
            ["/usr/bin/dns-sd", "-R", "LectureSyncHub", "_lecturesync._tcp", "local", str(PORT)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL
        )
        return proc
    except Exception as e:
        print(f"Warning: Could not start Bonjour advertisement: {e}")
        return None

def main():
    bonjour_proc = start_bonjour_advertisement()

    scheduler_thread = threading.Thread(target=daily_1700_scheduler_thread, daemon=True)
    scheduler_thread.start()
    threading.Thread(target=notebooklm_queue_thread, daemon=True).start()
    threading.Thread(target=shorts_collector_thread, daemon=True).start()   # saves finished NotebookLM Shorts
    threading.Thread(target=youtube_thread, daemon=True).start()            # publishes them on YouTube

    # Read lectures through NotebookLM (Gujarati-aware); Whisper stays as the fallback
    lecture_ai.SOURCE_TEXT_PROVIDER = notebooklm_text_provider
    lecture_ai.AFTER_FILED_HOOK = notebooklm_after_filed

    usb_sync.start_usb_watcher()
    # Re-queue anything left in the AI inbox from before a restart
    for leftover in sorted(lecture_ai.INBOX_DIR.glob("*.m4a")):
        lecture_ai.enqueue(leftover, original_name=leftover.name)

    server_address = ("0.0.0.0", PORT)
    httpd = HTTPServer(server_address, LectureSyncHandler)
    print(f"🚀 LectureSync Mac Hub is running!")
    print(f"📍 Storage directory: {BASE_DIR}")
    print(f"⏰ 17:00 Daily Smart Notebook Review Reminder active!")
    print(f"📐 1-Click Clipboard Copy & Top-Right Finder window active!")
    print(f"🌐 Dashboard URL: http://localhost:{PORT}/")
    print(f"📡 Listening for uploads on port {PORT} (Bonjour: _lecturesync._tcp)")
    print(f"🧠 AI titling: Whisper '{lecture_ai.WHISPER_MODEL}' + Ollama '{lecture_ai.OLLAMA_MODEL}' | 🔌 USB sync via adb")

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping LectureSync Mac Hub...")
    finally:
        httpd.server_close()
        if bonjour_proc:
            bonjour_proc.terminate()

if __name__ == "__main__":
    main()
