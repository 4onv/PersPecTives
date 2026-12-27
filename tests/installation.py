"""Real browser, local HTTP and isolated persistent database. Never logs access keys."""
import json,os,tempfile,subprocess,random
from contextlib import contextmanager
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
out=Path(os.environ.get("SHOWCASE",tempfile.mkdtemp()))
out.mkdir(exist_ok=True,parents=True)
@contextmanager
def serve(file):
    server=subprocess.Popen(["node","server.js"],stdout=subprocess.PIPE,text=True,cwd=root,env=dict(os.environ,PORT="0",STUDY_DB=str(file)))
    try:
        url=server.stdout.readline().strip().split()[-1]
        assert url.startswith("http://127.0.0.1:")
        yield url
    finally:
        server.terminate()
        server.wait(timeout=15)

def check_axe(p,view):
    if not os.environ.get('AXE_PATH'):return
    # Via DevTools evaluation since the local server intentionally blocks inline scripts.
    if not p.evaluate("typeof window.axe === 'object'"):
        p.evaluate("()=>{"+Path(os.environ["AXE_PATH"]).read_text()+"\n}")
    bad=p.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>[v.id,v.nodes.map(n=>n.target)])""")
    print(view,'axe',bad)
    assert not bad

def shot(p,name):
    # The keys panel stays collapsed for every saved screenshot.
    assert p.locator("#privateKey").is_hidden() and p.locator("#readerKey").is_hidden()
    assert not p.locator("#entryKey").input_value()
    p.screenshot(path=out/(name+".png"))

def page(b,url,w=1440,h=950):
    p=b.new_page(viewport=dict(width=w,height=h),is_mobile=w<=768,has_touch=w<=768,reduced_motion="reduce")
    p.set_default_timeout(12000)
    p.on("pageerror",lambda e:errors.append(e.message))
    p.on("request",lambda r:requests.append((r.method,r.url)))
    p.goto(url)
    p.wait_for_selector("#perspective:visible")
    assert p.evaluate("innerWidth >= document.body.scrollWidth")
    assert p.inner_text("#score")=="76.7%"
    assert p.inner_text("#exception")=="All 15 samples pass. The path fails."
    return p
def unlock(p,key):
    p.click("#bookOpen")
    p.fill("#entryKey",key)
    p.click("#unlock")
    p.wait_for_selector("#book",state="hidden")
def save(p,n):
    p.click("#saveRevision")
    expect(p.locator("#sheets")).to_have_value(str(n))
def create(p):
    p.click("#saveRevision")
    p.click("#createBook")
    p.wait_for_selector("#privateKey:visible")
    key=p.input_value("#privateKey")
    assert key.startswith("PT1.")
    p.click("#keyTools summary")
    return key
def select(p,n):
    p.select_option("#sheets",str(n))
    expect(p.locator("#sectionTitle")).to_contain_text(f"R{n} /")
def export(p,id):
    with p.expect_download() as d:p.click("#"+id)
    return d.value.path().read_text()

def compare_client(p):
    """Send independently generated fixtures through the real client origin."""
    rnd=random.Random(13095)
    def camera():
        return dict(eye=rnd.randint(80,190),x=rnd.randint(-120,120),distance=rnd.randint(180,350))
    def solid():
        return dict(x=rnd.randint(-130,130),width=rnd.randint(10,150),top=rnd.randint(60,125),
                    near=rnd.randint(10,100),depth=rnd.randint(10,65))
    data=[dict(scene=dict(**camera(),base=rnd.randint(70,180),boxes=[solid() for _ in range(1+i%2)]),
               views=[camera() for _ in range(i%9)],allowanceMm=i%21) for i in range(81)]
    result=p.evaluate("""async fixtures=>{
      const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
      let token="",samples=0;
      for (let i=0;i<fixtures.length;i++){
        const study=fixtures[i], scene=study.scene;
        const req=await fetch(i?"/api/book/revisions":"/api/books",{
          method:"POST",
          headers:{"Content-Type":"application/json",...(i?{Authorization:"Bearer "+token,"If-Match":'"'+i+'"'}:{})},
          body:JSON.stringify(i?study:{study,wing:"East",bay:2})
        });
        if(req.status!==201)throw Error("Could not load calibration "+i);
        const doc=await req.json(),actual=doc.results;
        if(!i)token=doc.key;
        const plan=Mount.plan(scene,study.views,study.allowanceMm);
        if(!same(Mount.describe(plan.current),actual.critical) ||
           !same(Mount.describe(plan.minimum?.limit),actual.nominalGap) ||
           !same(Mount.describe(plan.target?.limit),actual.targetGap) ||
           (plan.minimum?.lift??null)!==actual.lineLift ||
           (plan.target?.lift??null)!==actual.allowanceLift)throw Error("Margin mismatch "+i);
        if(!same(audit(scene),actual.grid)||slidePlan(scene)!==actual.shift)throw Error("Grid mismatch "+i);
        for (const [j,view] of [scene,...study.views].entries()){
          const v={...scene,...view},m=measureScene(v),row=j?actual.samples[j-1]:actual.active;
          if(row.visible!==m.visible||Math.abs(row.hiddenCm2-m.area)>1e-8||
             row.blocked!==m.blocked(-4,v.base+13)||row.lift!==m.lift||
             row.lineLift!==corridorLift(v)||!same(row.canoe,sightBands(v,false))||
             !same(row.route,sightBands(v,true)))throw Error("Sample mismatch "+i+"."+j);
          samples++;
        }
      }
      return samples;
    }""",data)
    assert result==405
    print("81 live server / Chromium mount plans, 405 views passed")

def flow(b,db):
    with serve(db) as url:
        p=page(b,url)
        p.click("#pinView")
        p.locator("#x").fill("0")
        assert p.inner_text("#score")=="100%" and "fails" in p.inner_text("#exception")
        p.click("#pinView")
        p.locator("#x").fill("20")
        p.evaluate("scrollTo(0,0)")
        assert p.locator("#bookState").get_attribute("role")=="status"
        assert p.locator("#pathAlert").bounding_box()["y"]+p.locator("#pathAlert").bounding_box()["height"]<=950
        assert "Preview +20 cm" in p.inner_text("#tryChange") and "Nominal +15 cm" in p.inner_text("#alternate")
        assert "x +20" in p.inner_text("#constraint") and "eye 95" in p.inner_text("#constraint")
        shot(p,"Studio")
        compare_client(p)
        check_axe(p,"main")
        p.click("#bookOpen")
        check_axe(p,"create")
        p.click("#bookClose")
        key=create(p)
        assert p.inner_text("#commitPage")=="R1 saved"
        assert p.get_by_role("table", name="Revision 1 compared with the working layout").count()==1
        assert "Lift 20 cm" in p.inner_text("#toleranceNote")
        check_axe(p,"saved")
        p.click("#keyTools summary")
        p.click("#issue")
        p.wait_for_selector("#readerKey:visible")
        read=p.input_value("#readerKey")
        assert read!=key
        check_axe(p,"share")
        p.click("#bookClose")
        p.click("#tryChange")
        p.locator("#reveal").press("ArrowLeft")
        assert p.input_value("#reveal")=="65"
        p.locator("#reveal").press("Home")
        assert p.input_value("#reveal")=="0"
        p.locator("#reveal").fill("64")
        assert p.evaluate("document.getAnimations().length===0")
        p.evaluate("scrollTo(0,0)")
        check_axe(p,"compare")
        assert p.inner_text("#proposed")=="Lift · 137 cm"
        assert "5.00 mm" in p.inner_text("#gapStatus")
        shot(p,"Compare")
        p.keyboard.press("Escape")
        assert p.input_value("#base")=="117"
        p.locator("#alternate").press("Enter")
        assert p.inner_text("#proposed")=="Lift · 132 cm"
        assert "0.83 mm" in p.inner_text("#gapStatus") and "below" in p.inner_text("#gapStatus")
        p.evaluate("scrollTo(0,0)")
        shot(p,"Nominal")
        p.click("#adopt")
        assert "gap missed" in p.inner_text("#exception") and "Draft" in p.inner_text("#bookState")
        assert "Preview +5 cm" in p.inner_text("#tryChange")
        shot(p,"Below")
        assert p.inner_text("#score")=="100%" and p.input_value("#base")=="132"
        p.click("#bookOpen")
        assert "76.7%" in p.inner_text("#comparisonFacts") and "100%" in p.inner_text("#comparisonFacts")
        shot(p,"Revision")
        p.click("#commitPage")
        expect(p.locator("#sheets")).to_have_value("2")
        assert "0.83 mm" in p.inner_text("#toleranceNote")
        p.click("#fit")
        assert "137" in p.inner_text("#proposed")
        p.click("#adopt")
        assert p.input_value("#base")=="137"
        save(p,3)
        assert "5.00 mm" in p.inner_text("#toleranceNote")
        # While R3 is working, explicitly inspect two older reports. The working
        # and selected targets can differ, and neither may replace the other.
        assert "Saved · R3" in p.inner_text("#bookState")
        final=b.new_page(offline=True)
        final.set_content(export(p,"printPage"))
        assert final.locator("dl dd").all_inner_texts()==["137 cm","5.00 mm gap"]*3
        final.pdf(path=out/"Installation-R3.pdf",prefer_css_page_size=True,print_background=True)
        final.close()
        p.select_option("#millimetres","10")
        assert "Draft" in p.inner_text("#bookState")
        select(p,2)
        assert "R2" in p.inner_text("#exportScope") and "differs from working" in p.inner_text("#exportScope")
        assert p.input_value("#base")=="137" and p.input_value("#gapTarget")=="10"
        assert "0.83 mm" in export(p,"printPage")
        entry=json.loads(export(p,"exportPage"))
        assert entry["n"]==2 and entry["data"]["allowanceMm"]==5 and entry["data"]["scene"]["base"]==132
        assert json.loads(export(p,"nativePage"))["scene"]["base"]==132
        p.select_option("#millimetres","5")
        select(p,1)
        assert p.input_value("#base")=="137" and "R1 report" in p.inner_text("#printPage")
        shot(p,"Export-R1")
        native=export(p,"nativePage")
        assert json.loads(native)==json.loads((root/"native/narrow-divider.json").read_text())
        archive=json.loads(export(p,"exportPage"))
        assert archive["results"]["active"]["visible"]==76.7 and len(archive["data"]["views"])==2
        html=export(p,"printPage")
        assert "<script" not in html and "Required lift 20 cm" in html and "PT1." not in html
        paper=b.new_page(offline=True)
        paper.set_content(html)
        assert paper.get_by_role("main").count()==1
        assert paper.get_by_role("table",name="Saved viewpoints and nominal lifts in centimetres").count()==1
        assert paper.get_by_role("img",name="Vertical section to the canoe. Eye 95 cm high").count()==1
        assert paper.locator("table[aria-label]").count()==5
        check_axe(paper,"saved report")
        assert paper.locator("dl dd").all_inner_texts()==["117 cm","-11.67 mm gap","132 cm","0.83 mm gap","137 cm","5.00 mm gap"]
        assert "All 15 samples pass. The path fails." in paper.inner_text("body")
        paper.set_viewport_size(dict(width=320,height=640))
        assert paper.evaluate("document.body.scrollWidth<=innerWidth")
        paper.set_viewport_size(dict(width=1200,height=940))
        paper.screenshot(path=out/"Saved-report.png",full_page=True)
        paper.pdf(path=out/"Installation-book.pdf",prefer_css_page_size=True,print_background=True)
        paper.close()
        p.click("#loadPage")
        assert p.input_value("#base")=="117"
        # Restoring history appends, leaving original R1 and R3 intact.
        save(p,4)
        assert p.locator("#sheets option").count()==4
        p.click("#bookClose")
        peer=page(b,url,950,800)
        unlock(peer,key)
        peer.locator("#x").fill("16")
        p.locator("#eye").fill("110")
        save(p,5)
        peer.click("#saveRevision")
        peer.wait_for_selector("#reviewLatest:visible")
        assert peer.input_value("#x")=="16"
        peer.click("#reviewLatest")
        peer.wait_for_selector("#keepDraft:visible")
        assert "110 cm" in peer.inner_text("#comparisonFacts")
        peer.click("#keepDraft")
        expect(peer.locator("#sheets")).to_have_value("6")
        select(peer,5)
        assert "110 cm" in peer.inner_text("#signature")
        peer.close()
        v=page(b,url,390,844)
        unlock(v,read)
        assert v.locator("#pinView").is_hidden()
        v.click("#bookOpen")
        assert v.locator("#commitPage").is_hidden()
        assert json.loads(export(v,"nativePage"))["scene"]["x"]==16
        p.on("dialog",lambda d:d.accept())
        p.click("#keyTools summary")
        p.click("#revoke")
        expect(p.locator("#revoke")).to_be_disabled()
        v.click("#refresh")
        expect(v.locator("#bookMessage")).to_contain_text("revoked")
        assert "rejected" in v.inner_text("#bookState")
        v.close()
        # Disconnect and retry with the draft intact.
        p.click("#bookClose")
        p.locator("#base").fill("134")
        p.context.set_offline(True)
        p.click("#saveRevision")
        expect(p.locator("#bookMessage")).to_contain_text("unreachable")
        assert p.input_value("#base")=="134" and "Offline" in p.inner_text("#bookState")
        p.context.set_offline(False)
        p.click("#refresh")
        p.wait_for_selector("#keepDraft:visible")
        p.click("#keepDraft")
        expect(p.locator("#sheets")).to_have_value("7")
        p.close()
        # Pin the nearer line at an unblocked x and move the active view away.
        limited=page(b,url,390,844)
        limited.locator("#x").fill("0")
        limited.tap("#pinView")
        limited.locator("#base").fill("132")
        limited.tap("#calibrate")
        limited.fill("#wallDistance","300")
        limited.locator("#calibration .primary").click()
        assert "P1 line" in limited.inner_text("#constraint")
        assert "0.83 mm" in limited.inner_text("#gapStatus")
        assert "Preview +5 cm" in limited.inner_text("#tryChange")
        limited.tap("#tryChange")
        limited.select_option("#gapTarget","0")
        assert limited.locator("#comparison").is_hidden()
        assert limited.locator("#tryChange").is_disabled()
        limited.close()
        short=page(b,url,1366,768)
        rect=short.locator("#pathAlert").bounding_box()
        assert rect["y"]+rect["height"]<768
        shot(short,"Compact")
        short.close()
        assert all(r.startswith(url) and "PT1." not in r for _,r in requests)
    with serve(db) as url:
        second=page(b,url)
        unlock(second,key)
        assert second.input_value("#base")=="134"
        assert second.inner_text("#bookState")=="Saved · R7"
        second.click("#bookOpen")
        assert second.locator("#sheets option").count()==7
        assert not second.evaluate("localStorage.length||sessionStorage.length||document.cookie")
        second.close()
        print("Browser flow passed. Reader, editor, restart, comparison, tolerance, downloads, stale draft and recovery.")
        for w,h in [(320,640),(390,844),(768,1024)]:
            m=page(b,url,w,h)
            assert m.locator("#score").bounding_box()["y"]<h
            for sel in ("#quickEye","#gapTarget","#bookState","#tryChange","#pathAlert"):
                bounds=m.locator(sel).bounding_box()
                assert bounds and bounds["y"]+bounds["height"]<=h,(w,sel,bounds)
            shot(m,f"Studio-{w}")
            m.select_option("#quickEye","160")
            assert m.input_value("#eye")=="160" and m.inner_text("#score")=="100%"
            assert m.locator(".canvas").bounding_box()["y"]>=0
            m.select_option("#quickEye","95")
            m.select_option("#gapTarget","0")
            assert "Preview +15 cm" in m.inner_text("#tryChange") and m.locator("#alternate").is_hidden()
            assert m.input_value("#millimetres")=="0"
            m.select_option("#gapTarget","5")
            m.tap("#alternate")
            assert "0.83 mm" in m.inner_text("#gapStatus")
            shot(m,f"Nominal-{w}")
            m.tap("#adopt")
            assert "gap missed" in m.inner_text("#exception")
            shot(m,f"Below-{w}")
            m.tap("#undo")
            m.tap("#tryChange")
            assert "5.00 mm" in m.inner_text("#gapStatus")
            shot(m,f"Compare-{w}")
            if w==390:check_axe(m,"mobile split")
            m.tap("#adopt")
            m.tap("#pinView")
            m.tap("#undo")
            # A pin is a viewpoint and survives layout changes.
            m.tap("#bookOpen")
            assert m.evaluate("document.getElementById('book').scrollWidth<=document.getElementById('book').clientWidth")
            m.tap("#createBook")
            m.wait_for_selector("#privateKey:visible")
            m.tap("#keyTools summary")
            m.evaluate("document.getElementById('book').scrollTop=0")
            shot(m,f"Installation-{w}")
            if w==390:check_axe(m,"mobile book")
            m.tap("#bookClose")
            m.tap("#bookOpen")
            m.tap("#fit")
            assert m.inner_text("#proposed")=="Lift · 137 cm"
            m.tap("#adopt")
            assert m.input_value("#base")=="137"
            m.close()
            print("mobile",w,"passed")
    assert not errors,errors

errors=[]
requests=[]
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    flow(browser,Path(tmp)/"book.sqlite")
    browser.close()
