"""Bundle the offline simulator without any server or credentials, then exercise it."""
import base64,os,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('SHOWCASE',tempfile.mkdtemp())).resolve()
out.mkdir(exist_ok=True,parents=True)
s=(root/'index.html').read_text()
for name in ["style.css","studio.css"]:
    s=s.replace(f'<link rel="stylesheet" href="{name}" />',"<style>"+(root/name).read_text()+"</style>")
for name in ["Assets/PersPecTives.js","gallery.js","optics.js","studies.js","studio.js","app.js"]:
    s=s.replace(f'<script src="{name}"></script>',"<script>"+(root/name).read_text()+"</script>")
s=s.replace("Assets/PersPecTives.png","data:image/png;base64,"+base64.b64encode((root/"Assets/PersPecTives.png").read_bytes()).decode())
assert '<script src=' not in s and 'book.js' not in s
f=out/"PersPecTives-Offline.html"
f.write_text(s)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    for w,h,svg in [(1440,950,False),(390,844,False),(320,640,True)]:
        errors=[];remote=[]
        p=b.new_page(offline=True,viewport=dict(width=w,height=h),reduced_motion='reduce')
        p.on("pageerror",lambda e:errors.append(e.message))
        p.on("request",lambda r:remote.append(r.url[:60]) if r.url.startswith(("http:","https:")) else None)
        if svg:p.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
        p.goto(f.as_uri())
        assert p.inner_text("#score")=="53.6%" and not p.locator("#bookbar").count()
        p.select_option("#case","2")
        if not svg:p.wait_for_selector("#perspective:visible")
        assert p.inner_text("#score")=="76.7%" and "path fails" in p.inner_text("#matrixNote")
        p.click("#tryChange")
        assert p.locator("#proposalSvg" if svg else "#proposal").is_visible()
        assert "100%" in p.inner_text("#reviewStats")
        p.click("#adopt")
        assert p.inner_text("#score")=="100%" and p.input_value("#base")=="132"
        p.click("#undo")
        p.click("#tryChange")
        p.locator("#x").fill("0")
        assert p.locator("#comparison").is_hidden()
        p.click("#watch")
        assert p.inner_text("#play")=="Play"
        for _ in range(8):p.click("#next")
        assert "76.7%" in p.inner_text("#tourVisible")
        p.keyboard.press("Escape")
        assert p.input_value("#x")=="0"
        assert not errors and not remote,(errors,remote)
        p.close()
        print(w,"SVG" if svg else "WebGL","standalone compare, apply, undo, invalidate preview, walkthrough, zero external requests")
    b.close()
