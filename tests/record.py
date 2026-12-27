"""Optional silent screen capture of the live local simulator walkthrough."""
from pathlib import Path
import os, subprocess, tempfile
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = Path(os.environ["SHOWCASE"]).resolve()
out.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder=Path(tmp)
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page=browser.new_page(offline=True,viewport={"width":1280,"height":800},reduced_motion="no-preference")
    page.goto((root/"index.html").as_uri())
    page.click("#visitor")
    page.wait_for_selector("#perspective:visible")
    page.click("#room")
    page.evaluate("scrollTo(0,0)")
    page.mouse.move(0,0)
    page.wait_for_timeout(800)
    stamps=[]
    def capture():
        stamps.append(page.evaluate("performance.now()")/1000)
        page.screenshot(path=folder/f"{len(stamps)}.jpg",quality=93)
    capture()
    page.wait_for_timeout(1550)
    page.click("#watch")
    page.mouse.move(0,0)
    for step in range(1,11):
        page.wait_for_function("s=>document.getElementById('story').textContent.startsWith(s+' /')",arg=step,timeout=10000)
        start=page.evaluate("performance.now()")
        while page.evaluate("performance.now()")-start<1250:
            capture()
        capture()
        print(step,len(stamps))
    page.wait_for_timeout(1550)
    capture()
    browser.close()
    with (folder/'list.txt').open("w") as stream:
        for i,end in enumerate(stamps[1:]+[stamps[-1]+1]):
            print(f"file '{i+1}.jpg'\nduration {end-stamps[i]:.4f}",file=stream)
        print(f"file '{len(stamps)}.jpg'",file=stream)
    subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-f","concat","-i","list.txt","-vf","fps=25,format=yuv420p","-an","-c:v","libx264","-threads","3","-crf","17","-movflags","+faststart",str(out/"PersPecTives-Simulator.mp4")],cwd=folder,check=True)
