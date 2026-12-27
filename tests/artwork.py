"""Render our procedural SVG artwork as a Lens texture in Chromium."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page=browser.new_page(viewport={"width":800,"height":600},offline=True)
    page.goto((root/"index.html").as_uri())
    page.evaluate("""()=>{
        const svg=document.querySelector('#scene')
        svg.setAttribute("viewBox","0 0 800 600")
        svg.querySelector("#drawing").innerHTML='<use href="#art"/>'
        document.body.replaceChildren(svg)
    }""")
    page.screenshot(path=root/"Assets"/"Crossing.png")
    browser.close()
