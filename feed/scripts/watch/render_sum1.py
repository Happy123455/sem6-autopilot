#!/usr/bin/env python3
"""Sum 1's moving drawings as short looping clips for the Galaxy Watch (Wear OS has no web view, so the page can't run there).

  scripts/ums/.venv/bin/python scripts/watch/render_sum1.py [http://127.0.0.1:5180]

Opens planner/sum1.html in a hidden Chrome with every /api call blocked (a fresh browser must not overwrite the saved ticks),
steps each drawing's clock frame by frame, and writes data/watch/sum1/: sum1-<step>-<n>-<version>.mp4 + sum1.json (titles,
formula pieces with their colours, the why). Run it again after changing sum1.html; unchanged pages are skipped (--force to redo).
"""
import asyncio, hashlib, json, pathlib, shutil, subprocess, sys
from playwright.async_api import async_playwright

FEED = pathlib.Path(__file__).resolve().parents[2]
PAGE = FEED / "web/public/planner/sum1.html"
OUT = FEED / "data/watch/sum1"
BASE = next((a for a in sys.argv[1:] if a.startswith("http")), "http://127.0.0.1:5180")
SIZE, FPS = 560, 20
STEPS = ["ask", "height", "vb", "k1", "k2", "k3", "vz", "pz", "cf", "be", "w", "fl"]
V = hashlib.sha1(PAGE.read_bytes() + pathlib.Path(__file__).read_bytes()).hexdigest()[:8]

CSS = """html,body{background:#000!important} body *{visibility:hidden!important}
.big:not(.out) .scene>svg{visibility:visible!important;position:fixed!important;left:0!important;top:0!important;width:%dpx!important;height:%dpx!important;max-width:none!important;max-height:none!important;z-index:99;background:#000;transform:none!important}
.big:not(.out) .scene>svg *{visibility:visible!important}
.big,.big *:not(svg):not(svg *){transform:none!important;filter:none!important;overflow:visible!important;contain:none!important;will-change:auto!important}""" % (SIZE, SIZE)

INFO = """() => { const b=document.querySelector('.big:not(.out)'), T=e=>e?e.innerText.replace(/\\s+/g,' ').trim():'';
 const raw=e=>{const c=e.cloneNode(true);c.querySelectorAll('sub').forEach(s=>{s.textContent='_'+s.textContent+'_'});return c.textContent.trim()};
 return {t:raw(b.querySelector('.hd h2')), say:T(b.querySelector('.hd p')), nt:T(b.querySelector('.fx .nt')),
  hs:[...b.querySelectorAll('.fx [data-h]')].map(x=>T(x)),
  fx:[...b.querySelector('.fx .fr').children].map(x=>x.classList.contains('op')?raw(x):[raw(x.querySelector('b')),raw(x.querySelector('span')),raw(x.querySelector('small')),getComputedStyle(x).getPropertyValue('--tc').trim(),x.classList.contains('res')?1:0])}}"""


async def one(ctx, step, n_jobs):
    """every height or part of one step → [(info, clip name)]"""
    page = await ctx.new_page()
    await page.add_init_script("window.setInterval=()=>0")     # the page's own timer would change the height under us
    await page.goto(f"{BASE}/planner/sum1.html?step={step}", wait_until="load")
    await page.wait_for_selector(".big .scene>svg")
    await page.wait_for_timeout(2600)                          # the formula's pieces fly in first
    why = {}
    for k in ("why", "cls"):
        if await page.locator(f'.big:not(.out) .tabs [data-t="{k}"]').count():
            await page.evaluate("k=>document.querySelector(`.big:not(.out) .tabs [data-t=\"${k}\"]`).click()", k)
            why[k] = await page.evaluate("()=>document.querySelector('.big:not(.out) .pp').innerText.trim()")
            await page.evaluate("k=>document.querySelector(`.big:not(.out) .tabs [data-t=\"${k}\"]`).click()", k)
    n = await page.evaluate("()=>document.querySelectorAll('.big:not(.out) .fx [data-h]').length") or 1
    frames, css = [], None
    for i in range(n):
        if css:
            await css.evaluate("e=>e.remove()")
        await page.evaluate("i=>{const b=document.querySelector(`.big:not(.out) .fx [data-h=\"${i}\"]`); if(b) b.click()}", i)
        await page.wait_for_timeout(1900)
        info = await page.evaluate(INFO)
        css = await page.add_style_tag(content=CSS)
        await page.wait_for_timeout(450)
        secs = await page.evaluate("""()=>{const s=document.querySelector('.big:not(.out) .scene>svg'); let m=0;
          for(const a of document.getAnimations()){ if(!s.contains(a.effect.target)) continue; const t=a.effect.getComputedTiming(); if(t.iterations===Infinity) m=Math.max(m,t.duration/1000); a.pause(); }
          s.querySelectorAll('animate,animateTransform,animateMotion').forEach(a=>{m=Math.max(m,parseFloat(a.getAttribute('dur'))||0)}); s.pauseAnimations(); return Math.min(8,Math.max(4,m||4))}""")
        name = f"sum1-{step}-{i}-{V}.mp4"
        tmp = OUT / (name + ".part.mp4")
        ff = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-profile:v", "main", "-preset", "slow", "-crf", "24",
                               "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(tmp)], stdin=subprocess.PIPE)
        for f in range(round(secs * FPS)):
            await page.evaluate("""t=>{const s=document.querySelector('.big:not(.out) .scene>svg'); s.setCurrentTime(t/1000);
              for(const a of document.getAnimations()) if(s.contains(a.effect.target)) a.currentTime=t}""", f * 1000 / FPS)
            ff.stdin.write(await page.screenshot(type="jpeg", quality=93, clip={"x": 0, "y": 0, "width": SIZE, "height": SIZE}))
        ff.stdin.close()
        if ff.wait():
            raise RuntimeError(name)
        tmp.rename(OUT / name)
        frames.append({"clip": name, "l": info["hs"][i] if info["hs"] else "", "nt": info["nt"], "say": info["say"], "fx": info["fx"]})
        print(name, f"{secs:.1f}s", round((OUT / name).stat().st_size / 1000), "KB", flush=True)
    await page.close()
    return {"id": step, "t": info["t"].split(". ", 1)[-1], "say": info["say"], "why": why.get("why", ""), "cls": why.get("cls", ""), "f": frames}


async def main():
    old = OUT / "sum1.json"
    if old.exists() and "--force" not in sys.argv and json.loads(old.read_text()).get("v") == V:
        return print("Sum 1's clips are up to date")
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        ctx = await b.new_context(viewport={"width": 720, "height": 900}, color_scheme="dark", reduced_motion="no-preference")
        await ctx.route("**/api/**", lambda r: r.abort())
        gate = asyncio.Semaphore(4)
        async def run(s):
            async with gate:
                return await one(ctx, s, 4)
        steps = await asyncio.gather(*(run(s) for s in STEPS))
        await b.close()
    (OUT / "sum1.json").write_text(json.dumps({"v": V, "t": "Sum 1 · Wind load", "steps": steps}, ensure_ascii=False))
    keep = {f["clip"] for s in steps for f in s["f"]} | {"sum1.json"}
    for f in OUT.iterdir():
        if f.name not in keep:
            f.unlink()
    print("total", round(sum(f.stat().st_size for f in OUT.iterdir()) / 1e6, 1), "MB")

asyncio.run(main())
