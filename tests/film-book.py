"""Timed, captioned screen captures of the real local service and its browser client.
Run with SHOWCASE, CHROMIUM and FFmpeg (drawtext and libx264) available.
No upload, native Preview, narration or post-production replacement of app content.
"""
from pathlib import Path
import tempfile,os,subprocess
from playwright.sync_api import sync_playwright,expect

root=Path(__file__).resolve().parents[1]
out=Path(os.environ["SHOWCASE"]).resolve()
out.mkdir(exist_ok=True)
film=out/"PersPecTives-Installation.mp4"
if film.exists():raise FileExistsError("Choose a fresh showcase directory")
with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    d=Path(tmp)
    server=subprocess.Popen(["node","server.js"],cwd=root,stdout=subprocess.PIPE,text=True,
        env=dict(os.environ,PORT="0",STUDY_DB=str(d/"demo.sqlite")))
    frames=[];titles=[];duration=0
    def snap(seconds):
        global duration
        # Never include a key input, even when masked.
        for field in ["#privateKey","#readerKey","#entryKey"]:
            assert p.locator(field).is_hidden()
        assert p.evaluate('!document.body.textContent.includes("PT1.")')
        frames.append((len(frames),seconds))
        p.screenshot(path=d/f"{len(frames)-1}.jpg",quality=95)
        duration+=seconds
    def chapter(text):
        titles.append((duration,text))
    try:
        url=server.stdout.readline().strip().split()[-1]
        browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        p=browser.new_page(viewport={"width":1440,"height":950},reduced_motion="reduce")
        p.goto(url)
        p.wait_for_selector("#perspective:visible")
        # Keep P1 at +20 and P2 at centre, matching the printed example.
        p.click("#pinView")
        p.locator("#x").fill("0")
        p.click("#pinView")
        p.locator("#x").fill("20")
        p.click("#saveRevision")
        p.click("#createBook")
        p.wait_for_selector("#privateKey:visible")
        p.click("#bookClose")
        p.mouse.move(1,1)
        p.locator("#x").fill("0")
        p.evaluate("scrollTo(0,0)")
        chapter("A gallery installer checks 15 positions. Can everyone see the canoe?")
        snap(4.4)
        chapter("Move just 20 cm right. The canoe vanishes between the checks.")
        for x in range(1,21):
            p.locator("#x").fill(str(x))
            snap(.08)
        assert p.inner_text("#score")=="76.7%"
        snap(3.2)
        chapter("At a 160 cm eye height, the canoe returns. The lower line still fails.")
        p.select_option("#quickEye","160")
        assert p.inner_text("#score")=="100%" and "fails" in p.inner_text("#exception")
        snap(2.36)
        p.select_option("#quickEye","95")
        assert p.inner_text("#score")=="76.7%"
        snap(1.10)
        chapter("At this eye height, the divider hides the canoe along an 11 cm stretch.")
        p.click("#room")
        snap(3.8)
        p.click("#section")
        snap(2.6)
        chapter("Start with the smallest lift that clears the path, just 15 cm.")
        p.click("#alternate")
        p.mouse.move(0,0)
        for split in [64,*range(62,8,-3),*range(10,95,3),*range(94,63,-3)]:
            p.locator("#reveal").fill(str(split))
            snap(.06)
        snap(1.9)
        p.click("#adopt")
        p.mouse.move(1,1)
        chapter("The full print is visible. Only 0.83 mm separates the ray and the divider.")
        assert p.input_value("#base")=="132"
        snap(4.0)
        p.click("#bookOpen")
        chapter("Compare the saved installation with the working layout.")
        snap(3.6)
        p.click("#commitPage")
        expect(p.locator("#sheets")).to_have_value("2")
        chapter("The server checks both viewing lines. R2 still misses the 5 mm target.")
        assert "0.83 mm" in p.inner_text("#toleranceNote")
        snap(5)
        chapter("For a 5 mm vertical allowance, lift the print another 5 cm.")
        p.click("#fit")
        p.evaluate("scrollTo(0,0)")
        p.mouse.move(1,1)
        snap(3.0)
        p.click("#adopt")
        p.mouse.move(1,1)
        snap(2.3)
        p.click("#saveRevision")
        expect(p.locator("#sheets")).to_have_value("3")
        assert "5.00 mm" in p.inner_text("#toleranceNote")
        chapter("Revision 3 meets the target. Export the measurements for a physical check.")
        snap(3.1)
        p.select_option("#sheets","1")
        expect(p.locator("#exportScope")).to_contain_text("saved R1")
        assert p.input_value("#base")=="137"
        chapter("Review the original R1 measurements. The working mount stays at 137 cm.")
        snap(3.5)
        with p.expect_download() as doc:
            p.click("#printPage")
        report=d/doc.value.suggested_filename
        assert report.suffix==".html"
        doc.value.save_as(report)
        p.goto(report.resolve().as_uri())
        assert p.locator("h1").first.inner_text()=="Viewpoint register"
        assert p.locator("table").count()==5
        p.mouse.move(1,1)
        assert p.locator("dl dd").all_inner_texts()[2:]==["132 cm","0.83 mm gap","137 cm","5.00 mm gap"]
        chapter("Two lifts give 100% visibility. Only the 137 cm mount meets this target.")
        snap(5.0)
        browser.close()
    finally:
        server.terminate()
        server.wait(timeout=10)
    with (d/"frames.txt").open("w") as f:
        for number,seconds in frames:
            print(f"file '{number}.jpg'\nduration {seconds:.3f}",file=f)
        print(f"file '{frames[-1][0]}.jpg'",file=f)
    vf=["fps=25","pad=1440:1060:0:0:color=0x0e3434",
        "drawtext=text='PERSPECTIVES     /     BROWSER SIMULATOR     +     LOCAL SQLITE':font='DejaVu Sans Mono':fontsize=16:fontcolor=0xffcf93:x=52:y=973"]
    for i,(start,text) in enumerate(titles):
        end=titles[i+1][0] if i+1<len(titles) else duration+1
        (d/f"title{i}").write_text(text)
        vf.append(f"drawtext=textfile=title{i}:expansion=none:font='DejaVu Serif':fontsize=29:fontcolor=white:x=52:y=1003:enable='gte(t,{start:.3f})*lt(t,{end:.3f})'")
    vf.append("format=yuv420p")
    encoded=subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-f","concat","-i","frames.txt","-t",f"{duration:.3f}","-vf",",".join(vf),"-an","-c:v","libx264","-threads","3","-crf","17","-movflags","+faststart",str(film)],cwd=d,check=True,stderr=subprocess.PIPE,text=True)
    # Filters can log errors and still let ffmpeg exit successfully.
    if encoded.stderr.strip():
        raise RuntimeError(encoded.stderr)
    print(len(frames),"captured browser frames",round(duration,2),"seconds before frame rounding")
