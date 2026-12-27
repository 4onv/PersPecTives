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
    browser.close()
    assert not checks
