"""Upload each lecture's NotebookLM Short to the owner's YouTube channel (owner's request, 10 Dec 2026).

Public, in one playlist per syllabus unit ("DRCS Unit 4 · Flat slab | Lecture Shorts", created on first use,
oldest first), with a title, description and tags written by NotebookLM's chat from that lecture's source.
Done in YouTube Studio in your Chrome (signed in as the channel): videos uploaded through the YouTube API from
an unverified project are locked to private, so the API can't publish them.

The Studio page fetches the MP4 from the feed server (localhost:5180/media/lshort-<id>.mp4, which allows
studio.youtube.com) and drops it into Studio's own file box: no file picker, Chrome doesn't need focus.
The video id is stored in the sidecar ("short_yt"); the feed then plays the Short from YouTube.
"""
import json
import re
import subprocess
import time
import urllib.parse
import urllib.request
from pathlib import Path

FEED = "http://127.0.0.1:5180"
STUDIO = "https://studio.youtube.com"
CHANNEL = "YOUR_CHANNEL_ID"      # the owner's channel ("my channel")
LAST_ERROR = ""      # why the last upload failed, in plain words (shown in the app's and planner's time bar)


LAST_SAVED = {}               # set when an "unfinished" upload turned out to be saved already: {"vis", "when"}
LAST_PLAYLIST_OK = False      # did the last upload end up in its playlist?


def _fail(why, log=print):
    """Log why something failed and keep it for the hub's status; always returns ''."""
    global LAST_ERROR
    LAST_ERROR = why
    log(f"[YouTube] {why}")
    return ""

META_PROMPT = ("Write YouTube metadata for a 1-minute vertical YouTube Short explaining the selected source only "
               "(a B.Tech civil engineering lecture, {subj}{unit}). Aim for good reach with students "
               "searching for this topic. Title: under 70 characters, curiosity plus the exact topic keywords, no "
               "clickbait, end with #shorts. Description: 3 to 5 short lines on what the viewer learns, then 3 to 5 "
               "relevant hashtags. Tags: 10 to 15 search phrases students would type. Reply with only JSON, no other "
               'text: {{"title": "...", "description": "...", "tags": ["..."]}}')


# Chrome's "Leave site?" box (a page with unsaved changes being left) blocks all scripting until someone clicks
# it, and no page script can switch it off. So a page is never left dirty: Studio's own "Undo changes" is pressed
# first (edit page), and an unfinished upload dialog is closed through Studio's own buttons.
_NOGUARD = ""
_CLEAN_JS = """(function(){var n=[];
  var d=document.querySelector('ytcp-button#discard'); if(d&&!d.hasAttribute('disabled')&&d.getBoundingClientRect().width){d.click(); n.push('undo');}
  var u=document.querySelector('ytcp-uploads-dialog'); if(u&&u.getBoundingClientRect().width){
    var x=u.querySelector('#close-button, ytcp-icon-button#close-button, [aria-label=\\"Close\\"]'); if(x){x.click(); n.push('close-upload');}}
  return n.join(',')||'clean';})()"""


def leave_clean():
    """Make the Studio page safe to leave (see _CLEAN_JS); answers Studio's own discard/close prompts."""
    out = js(_CLEAN_JS)
    if out != "clean":
        time.sleep(1.5)
        js("""(function(){var d=Array.from(document.querySelectorAll('ytcp-dialog, ytcp-confirmation-dialog, tp-yt-paper-dialog'))
          .filter(function(e){return e.getBoundingClientRect().width>0;}).pop(); if(!d) return 'none';
          if(/delete|permanent/i.test(d.innerText||'')) return 'not-touching';
          var b=Array.from(d.querySelectorAll('ytcp-button, button')).find(function(b){return /^(Discard|Discard changes|Leave|Close)$/i.test((b.innerText||'').trim());});
          if(b){b.click(); return 'answered';} return 'no-button';})()""")
        time.sleep(1.5)
    return out


def open_upload_box(log=print):
    """Studio's own Create -> Upload videos. If that fails (it did twice, each time for the second of two
    back-to-back uploads: 11 Dec ES L03, 14 Dec PPV L04), the page is made clean (leave_clean, so Chrome never
    asks "Leave site?") and reloaded once, then tried again."""
    if _open_upload_box():
        return True
    log("[YouTube] Upload dialog did not open: reloading Studio and trying again")
    ch = re.search(r"/channel/(UC[\w-]+)", js("location.href"))
    goto(f"{STUDIO}/channel/{ch.group(1)}/videos/short" if ch else STUDIO)
    time.sleep(8)
    _wait("""String(Array.from(document.querySelectorAll('ytcp-button')).some(function(b){
      return b.getBoundingClientRect().width>0 && (b.getAttribute('aria-label')||b.innerText||'').trim()==='Create';}))""", 30)
    time.sleep(2)
    return _open_upload_box()


def _open_upload_box():
    """Studio's own Create -> Upload videos, after closing any upload box left open (no page load)."""
    for _ in range(3):
        if js("String(!!document.querySelector('ytcp-uploads-dialog input[name=Filedata]') && "
              "document.querySelector('ytcp-uploads-dialog').getBoundingClientRect().width>0)") == "true":
            return True                   # an empty upload box is already open
        if js("""(function(){var u=document.querySelector('ytcp-uploads-dialog'); if(!u||!u.getBoundingClientRect().width) return 'no';
              var b=u.querySelector('#ytcp-uploads-dialog-close-button'); if(b){b.click(); return 'closed';} return 'no';})()""") == "closed":
            time.sleep(2)                 # a box left from an earlier upload: Studio keeps that video as a draft
            js("""(function(){var d=Array.from(document.querySelectorAll('ytcp-dialog, ytcp-confirmation-dialog, tp-yt-paper-dialog'))
              .filter(function(e){return e.getBoundingClientRect().width>0;}).pop(); if(!d||/delete|permanent/i.test(d.innerText||'')) return 'none';
              var b=Array.from(d.querySelectorAll('ytcp-button, button')).find(function(b){return /^(Close|Discard|Leave|OK)$/i.test((b.innerText||'').trim());});
              if(b){b.click(); return 'answered';} return 'none';})()""")
            time.sleep(1.5)
        js("""(function(){var b=Array.from(document.querySelectorAll('ytcp-button')).find(function(b){
          return b.getBoundingClientRect().width>0 && (b.getAttribute('aria-label')||b.innerText||'').trim()==='Create';}); if(b) b.click(); return 'ok';})()""")
        time.sleep(1.5)
        for _ in range(4):   # the menu fills in after Create; in a background tab its items report no size
            if js("""(function(){var e=Array.from(document.querySelectorAll('tp-yt-paper-item, [role=menuitem], yt-formatted-string')).filter(function(e){
              return /^Upload videos?$/i.test((e.innerText||e.textContent||'').trim());}).pop();
              if(e){(e.closest('tp-yt-paper-item')||e).click(); return 'clicked';} return 'none';})()""") == "clicked":
                break
            time.sleep(1)
        if _wait("String(!!document.querySelector('ytcp-uploads-dialog input[name=Filedata]'))", 15):
            return True
    return False


def goto(url):
    leave_clean()
    js(f"location.href='{url}'; 'ok'")


# Every job (an upload, a scheduling) works in a Studio tab of its own, opened behind the tab you are on and closed
# at the end. Sharing your Studio tab broke it twice on 15 Dec 2026: it was left on another page, and Chrome only
# shows its "Leave site?" box (which blocks all scripting) for a tab you have clicked in yourself.
_TAB = ""
_TAB_FILE = Path.home() / "College_Lectures" / ".studio_tab"      # so a tab left by a restart is closed later


def _osa(script, secs=25):
    """Run AppleScript; its answer, or 'TIMEOUT' when Chrome does not answer."""
    try:
        return subprocess.run(["/usr/bin/osascript", "-e", script], capture_output=True, text=True, timeout=secs).stdout.strip()
    except subprocess.TimeoutExpired:
        return "TIMEOUT"


def _open_tab():
    """A new Studio tab on the channel's Shorts list, with the tab you were on kept in front."""
    global _TAB
    _TAB = ""
    out = _osa(f'''tell application "Google Chrome"
      if (count of windows) is 0 then make new window
      set w to window 1
      set k to active tab index of w
      set t to make new tab at end of tabs of w with properties {{URL:"{STUDIO}/channel/{CHANNEL}/videos/short"}}
      set i to id of t
      set active tab index of w to k
      return i
    end tell''')
    if out.isdigit():
        _TAB = out
        try:
            _TAB_FILE.write_text(out)
        except OSError:
            pass
    return _TAB


def close_tab():
    """Close this module's own Studio tab (never one of yours): the remembered one, or one left by a restart."""
    global _TAB
    try:
        left = _TAB or _TAB_FILE.read_text().strip()
        _TAB_FILE.unlink()
    except OSError:
        left = _TAB
    _TAB = ""
    if left.isdigit():
        _osa(f'''tell application "Google Chrome"
          repeat with w in windows
            repeat with t in tabs of w
              if (id of t as string) is "{left}" and (URL of t as string) contains "youtube.com" then
                close t
                return "closed"
              end if
            end repeat
          end repeat
          return "gone"
        end tell''')


class _front:
    """Our Studio tab in front for a few seconds (`with _front():`), then your tab again. Studio doesn't fill its
    playlist list in a background tab: uploads since 11 Dec 2026 silently missed their playlist because of it."""
    def __enter__(self):
        self.was = _osa(f'''tell application "Google Chrome"
          repeat with w in windows
            set n to 0
            repeat with t in tabs of w
              set n to n + 1
              if (id of t as string) is "{_TAB}" then
                set was to id of active tab of w
                set active tab index of w to n
                return was
              end if
            end repeat
          end repeat
          return ""
        end tell''')
        time.sleep(1)
        return self

    def __exit__(self, *a):
        if self.was.isdigit() and self.was != _TAB:
            _osa(f'''tell application "Google Chrome"
              repeat with w in windows
                if (id of active tab of w as string) is "{_TAB}" then
                  set n to 0
                  repeat with t in tabs of w
                    set n to n + 1
                    if (id of t as string) is "{self.was}" then
                      set active tab index of w to n
                      return "back"
                    end if
                  end repeat
                end if
              end repeat
            end tell''')


def js(code):
    """Run JS in this module's own Studio tab (no comment stripping: URLs are safe here)."""
    if not _TAB:
        return "NO_TAB"
    code = " ".join(l.strip() for l in code.splitlines()).replace("\\", "\\\\").replace('"', '\\"')
    out = _osa(f'''tell application "Google Chrome"
      repeat with w in windows
        repeat with t in tabs of w
          if (id of t as string) is "{_TAB}" then return execute t javascript "{code}"
        end repeat
      end repeat
      return "NO_TAB"
    end tell''')
    if out == "TIMEOUT":
        print(f"[YouTube] Chrome did not answer in 25 s: {code[:90]}", flush=True)
    return out


def home():
    """Leave Studio on the channel's Shorts list, the page every upload starts from."""
    goto(f"{STUDIO}/channel/{CHANNEL}/videos/short")


def ensure_studio(log=print, secs=100):
    """Studio on a channel page, signed in, with its Create button there. Returns the channel id (UC...) or ''
    (LAST_ERROR says why). From any other Studio page, e.g. the video edit page that scheduling leaves open, it
    goes to the channel's Shorts list itself: pressing the menu's second item opened Insights there, not Content,
    and every upload after a scheduling step failed as "not signed in" (15 Dec 2026)."""
    opened = moved = 0
    why = "YouTube Studio did not load"
    t0 = time.time()
    while time.time() - t0 < secs:
        url = js("location.href")
        m = re.search(r"studio\.youtube\.com/channel/(UC[\w-]+)", url)
        if m:
            if js("""String(Array.from(document.querySelectorAll('ytcp-button')).some(function(b){
                 return (b.getAttribute('aria-label')||b.innerText||'').trim()==='Create';}))""") == "true":
                return m.group(1)
            why = "YouTube Studio opened but its Create button did not appear"
        elif url == "TIMEOUT":
            why = "Chrome is not answering (a box such as 'Leave site?' may be open in it)"
        elif "NO_TAB" in url or url in ("", "missing value"):
            if "NO_TAB" in url and opened < 2:
                opened += 1
                _open_tab()
                time.sleep(6)
        elif "accounts.google.com" in url:
            why = "YouTube is asking you to sign in again in Chrome"
            break
        elif moved < 3:
            moved += 1
            home()
            time.sleep(5)
        time.sleep(2)
    return _fail(why, log)


def unit_of(rel_file):
    """{subject, unit, unitName, code} from the feed (the unit most of the lecture's topics are in), or {}."""
    try:
        return json.load(urllib.request.urlopen(f"{FEED}/api/lecture-unit?file={urllib.parse.quote(rel_file)}", timeout=10))
    except Exception:
        return {}


def short_media_id(rel_file):
    try:
        d = json.load(urllib.request.urlopen(f"{FEED}/api/clips", timeout=20))
        return next((c["id"] for c in d["clips"] if c.get("lecture") == rel_file), "")
    except Exception:
        return ""


def playlist_name(u):
    name = (u.get("unitName") or "").strip()
    if name in ("", "From your lectures"):
        name = ""
    return f"{u['subject'].upper()} Unit {u['unit']}" + (f" · {name}" if name else "") + " | Lecture Shorts"


def parse_meta(text):
    m = re.search(r"\{.*\}", text or "", re.S)
    try:
        d = json.loads(m.group(0)) if m else None
    except Exception:
        d = None
    if not d or not str(d.get("title", "")).strip():
        return None
    title = re.sub(r"[<>]", "", str(d["title"]).strip())[:100]
    desc = re.sub(r"[<>]", "", str(d.get("description", "")).strip())[:4800]
    tags, n = [], 0
    for t in d.get("tags") or []:
        t = re.sub(r"[<>,]", " ", str(t)).strip()
        if t and n + len(t) + 1 <= 480:      # YouTube: 500 characters of tags in all
            tags.append(t)
            n += len(t) + 1
    return {"title": title, "description": desc, "tags": tags}


def _wait(cond_js, secs=20, step=1.0):
    """Ask the page until it answers something real; '' after `secs`. (A Chrome timeout used to count as a yes.)"""
    t0 = time.time()
    while True:
        out = js(cond_js)
        if out and out not in ("false", "", "missing value", "TIMEOUT") and "NO_" not in out:
            return out
        if time.time() - t0 >= secs:
            return ""
        time.sleep(step)


def _box(sel, text):
    """Fill one of Studio's text boxes and read it back. Typing into the focused box does nothing while Chrome
    is in the background, so the text is set directly when typing didn't take. Returns 'OK' or what's wrong."""
    return js("""(function(){var e=document.querySelector(%s); if(!e) return 'NO_BOX'; var want=%s;
      var norm=function(x){return (x||'').replace(/\\s+/g,' ').trim();};
      e.focus(); document.execCommand('selectAll',false,null); document.execCommand('insertText',false,want);
      if(norm(e.innerText)!==norm(want)){ e.textContent=want;
        e.dispatchEvent(new InputEvent('input',{bubbles:true,composed:true,inputType:'insertText',data:want})); }
      e.dispatchEvent(new Event('change',{bubbles:true})); e.blur();
      return norm(e.innerText)===norm(want)?'OK':'MISMATCH '+norm(e.innerText).slice(0,40);})()""" % (json.dumps(sel), json.dumps(text)))


_PL_NOW_JS = """(function(){var p=document.querySelector('ytcp-video-metadata-playlists'); return p?(p.innerText||p.textContent||'').replace(/\\s+/g,' ').trim():'';})()"""


def _pick_playlist(name, desc, log):
    """Put the open video in playlist `name`; 'TICKED' only when Studio shows it afterwards, else what went wrong."""
    if name in js(_PL_NOW_JS):
        return "TICKED"
    out = ""
    for _ in range(2):
        with _front():
            out = _pick_playlist_once(name, desc, log)
        if _wait("""(function(){var p=document.querySelector('ytcp-video-metadata-playlists');
             return p&&(p.textContent||'').replace(/\\s+/g,' ').indexOf(%s)>=0?'yes':'';})()""" % json.dumps(name), 5):
            return "TICKED"
    return out if "TICKED" not in out else "NOT_KEPT"


def add_to_playlist(vid, name, desc, log=print):
    """Put a video that is already on YouTube in its unit playlist (edit page, Save), and check it stayed."""
    close_tab()
    try:
        if not ensure_studio(log):
            return False
        if not _side(vid):
            log(f"[YouTube] Could not open {vid} in Studio")
            return False
        if name in js(_PL_NOW_JS):
            return True
        out = _pick_playlist(name, desc, log)
        if out != "TICKED":
            log(f"[YouTube] {vid}: playlist '{name}' not set yet ({out})")
            return False
        if not _wait("""(function(){var b=document.querySelector('ytcp-button#save'); if(!b||b.hasAttribute('disabled')) return '';
             b.click(); return 'yes';})()""", 15):
            log(f"[YouTube] {vid}: Save stayed disabled after choosing the playlist")
            return False
        time.sleep(4)
        ok = bool(_side(vid)) and bool(_wait("""(function(){var p=document.querySelector('ytcp-video-metadata-playlists');
             return p&&(p.textContent||'').replace(/\\s+/g,' ').indexOf(%s)>=0?'yes':'';})()""" % json.dumps(name), 15))
        log(f"[YouTube] {vid}: " + (f"now in playlist '{name}'" if ok else f"playlist '{name}' did not stay"))
        return ok
    finally:
        close_tab()


def _pick_playlist_once(name, desc, log):
    """Tick the playlist `name` in the upload's playlist picker, creating it (public, oldest first) if needed."""
    js("""(function(){var p=document.querySelector('ytcp-video-metadata-playlists');
      var t=p&&(p.querySelector('.dropdown-trigger')||p.querySelector('ytcp-dropdown-trigger')); if(t) t.click(); return 'ok';})()""")
    if not _wait("String(!!document.querySelector('ytcp-playlist-dialog') && document.querySelector('ytcp-playlist-dialog').offsetParent!==null)"):
        return "NO_PLAYLIST_DIALOG"
    if not _wait("String(document.querySelectorAll('ytcp-playlist-dialog ytcp-checkbox-lit').length>0)", 15):
        js("""(function(){var d=document.querySelector('ytcp-playlist-dialog'); var b=Array.from(d.querySelectorAll('button')).find(function(b){
          return b.getAttribute('aria-label')==='Done';}); if(b) b.click(); return 'ok';})()""")
        return "LIST_EMPTY"       # not filled in (Chrome hidden?): never create a second playlist of the same name
    time.sleep(1)
    find = """(function(){var d=document.querySelector('ytcp-playlist-dialog'); var n=%s;
      var c=Array.from(d.querySelectorAll('ytcp-checkbox-lit')).find(function(c){return ((c.closest('li')||c.parentElement).innerText||'').replace(/\\s+/g,' ').trim().indexOf(n)===0;});
      if(!c) return 'MISSING'; var on=(c.getAttribute('aria-checked')||'')==='true'||!!c.querySelector('[aria-checked=true]');
      if(!on) c.click(); return 'TICKED';})()""" % json.dumps(name)
    out = js(find)
    for _ in range(8):          # the list fills in after the dialog opens
        if "MISSING" not in out:
            break
        time.sleep(1)
        out = js(find)
    if "MISSING" in out:
        log(f"[YouTube] Creating playlist '{name}'")
        js("""(function(){var d=document.querySelector('ytcp-playlist-dialog'); var b=Array.from(d.querySelectorAll('button')).find(function(b){
          return b.getAttribute('aria-label')==='New playlist';}); if(b) b.click(); return 'ok';})()""")
        time.sleep(1.2)
        js("""(function(){var l=Array.from(document.querySelectorAll('tp-yt-paper-listbox')).find(function(e){return e.offsetParent&&/New podcast/.test(e.innerText);});
          var it=l&&Array.from(l.querySelectorAll('tp-yt-paper-item,[role=option],[role=menuitem]')).find(function(e){return /^\\s*New playlist/.test(e.innerText);});
          if(it) it.click(); return 'ok';})()""")
        D = "Array.from(document.querySelectorAll('ytcp-playlist-creation-dialog')).find(function(e){return e.offsetParent;})"
        if not _wait("String(!!(%s))" % D):
            return "NO_CREATE_DIALOG"
        for label, text in (("Add title", name), ("Add description", desc)):
            js("""(function(){var d=%s; var e=Array.from(d.querySelectorAll('#textbox')).find(function(x){return x.getAttribute('aria-label')===%s;});
              if(!e) return 'NO_BOX'; e.focus(); document.execCommand('selectAll',false,null); document.execCommand('insertText',false,%s); return 'OK';})()"""
               % (D, json.dumps(label), json.dumps(text)))
        js("""(function(){var d=%s; var t=Array.from(d.querySelectorAll('ytcp-dropdown-trigger, ytcp-text-dropdown-trigger, [role=button]')).find(function(x){
          return /Date published \\(newest\\)/.test(x.innerText||'');}); if(t) t.click(); return 'ok';})()""" % D)
        time.sleep(1)
        js("""(function(){var it=Array.from(document.querySelectorAll('tp-yt-paper-item,[role=option]')).find(function(e){
          return e.offsetParent && /Date published \\(oldest\\)/.test(e.innerText||'');}); if(it) it.click(); return 'ok';})()""")
        time.sleep(0.8)
        js("""(function(){var d=%s; var t=d.innerText; if(!/Visibility\\s*Public/.test(t)) return 'NOT_PUBLIC';
          var b=Array.from(d.querySelectorAll('button')).find(function(b){return b.getAttribute('aria-label')==='Create';}); b.click(); return 'CREATED';})()""" % D)
        time.sleep(3)
        out = js(find)
    js("""(function(){var d=document.querySelector('ytcp-playlist-dialog'); var b=Array.from(d.querySelectorAll('button')).find(function(b){
      return b.getAttribute('aria-label')==='Done';}); if(b) b.click(); return 'ok';})()""")
    time.sleep(1)
    return out


_PROGRESS_JS = """(function(){var d=document.querySelector('ytcp-uploads-dialog'); if(!d) return 'NO_DIALOG';
  var t=d.textContent.replace(/\\s+/g,' '); if(/Upload(ing)?\\s*\\d+\\s*%|Uploading/i.test(t)&&!/Upload complete/i.test(t)) return 'UPLOADING';
  return /Upload complete|Processing|Checks complete|Checking/i.test(t)?'UPLOADED':'UNKNOWN';})()"""


def _upload_finished(secs):
    t0 = time.time()
    while time.time() - t0 < secs:
        st = js(_PROGRESS_JS)
        if st == "UPLOADED":
            return True
        time.sleep(3)
    return False


_WARN_JS = """(function(){var d=Array.from(document.querySelectorAll('ytcp-dialog')).find(function(e){
  return e.offsetParent && /still checking your content/i.test(e.textContent||'');}); if(!d) return 'NONE';
  var b=Array.from(d.querySelectorAll('button, ytcp-button')).find(function(b){return (b.textContent||'').trim()===%s;});
  if(b){b.click(); return 'CLICKED';} return 'NO_BUTTON';})()"""
_CHECKS_JS = """(function(){var d=document.querySelector('ytcp-uploads-dialog'); if(!d) return 'NO_DIALOG';
  var t=d.textContent.replace(/\\s+/g,' '); return /Checks complete|No issues found|Copyright claim|issues? found/i.test(t)?'DONE':'CHECKING';})()"""
_DONE_JS = """(function(){var b=document.querySelector('ytcp-uploads-dialog #done-button'); if(!b||b.hasAttribute('disabled')) return 'DISABLED';
  b.click(); return 'CLICKED';})()"""


def publish_now(log=print, checks_wait=900):
    """Press Publish. If Studio says it is "still checking your content", press Got it, wait for the checks
    (a few minutes; publishing before them can limit the video), then Publish again; after `checks_wait`
    seconds use Publish anyway."""
    if "CLICKED" not in js(_DONE_JS):
        log("[YouTube] Publish button not ready")
        return False
    time.sleep(3)
    if "NONE" in js(_WARN_JS % json.dumps("__none__")):
        return True
    js(_WARN_JS % json.dumps("Got it"))
    log("[YouTube] Waiting for YouTube's checks before publishing")
    t0 = time.time()
    while time.time() - t0 < checks_wait:
        if js(_CHECKS_JS) == "DONE":
            break
        time.sleep(15)
    js(_DONE_JS)
    time.sleep(3)
    if "CLICKED" in js(_WARN_JS % json.dumps("Publish anyway")):
        log("[YouTube] Checks still running after 15 min: published anyway")
    return True


_STEP_JS = """(function(){var d=document.querySelector('ytcp-uploads-dialog'); if(!d) return 'NO_DIALOG';
  if(d.querySelector('tp-yt-paper-radio-button[name=PUBLIC]')) return 'VISIBILITY';
  return d.getAttribute('workflow-step')||'UNKNOWN';})()"""
_NEXT_JS = """(function(){var b=document.querySelector('ytcp-uploads-dialog #next-button');
  if(!b||b.hasAttribute('disabled')||b.getAttribute('aria-disabled')==='true') return 'DISABLED'; b.click(); return 'CLICKED';})()"""
_TROUBLE_JS = """(function(){var d=document.querySelector('ytcp-uploads-dialog'); if(!d) return '';
  var m=d.textContent.replace(/\\s+/g,' ').match(/(daily upload limit[^.]*|upload limit reached[^.]*|processing abandoned[^.]*|invalid file format[^.]*|upload failed[^.]*)/i);
  return m?m[1].trim().slice(0,120):'';})()"""


def to_visibility(log=print, secs=120):
    """Press Next until the Visibility step is really there. Every press is checked: three blind presses, one of
    them lost, left PPV L05 on "Initial check" as a private draft (15 Dec 2026)."""
    t0, last = time.time(), ""
    while time.time() - t0 < secs:
        last = js(_STEP_JS)
        if last == "VISIBILITY":
            return True
        if last == "NO_DIALOG":
            break
        if js(_NEXT_JS) == "CLICKED":
            for _ in range(6):          # up to 6 s for this press to take; if it didn't, press again
                time.sleep(1)
                if js(_STEP_JS) != last:
                    break
        else:
            time.sleep(2)               # Next is off while Studio saves
    _fail(f"Studio stayed on the '{last}' step" + (f": {t}" if (t := js(_TROUBLE_JS)) not in ("", "TIMEOUT", "missing value") else ""), log)
    return False


def is_live(vid):
    """True when YouTube plays it (public or unlisted, not a draft or private)."""
    try:
        return urllib.request.urlopen(f"https://www.youtube.com/oembed?url=https://www.youtube.com/shorts/{vid}&format=json",
                                      timeout=10).status == 200
    except Exception:
        return False


_DRAFT_JS = """(function(){var d=document.querySelector('ytcp-uploads-dialog');
  if(d&&d.querySelector('#title-textarea #textbox')&&d.innerHTML.indexOf('%s')>=0) return 'open';
  var v=document.querySelector('ytcp-video-metadata-visibility #visibility-text'), t=v?v.innerText.trim():'';
  if(!d&&location.pathname.indexOf('/video/%s/edit')===0&&/^(Scheduled|Unlisted|Public|Private)/.test(t)) return 'saved:'+t;
  return '';})()"""


def open_draft(vid, log=print):
    """Open an unfinished upload of ours again (Studio's own "Edit draft" box): 'OPEN'. If it isn't a draft any more
    (finished or scheduled by hand), Studio opens the video's edit page instead: 'SAVED', with LAST_SAVED filled in.
    ES L06 (18 Dec 2026) was scheduled, so private, and was retried for an hour as a draft that "did not open"."""
    global LAST_SAVED
    goto(f"{STUDIO}/channel/{CHANNEL}/videos/short?d=ud&udvid={vid}")
    time.sleep(6)
    out = _wait(_DRAFT_JS % (vid, vid), 30, 2)
    if not out:         # in a background tab Studio can sit on an empty draft box for good: ask the video's own page
        goto(f"{STUDIO}/video/{vid}/edit")
        time.sleep(4)
        out = _wait(_DRAFT_JS % (vid, vid), 30, 2)
    if out == "open":
        return "OPEN"
    if out.startswith("saved:"):
        vis = re.match(r"Scheduled|Unlisted|Public|Private", out[6:]).group(0).lower()
        LAST_SAVED = {"vis": vis, "when": _read_schedule() if vis == "scheduled" else ""}
        log(f"[YouTube] {vid} is not a draft any more: it is saved ({vis} {LAST_SAVED['when']})".rstrip())
        return "SAVED"
    _fail(f"The unfinished upload {vid} did not open in Studio", log)
    return ""


def upload(media_id, filename, meta, playlist, playlist_desc, log=print, vis="UNLISTED", draft="", on_draft=None, tries=2):
    """Upload one Short, saved as Unlisted (no waiting for YouTube's checks; it already plays in the app).
    If a try fails, Studio is reloaded and it tries once more straight away. `draft`: the id of an upload that
    was left unfinished, which is continued instead of uploading the video a second time; on_draft(id) is called
    as soon as YouTube gives this upload its id. Returns the YouTube video id, or '' (LAST_ERROR says why)."""
    global LAST_ERROR, LAST_SAVED
    LAST_ERROR, LAST_SAVED = "", {}
    state = {"draft": draft or ""}

    def got(v):
        if v and v != state["draft"]:
            state["draft"] = v
            if on_draft:
                on_draft(v)

    for k in range(tries):
        if k:
            log(f"[YouTube] Trying {filename} again straight away" + (f" (continuing {state['draft']})" if state["draft"] else ""))
            time.sleep(5)
        close_tab()             # always a fresh Studio page
        try:
            vid = _upload_once(media_id, filename, meta, playlist, playlist_desc, log, vis, state["draft"], got)
        except Exception as e:
            vid = _fail(f"{type(e).__name__}: {str(e)[:120]}", log)
        finally:
            close_tab()
        if vid:
            LAST_ERROR = ""
            return vid
        if re.search(r"limit|sign in", LAST_ERROR, re.I):
            break               # trying again now can't help
    return ""


def _upload_once(media_id, filename, meta, playlist, playlist_desc, log, vis, draft, got):
    if draft and is_live(draft):      # it was saved after all
        log(f"[YouTube] {draft} is already up")
        return draft
    if not ensure_studio(log):
        return ""
    if draft:
        how = open_draft(draft, log)
        if how == "SAVED":
            return draft
        if not how:
            return ""
        vid = draft
    else:
        if not open_upload_box(log):
            return _fail("Upload dialog did not open", log)
        js("""(function(){window.__up='pending'; fetch(%s).then(function(r){if(!r.ok) throw r.status; return r.blob();}).then(function(b){
          var f=new File([b],%s,{type:'video/mp4'}); var dt=new DataTransfer(); dt.items.add(f);
          var i=document.querySelector('input[name=Filedata]'); i.files=dt.files; i.dispatchEvent(new Event('change',{bubbles:true}));
          window.__up='set '+b.size;}).catch(function(e){window.__up='ERR '+e;}); return 'ok';})()"""
           % (json.dumps(f"http://127.0.0.1:5180/media/{media_id}.mp4"), json.dumps(filename)))
        st = _wait("(window.__up && window.__up!=='pending') ? window.__up : ''", 120)
        if not st.startswith("set"):
            return _fail(f"Could not hand the file to Studio: {st or 'no answer'}", log)
        if not _wait("String(!!document.querySelector('#title-textarea #textbox'))", 60):
            t = js(_TROUBLE_JS)
            return _fail("Details page did not open" + (f": {t}" if t not in ("", "TIMEOUT", "missing value") else ""), log)
        time.sleep(2)
        vid = _wait("""(function(){var a=Array.from(document.querySelectorAll('ytcp-uploads-dialog a')).map(function(a){return a.href||'';})
          .concat([document.querySelector('ytcp-uploads-dialog').innerText]).join(' '); var m=a.match(/youtube\\.com\\/shorts\\/([\\w-]{11})|youtu\\.be\\/([\\w-]{11})/);
          return m?(m[1]||m[2]):'';})()""", 120, 2)
        got(vid)
    for _ in range(3):
        r = _box("#title-textarea #textbox", meta["title"])
        if r == "OK":
            break
        time.sleep(2)
    if r != "OK":
        return _fail(f"Title did not take ({r}): stopping, nothing published", log)
    r = _box("#description-textarea #textbox", meta["description"])
    if r != "OK":
        log(f"[YouTube] Description did not take ({r})")
    pl = _pick_playlist(playlist, playlist_desc, log)
    js("""(function(){var r=document.querySelector('tp-yt-paper-radio-button[name=VIDEO_MADE_FOR_KIDS_NOT_MFK]'); if(r) r.click();
      var t=document.querySelector('ytcp-uploads-dialog #toggle-button'); if(t&&/Show more/i.test(t.innerText)) t.click(); return 'ok';})()""")
    time.sleep(1.5)
    if meta["tags"]:          # a continued draft may have its tags already
        js("""(function(){var i=document.querySelector('ytcp-uploads-dialog input[aria-label=Tags]'); if(!i) return 'NO_TAGS';
          var bar=i.closest('ytcp-chip-bar, ytcp-free-text-chip-bar'); if(bar&&bar.querySelector('ytcp-chip')) return 'HAS_TAGS'; i.focus();
          document.execCommand('insertText',false,%s); i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:13,bubbles:true})); return 'ok';})()"""
           % json.dumps(",".join(meta["tags"]) + ","))
    # NotebookLM's Shorts are illustrated explainers, not realistic footage: no altered-content disclosure
    js("(function(){var r=document.querySelector('tp-yt-paper-radio-button[name=VIDEO_HAS_ALTERED_CONTENT_NO]'); if(r) r.click(); return 'ok';})()")
    time.sleep(1.5)
    if not to_visibility(log):
        return ""
    if not _wait("""(function(){var r=document.querySelector('ytcp-uploads-dialog tp-yt-paper-radio-button[name=%s]'); if(!r) return '';
         if(r.getAttribute('aria-checked')==='true') return 'yes'; r.click(); return '';})()""" % vis, 20):
        return _fail(f"Could not choose {vis.title()} in Studio", log)
    time.sleep(1)
    # the file must be fully uploaded first: leaving the page mid-upload leaves a "Resume upload" draft
    if not _upload_finished(600):
        return _fail("The file did not finish uploading within 10 minutes", log)
    if vis == "PUBLIC":
        if not publish_now(log):
            return ""
    else:
        if not _wait("(function(){return %s==='CLICKED'?'yes':'';})()" % _DONE_JS, 30, 2):
            return _fail("Save button not ready", log)
        time.sleep(3)
        js(_WARN_JS % json.dumps("Publish anyway"))   # "still checking": fine for Unlisted, you choose Public later
    done = _wait("""(function(){var t=Array.from(document.querySelectorAll('ytcp-video-share-dialog, ytcp-uploads-still-processing-dialog, ytcp-dialog'))
      .filter(function(e){return e.offsetParent;}).map(function(e){return e.innerText;}).join(' ');
      var m=t.match(/youtube\\.com\\/shorts\\/([\\w-]{11})/); return /Video (published|saved)/i.test(t)&&m?m[1]:'';})()""", 90, 2)
    js("""(function(){var b=Array.from(document.querySelectorAll('ytcp-video-share-dialog button, ytcp-uploads-still-processing-dialog button, ytcp-dialog button'))
      .find(function(b){return b.offsetParent&&(b.getAttribute('aria-label')==='Close'||b.innerText.trim()==='Close');}); if(b) b.click(); return 'ok';})()""")
    if not done and vid:
        # Studio's "Video published" box can come and go between checks: ask YouTube itself (answers for
        # public and unlisted videos, not for drafts)
        for _ in range(36):         # up to 3 minutes
            if is_live(vid):
                done = vid
                break
            time.sleep(5)
    if not done and vid:
        # saved but YouTube isn't answering yet: keep the id, so it is never uploaded twice
        log(f"[YouTube] Saved {vid}; YouTube has not confirmed it yet (check Studio if it doesn't play)")
        done = vid
    if not done:
        return _fail(f"Publish not confirmed for {filename}", log)
    vid = done
    global LAST_PLAYLIST_OK
    LAST_PLAYLIST_OK = pl == "TICKED"       # if not, the hub adds it later (add_to_playlist)
    log(f"[YouTube] ✅ {'Published' if vis == 'PUBLIC' else 'Uploaded (unlisted)'} https://youtube.com/shorts/{vid} · '{meta['title']}' · playlist '{playlist}' ({pl})")
    return vid


_SIDE_JS = """(function(){var v=document.querySelector('ytcp-video-metadata-visibility #visibility-text');
  var p=document.querySelector('ytcp-video-metadata-editor-sidepanel'); if(!v||!p) return '';
  return JSON.stringify({vis:v.innerText.trim(), side:p.innerText.replace(/\\s+/g,' ')});})()"""


def _side(vid, secs=30):
    goto(f"{STUDIO}/video/{vid}/edit")
    time.sleep(4)
    out = _wait(_SIDE_JS, secs, 2)
    return json.loads(out) if out else None


def make_public(vid, force=False, log=print):
    """See _make_public; works in a Studio tab of its own."""
    close_tab()
    try:
        return _make_public(vid, force, log)
    finally:
        close_tab()


def _make_public(vid, force=False, log=print):
    """Turn an Unlisted upload Public. Waits for YouTube's checks ('Notices: Checking…') unless `force`.
    Returns 'PUBLIC', 'CHECKING', 'ISSUE' (YouTube found a problem: left unlisted for you to look at) or ''."""
    ensure_studio()
    st = _side(vid)
    if not st:
        log(f"[YouTube] Could not open {vid} in Studio")
        return ""
    if st["vis"] == "Public":
        return "PUBLIC"
    notices = st["side"].split("Notices", 1)[-1].split("Visibility", 1)[0].strip()
    if re.search(r"copyright|claim|restrict|block|violat|remov", notices, re.I):
        log(f"[YouTube] {vid}: YouTube's checks found something ({notices[:80]}): left unlisted")
        return "ISSUE"
    if "Checking" in notices and not force:
        return "CHECKING"
    # the visibility popup doesn't open in a background tab: set its radio and Done directly, then Save
    js("""(function(){var p=document.querySelector('ytcp-video-visibility-edit-popup');
      p.querySelector('tp-yt-paper-radio-button[name=PUBLIC]').click();
      setTimeout(function(){p.querySelector('#save-button').click();}, 500); return 'ok';})()""")
    time.sleep(2)
    if "CLICKED" not in js("""(function(){var b=document.querySelector('ytcp-button#save'); if(!b||b.hasAttribute('disabled')) return 'DISABLED';
      b.click(); return 'CLICKED';})()"""):
        log(f"[YouTube] {vid}: Save stayed disabled after choosing Public")
        return ""
    time.sleep(3)
    js(_WARN_JS % json.dumps("Publish anyway"))   # "still checking" warning, if it shows
    time.sleep(3)
    st = _side(vid)
    if st and st["vis"] == "Public":
        log(f"[YouTube] ✅ Now public: https://youtube.com/shorts/{vid}")
        return "PUBLIC"
    log(f"[YouTube] {vid}: still {st and st['vis']} after Save")
    return ""


def _read_schedule():
    """'15 Dec 2026 6:00 PM' from the open edit page's visibility box (box opened and cancelled), or ''."""
    js("(function(){document.querySelector('ytcp-video-metadata-visibility #select-button').click(); return 1;})()")
    time.sleep(4)
    when = js("""(function(){var p=document.querySelector('ytcp-video-visibility-edit-popup'); if(!p) return '';
      var t=p.querySelector('#datepicker-trigger'), i=p.querySelector('ytcp-datetime-picker #input-1 input');
      return t&&i ? t.innerText.trim()+' '+i.value : '';})()""")
    js("(function(){var b=document.querySelector('ytcp-video-visibility-edit-popup #cancel-button'); if(b) b.click(); return 1;})()")
    time.sleep(1)
    leave_clean()
    when = re.sub(r"\s+", " ", when)      # Studio writes "6:00\u202fPM" with a narrow space
    return "" if when in ("", "missing value", "TIMEOUT") else when


def schedule_tomorrow(vid, at="6:00 PM", log=print):
    """See _schedule_tomorrow; works in a Studio tab of its own (it used to leave your tab on the video's edit page,
    and the next upload failed, 15 Dec 2026)."""
    close_tab()
    try:
        return _schedule_tomorrow(vid, at, log)
    finally:
        close_tab()


def _schedule_tomorrow(vid, at="6:00 PM", log=print):
    """Schedule an Unlisted Short to go Public tomorrow at `at` (Studio's time box, channel time zone).
    Owner's rule (14 Dec 2026): a Short uploaded on day D is scheduled on D+1 to go public on D+2.
    Studio's schedule date starts on tomorrow, so only the time is typed. Returns the side panel's
    visibility text ('Scheduled …'), 'PUBLIC', 'ISSUE' (left unlisted for you) or ''."""
    ensure_studio()
    st = _side(vid)
    if not st:
        log(f"[YouTube] Could not open {vid} in Studio")
        return ""
    if st["vis"] == "Public":
        return "PUBLIC"
    if st["vis"].startswith("Scheduled"):
        return "Already " + (_read_schedule() or "scheduled")   # set earlier (by hand or by this): kept as it is
    notices = st["side"].split("Notices", 1)[-1].split("Visibility", 1)[0].strip()
    if re.search(r"copyright|claim|restrict|block|violat|remov", notices, re.I):
        log(f"[YouTube] {vid}: YouTube's checks found something ({notices[:80]}): left unlisted")
        return "ISSUE"
    # the popup exists but has no size in a background tab: drive its parts directly
    js("(function(){document.querySelector('ytcp-video-metadata-visibility #select-button').click(); return 1;})()")
    if not _wait("String(!!document.querySelector('ytcp-video-visibility-edit-popup #second-container-expand-button'))", 15):
        log(f"[YouTube] {vid}: visibility box did not open")
        leave_clean()
        return ""
    js("(function(){document.querySelector('ytcp-video-visibility-edit-popup #second-container-expand-button').click(); return 1;})()")
    time.sleep(2)
    want = time.strftime("%-d %b %Y", time.localtime(time.time() + 86400))
    day = js("""(function(){var t=document.querySelector('ytcp-video-visibility-edit-popup #datepicker-trigger');
      return t?t.innerText.trim():'';})()""")
    if day != want:
        log(f"[YouTube] {vid}: schedule date shows '{day}', expected '{want}': not scheduled")
        js("(function(){var b=document.querySelector('ytcp-video-visibility-edit-popup #cancel-button'); if(b) b.click(); return 1;})()")
        leave_clean()
        return ""
    # the paper-input's own value must be set too, or Studio keeps 12:00 AM (found 14 Dec 2026)
    js("""(function(){var tb=document.querySelector('ytcp-video-visibility-edit-popup ytcp-datetime-picker tp-yt-paper-input#textbox');
      var i=tb.querySelector('input'); tb.value=%s; i.value=tb.value;
      i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true}));
      tb.dispatchEvent(new CustomEvent('blur',{bubbles:true})); i.dispatchEvent(new FocusEvent('blur'));
      i.dispatchEvent(new FocusEvent('focusout',{bubbles:true})); return 1;})()""" % json.dumps(at))
    time.sleep(1.5)
    js("(function(){document.querySelector('ytcp-video-visibility-edit-popup #save-button').click(); return 1;})()")
    time.sleep(2)
    if "CLICKED" not in js("""(function(){var b=document.querySelector('ytcp-button#save'); if(!b||b.hasAttribute('disabled')) return 'DISABLED';
      b.click(); return 'CLICKED';})()"""):
        log(f"[YouTube] {vid}: Save stayed disabled after scheduling")
        leave_clean()
        return ""
    time.sleep(3)
    js(_WARN_JS % json.dumps("Publish anyway"))
    time.sleep(3)
    st = _side(vid)
    if st and st["vis"].startswith("Scheduled"):
        when = _read_schedule()
        if when and not when.endswith(at):
            log(f"[YouTube] ⚠ {vid} scheduled for {when}, not {at}")
        log(f"[YouTube] 🗓 {vid} scheduled public {when or 'tomorrow'}")
        return f"Scheduled {when}".strip()
    log(f"[YouTube] {vid}: still {st and st['vis']} after scheduling")
    leave_clean()
    return ""
