"""NotebookLM Video Overview "Short" (9:16) for each lecture, made right after its infographic.

Flow (owner's request, 10 Dec 2026): in the lecture's notebook, Studio -> Video Overview -> format Short,
only that lecture's audio ticked as the source, Generate now; wait until it is drawn, then save the MP4 next
to the audio as '<lecture>_Short.mp4' and note it in the sidecar ("short"). The mind map JSON
(sem6_lectures.json) carries it to the feed: the planner's day card and the Syllabus Shorts feed play it.

A Short costs about 8% of NotebookLM's AI usage (the dialog's "Estimated use"), so the hub skips it when the
dialog says the usage is full and the lecture stays queued for shorts ("short_pending" in the sidecar).
"""
import json
import re
import time
from pathlib import Path

SHORT_TIMEOUT = 40 * 60          # a Short can take a while to render

# Owner's request (13 Dec 2026): every Short is told how to tell the story (iterative problem-solving: obvious try ->
# visible failure -> one fix -> ... -> reveal), with a story shape it picks to suit the lecture. The text is typed into
# the dialog's "What should the video focus on?" box (5000 characters at most). Edit the file to change it; an empty
# or missing file means no prompt (NotebookLM's own default).
PROMPT_FILE = Path(__file__).with_name("short_prompt.txt")
PROMPT_MAX = 5000


def short_prompt():
    try:
        p = PROMPT_FILE.read_text(encoding="utf-8").strip()
    except OSError:
        return ""
    # the Chrome bridge cuts everything after "//" on a line as a comment, which would break the script
    return p.replace("//", "/ /")[:PROMPT_MAX]


def _js_start(target, prompt="", dry=False):
    """One step of the Video Overview dialog per call; returns what it did (the caller loops).
    dry=True stops at 'READY' instead of pressing Generate (for testing the dialog)."""
    return """(function(){
      var label=function(b){return (b.innerText||'').replace(/keyboard_arrow_(down|right)|check(mark)?|New!/g,'').replace(/\\s+/g,' ').trim();};
      var d=document.querySelector('mat-dialog-container');
      if(!d){
        var tile=document.querySelector('[aria-label="Video Overview"]');
        if(!tile||!tile.offsetParent){
          var tabs=Array.from(document.querySelectorAll('.mdc-tab,[role=tab]'));
          var st=tabs.find(function(t){return (t.innerText||'').toLowerCase().indexOf('studio')>=0;});
          if(st){st.click();return 'STUDIO_TAB';}
          return 'NO_TILE';
        }
        tile.click(); return 'OPENED_DIALOG';
      }
      var target=""" + json.dumps(target.lower()) + """;
      var same=function(n){n=(n||'').trim().toLowerCase(); return n===target||n===target+'.m4a';};
      var opts=Array.from(d.querySelectorAll('mat-list-option'));
      if(opts.length){
        var hit=0;   // the same recording can be listed twice (a slow upload sent again): use the first copy only
        opts.forEach(function(o){var n=((o.querySelector('.item-name')||o).textContent||'');
          var want=same(n)&&!hit++, sel=o.getAttribute('aria-selected')==='true'; if(want!==sel) o.click();});
        var picked=opts.filter(function(o){return o.getAttribute('aria-selected')==='true';});
        if(picked.length!==1||!same((picked[0].querySelector('.item-name')||picked[0]).textContent)) return 'FIXING_SOURCES';
        var ok=Array.from(d.querySelectorAll('button')).find(function(b){return ['confirm','done','save'].indexOf(label(b).toLowerCase())>=0;})
          ||d.querySelector('button[aria-label=Back]');
        if(ok){ok.click();window.__srcok=true;return 'CONFIRMED_SOURCES';}
        return 'WAIT_SOURCES';
      }
      if((d.innerText||'').indexOf('Video Overview')<0&&!d.querySelector('mat-list-option')){
        var x=Array.from(d.querySelectorAll('button')).find(function(b){return (b.innerText||'').trim()==='close';});
        if(x) x.click(); return 'CLOSED_OTHER_DIALOG';
      }
      var menu=Array.from(document.querySelectorAll('[role=menuitemradio],[role=menuitem]'));
      if(menu.length){document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return 'CLOSED_MENU';}
      var short=Array.from(d.querySelectorAll('mat-radio-button')).find(function(r){return (r.innerText||'').trim().indexOf('Short')===0;});
      if(!short) return 'NO_SHORT_FORMAT';
      if(!short.querySelector('input:checked')){(short.querySelector('input')||short).click();return 'PICKED_SHORT';}
      var btns=Array.from(d.querySelectorAll('button'));
      var src=btns.find(function(b){return /^\\d+ sources?$/.test(label(b));});
      if(src&&(label(src)!=='1 source'||!window.__srcok)){src.click();return 'OPEN_SOURCES';}
      var pr=""" + json.dumps(prompt) + """;
      var ta=d.querySelector('.custom-topic-card textarea')||d.querySelector('textarea[aria-label*="focus on"]');
      var cust=d.querySelector('.custom-topic-header');
      var custOn=function(){return !!cust&&cust.getAttribute('aria-pressed')==='true';};
      if(pr&&ta){
        // NotebookLM pre-selects its first suggested topic once the suggestions load, and the box is only used when
        // the "Customised topic" card is pressed (found 13 Dec 2026): wait for the suggestions, press our card, type.
        var sug=Array.from(d.querySelectorAll('.suggestion-cards-row button'));
        if(sug.some(function(b){return !(b.innerText||'').replace(/pen_spark|checkmark/g,'').trim();})&&(window.__swait=(window.__swait||0)+1)<=10) return 'WAIT_SUGGESTIONS';
        if(cust&&!custOn()&&(window.__ctry=(window.__ctry||0)+1)<=4){cust.click(); return 'PICKED_CUSTOM_TOPIC';}
        if(ta.value!==pr&&(window.__ptry=(window.__ptry||0)+1)<=3){ta.focus(); ta.value=pr; ta.dispatchEvent(new Event('input',{bubbles:true}));
          ta.dispatchEvent(new Event('change',{bubbles:true})); ta.blur(); return 'TYPED_PROMPT';}
      }
      var told=!pr?'':(ta&&ta.value===pr&&custOn()?' +prompt':' (PROMPT NOT TAKEN)');
      var bars=Array.from(d.querySelectorAll('[style*="width"]')).map(function(e){return parseFloat(e.style.width)||0;});
      var gen=btns.find(function(b){return label(b).toLowerCase()==='generate now';});
      var on=function(b){return b&&!b.disabled&&b.getAttribute('aria-disabled')!=='true';};
      var full=bars.length>=2&&bars[0]+bars[1]>100.5;
      if(""" + ("true" if dry else "false") + """) return 'READY '+bars.join('+')+told+(on(gen)?' gen-on':' gen-off');
      if(!full&&on(gen)){gen.click();return 'GENERATING '+bars.join('+')+told;}
      var later=btns.find(function(b){return label(b).toLowerCase()==='generate later';});
      if((full||(gen&&!on(gen)))&&on(later)){later.click();return 'LATER '+bars.join('+');}
      if(full) return 'USAGE_FULL '+bars.join('+');
      return 'WAIT_GENERATE';
    })()"""


# The source must also be the only one ticked in the Sources panel: the dialog starts from that selection.
def _only_source_js(target):
    return """(function(){
      var tabs=Array.from(document.querySelectorAll('.mdc-tab,[role=tab]'));
      var s=tabs.find(function(t){return (t.innerText||'').toLowerCase().indexOf('sources')>=0;});
      if(!document.querySelector('.single-source-container')||!document.querySelector('.single-source-container').offsetParent){if(s){s.click();return 'SOURCES_TAB';}}
      var t=""" + json.dumps(target.lower()) + """, did=0, hit=0;   // a recording listed twice: tick the first copy only
      Array.from(document.querySelectorAll('.single-source-container')).forEach(function(r){
        var c=r.querySelector('mat-checkbox'); if(!c) return;
        var b=r.querySelector('button.source-stretched-button'), n=((b&&b.getAttribute('aria-label'))||'').trim().toLowerCase();
        var on=c.classList.contains('mat-mdc-checkbox-checked'), want=(n===t||n===t+'.m4a')&&!hit++;
        if(on!==want){(c.querySelector('input')||c).click();did++;}
      });
      return did?'CHANGED':'ONLY_TARGET';
    })()"""


# Every Video Overview entry in Studio's list, newest first, with its index `i` among all artifact items:
# state "ready" (videocam icon), "busy" (being generated) or "later" (booked with Generate later: "Scheduled for
# after 6pm" - NotebookLM generates it itself then, so the hub only waits and collects it).
_VIDEOS_JS = """JSON.stringify(Array.from(document.querySelectorAll('artifact-library-item')).map(function(x,i){
  var t=(x.innerText||''), ic=((x.querySelector('mat-icon')||{}).textContent||'').trim();
  var busy=!!x.querySelector('mat-progress-spinner,.mat-mdc-progress-spinner,mat-spinner')||/generating/i.test(t)||ic==='progress_activity';
  var vid=ic==='videocam'||/video overview/i.test(t);
  // booked with Generate later: 'Scheduled for after 6pm' (NotebookLM makes it then by itself)
  var later=/scheduled for/i.test(t)||x.querySelector('button.artifact-stretched-button[disabled]')!==null;
  return {i:i, icon:ic, t:t.slice(0,160), vid:vid, state: busy?'busy':later?'later':(ic==='videocam'?'ready':'later')};
}).filter(function(a){return a.vid;}))"""


def videos(nb, uuid):
    try:
        return json.loads(nb(_VIDEOS_JS, uuid))
    except Exception:
        return None


_ENTRY = re.compile(r"^\s*videocam\s*(?:Unread\s*)?(.*?)\s+(\d+:\d\d)\s*·\s*Short", re.S)


def title_of(v):
    """The video's own title from its list entry ('videocam Unread <title> 1:25 · Short · 1 source …'). Works with
    and without line breaks (a background tab gives its text without them)."""
    m = _ENTRY.match((v or {}).get("t", ""))
    return re.sub(r"\s+", " ", m.group(1)).strip() if m else ""


def start_short(nb, uuid, name, log=print):
    """Open Video Overview, pick Short and only `name` as the source, Generate now.
    Returns 'started', 'later' (usage full: booked with Generate later), 'usage_full' or 'failed'."""
    target = Path(name).stem
    for _ in range(8):
        if "ONLY_TARGET" in nb(_only_source_js(target), uuid):
            break
        time.sleep(0.8)
    states = []
    nb("window.__srcok=false;window.__ptry=0;window.__ctry=0;window.__swait=0;'ok'", uuid)   # the dialog's source picker must be opened and checked for every Short
    js = _js_start(target, short_prompt())
    for _ in range(45):
        out = (nb(js, uuid) or "").strip()
        if not states or states[-1] != out[:40]:
            states.append(out[:40])
        if out.startswith("GENERATING"):
            log(f"[Short] Generating a Video Overview Short for {name} (AI usage {out[11:]})")
            return "started"
        if out.startswith("LATER"):
            log(f"[Short] NotebookLM's AI usage is full ({out[6:]}); booked {name} with Generate later")
            return "later"
        if out.startswith("USAGE_FULL"):
            nb("(function(){var b=Array.from(document.querySelectorAll('mat-dialog-container button')).find(function(b){"
               "return (b.innerText||'').trim()==='close';}); if(b) b.click(); return 'ok';})()", uuid)
            log(f"[Short] NotebookLM's AI usage is full ({out[11:]}); {name} waits for the next round")
            return "usage_full"
        time.sleep(1.0)
    log(f"[Short] Could not start the Short for {name}: {' > '.join(states)}")
    nb("(function(){var b=Array.from(document.querySelectorAll('mat-dialog-container button')).find(function(b){"
       "return (b.innerText||'').trim()==='close';}); if(b) b.click(); return 'ok';})()", uuid)
    return "failed"


DOWNLOADS = Path.home() / "Downloads"
FFMPEG = "/opt/homebrew/bin/ffmpeg"     # launchd has no Homebrew PATH
FFPROBE = "/opt/homebrew/bin/ffprobe"


def _poster_and_secs(dest, log=print):
    import subprocess
    secs = None
    try:
        r = subprocess.run([FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dest)],
                           capture_output=True, text=True, timeout=30)
        secs = round(float(r.stdout.strip()), 1)
        subprocess.run([FFMPEG, "-y", "-v", "error", "-ss", str(min(3.0, secs / 3)), "-i", str(dest), "-frames:v", "1",
                        "-vf", "scale=540:-2", "-q:v", "4", str(Path(dest).with_suffix(".jpg"))], timeout=60)
    except Exception as e:
        log(f"[Short] ffprobe/poster failed for {Path(dest).name}: {e}")
    return secs


_BACK_JS = ("(function(){if(document.querySelector('artifact-library-item')&&!document.querySelector('video')) return 'LIST';"
            "var b=Array.from(document.querySelectorAll('button')).find(function(b){"
            "return (b.innerText||'').indexOf('arrow_back')>=0 || (b.getAttribute('aria-label')||'')==='Close'"
            " || (b.getAttribute('aria-label')||'').indexOf('Back')>=0;}); if(b){b.click(); return 'BACK';} return 'NONE';})()")


def download_short(nb, uuid, index, dest, log=print, timeout=240):
    """Open the artifact at list position `index` (a ready video) in Studio, fetch its MP4 inside the page (signed in as you) and pass it to the
    Mac in base64 pieces; save to `dest` with a poster JPG. Returns its length in seconds, or None.
    (Menu -> Download clicked from a script does not start a Chrome download, so this reads the player's file.)"""
    import base64
    dest = Path(dest)
    for _ in range(4):
        if "LIST" in nb(_BACK_JS, uuid):
            break
        time.sleep(1)
    title = f"item {index}"
    out = nb("""(function(){var x=document.querySelectorAll('artifact-library-item')[""" + str(int(index)) + """];
      if(!x||(x.innerText||'').indexOf('videocam')!==0) return 'NOT_A_READY_VIDEO';
      var b=x.querySelector('button.artifact-stretched-button')||x.querySelector('button'); b.click(); return 'OPENED';})()""", uuid)
    if "OPENED" not in out:
        log(f"[Short] Could not open '{title}': {out}")
        return None
    src = ""
    for _ in range(20):
        time.sleep(1)
        src = nb("(function(){var v=document.querySelector('video'); if(v) v.pause(); return v?(v.currentSrc||v.src||''):'';})()", uuid)
        if src.startswith("http"):
            break
    if not src.startswith("http"):
        log(f"[Short] No video player for '{title}'")
        return None
    # the URL is read in the page: the Chrome bridge strips everything after "//" as a comment
    nb("""(function(){window.__vs=null; var v=document.querySelector('video'); fetch(v.currentSrc||v.src,{credentials:'include'}).then(function(r){
      if(!r.ok) throw r.status; return r.blob();}).then(function(b){var f=new FileReader();
      f.onload=function(){window.__vs=f.result.split(',')[1];}; f.readAsDataURL(b);}).catch(function(e){window.__vs='ERR'+e;});
      return 'STARTED';})()""", uuid)
    t0, total = time.time(), 0
    while time.time() - t0 < timeout:
        time.sleep(2)
        n = nb("String(window.__vs ? (window.__vs.indexOf('ERR')===0 ? window.__vs : window.__vs.length) : 0)", uuid)
        if n.startswith("ERR"):
            log(f"[Short] Fetch of '{title}' failed: {n}")
            return None
        if n.isdigit() and int(n) > 0:
            total = int(n)
            break
    if not total:
        log(f"[Short] Fetch of '{title}' timed out")
        return None
    chunks = [nb(f"window.__vs.substr({off},900000)", uuid) for off in range(0, total, 900000)]
    nb("window.__vs=null; 'ok'", uuid)
    data = base64.b64decode("".join(chunks))
    if len(data) < 10000 or data[4:8] != b"ftyp":
        log(f"[Short] '{title}' did not come back as an MP4 ({len(data)} bytes)")
        return None
    dest.write_bytes(data)
    # back to the Studio list
    nb(_BACK_JS, uuid)
    secs = _poster_and_secs(dest, log)
    log(f"[Short] ✅ Saved {dest} ({len(data) // 1024} KB, {secs} s)")
    return secs or 60.0


def generate_later_item(nb, uuid, index, log=print):
    """A Short booked with "Generate later": press its Generate button now (tried every 3 hours by the hub).
    True if a Generate button was pressed. (Not seen yet: written from the dialog's wording, 10 Dec 2026.)"""
    out = nb("""(function(){var x=document.querySelectorAll('artifact-library-item')[""" + str(int(index)) + """];
      if(!x) return 'NO_ITEM';
      var b=Array.from(x.querySelectorAll('button,[role=button]')).find(function(b){return /generate/i.test((b.innerText||'')+(b.getAttribute('aria-label')||''));});
      if(!b){var s=x.querySelector('button.artifact-stretched-button'); if(s){s.click(); return 'OPENED';} return 'NO_BUTTON';}
      b.click(); return 'CLICKED';})()""", uuid)
    if "OPENED" in out:   # the booked entry may open a page with the Generate button instead
        time.sleep(2)
        out = nb("""(function(){var b=Array.from(document.querySelectorAll('button')).find(function(b){
          return /^generate( now)?$/i.test((b.innerText||'').trim());}); if(!b) return 'NO_BUTTON'; b.click(); return 'CLICKED';})()""", uuid)
    log(f"[Short] Booked Short at item {index}: {out}")
    return "CLICKED" in out


_CLEAR_SHEETS = """(function(){var n=0; Array.from(document.querySelectorAll('source-attribution-dialog')).forEach(function(d){
  var w=d.closest('.cdk-global-overlay-wrapper')||d.closest('.cdk-overlay-pane'); if(w){w.remove(); n++;}});
  document.querySelectorAll('.cdk-overlay-backdrop').forEach(function(b){b.remove();}); return String(n);})()"""


def video_source(nb, uuid, index):
    """The source a ready video was made from (its menu -> View sources), e.g. 'PPV_Lec03_2026-12-10_Thursday_0745.m4a'.
    The Sources sheet's closing animation never finishes in a background tab, so old sheets pile up: they are
    removed first, and only a fresh sheet is read."""
    nb("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));'ok'", uuid)
    nb(_CLEAR_SHEETS, uuid)
    out = nb("""(function(){var x=document.querySelectorAll('artifact-library-item')[""" + str(int(index)) + """];
      if(!x) return 'NO_ITEM';
      var b=Array.from(x.querySelectorAll('button')).find(function(b){return (b.textContent||'').indexOf('more_vert')>=0;});
      if(!b) return 'NO_MENU'; b.click(); return 'MENU';})()""", uuid)
    if "MENU" not in out:
        return ""
    # a plain click() doesn't always open the menu (11 Dec 2026): send pointer events when it didn't
    for i in range(4):
        time.sleep(0.8)
        if nb("String(document.querySelectorAll('[role=menuitem]').length)", uuid).strip() not in ("", "0"):
            break
        if i == 1:
            nb("""(function(){var x=document.querySelectorAll('artifact-library-item')[""" + str(int(index)) + """]; if(!x) return 'NO';
              var b=Array.from(x.querySelectorAll('button')).find(function(b){return (b.textContent||'').indexOf('more_vert')>=0;}); if(!b) return 'NO';
              ['pointerdown','mousedown','pointerup','mouseup','click'].forEach(function(t){b.dispatchEvent(new
                (t.indexOf('pointer')===0?PointerEvent:MouseEvent)(t,{bubbles:true,cancelable:true,view:window}));}); return 'OK';})()""", uuid)
    # NotebookLM renamed 'View sources' to 'View prompt and sources' (seen 11 Dec 2026)
    nb("""(function(){var m=Array.from(document.querySelectorAll('[role=menuitem]')).find(function(m){
      return /view (prompt and )?sources/i.test(m.textContent||'');}); if(m) m.click(); return m?'ok':'none';})()""", uuid)
    src = ""
    for _ in range(6):
        time.sleep(1)
        src = nb("""(function(){var d=Array.from(document.querySelectorAll('source-attribution-dialog')).pop(); if(!d) return '';
          var t=Array.from(d.querySelectorAll('.source-chip')).map(function(c){return (c.textContent||'').replace(/video_audio_call|audio_file|description|article/g,'').trim();})
            .filter(function(s){return s;});
          return t.join('|');})()""", uuid)
        if src:
            break
    nb(_CLEAR_SHEETS, uuid)
    nb("document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));'ok'", uuid)
    return src.split("|")[0].strip() if src else ""


def key_of(v):
    """A ready video's identity in the list: its title and length ('How Geometry…|1:25')."""
    m = _ENTRY.match((v or {}).get("t", ""))
    return (re.sub(r"\s+", " ", m.group(1)).strip() + "|" + m.group(2)) if m else ""
