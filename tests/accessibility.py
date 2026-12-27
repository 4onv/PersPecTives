"""Requires a local axe-core distribution. No runtime web requests."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    checks=[]
    for w in [1366,390]:
        page=browser.new_page(viewport={"width":w,"height":860},offline=True,reduced_motion='reduce')
        page.goto((root/"index.html").as_uri())
        page.add_script_tag(path=os.environ['AXE_PATH'])
        for action in ["", "#calibrate", "#watch"]:
            if action:
                page.click(action)
            bad=page.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])""")
            print(w,action or "main",bad)
            checks.extend(bad)
            page.keyboard.press("Escape")
        page.close()
    # axe misses keyboard targets hidden behind a sticky article.
    for w,h in [(320,685),(390,844),(520,670)]:
        p=browser.new_page(viewport=dict(width=w,height=h),offline=True,reduced_motion="reduce")
        p.goto((root/"index.html").as_uri())
        p.select_option("#case","2")
        p.click("#watch")
        p.keyboard.press("Escape")
        for key in ["Tab"]*23+["Shift+Tab"]*23:
            p.keyboard.press(key)
            covered=p.evaluate("""()=>{
              const e=document.activeElement, r=e.getBoundingClientRect();
              const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
              if(e!==document.body&&!e.contains(top))return e.outerHTML.slice(0,140);
            }""")
            assert not covered,(w,key,covered)
        p.close()
        print(w,"forward and reverse keyboard focus visible")
    browser.close()
    assert not checks
