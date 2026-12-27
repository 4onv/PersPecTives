"""Three saved mounts, a near-tie, a grazing edge and a limiting pin.
All checks cross the HTTP boundary. Expected gaps use fractions in millimetres.
"""
from pathlib import Path
from contextlib import contextmanager
from fractions import Fraction as F
import json, math, os, subprocess, tempfile
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from html.parser import HTMLParser

ROOT = Path(__file__).resolve().parents[1]
BASE = json.loads((ROOT/"native/narrow-divider.json").read_text())["scene"]
BOOK = "/api/book"
REVISIONS = BOOK + "/revisions"

class Text(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.lines = []
        self.feed(html)
        self.value = "".join(self.lines)
    def handle_data(self, data):
        self.lines.append(data)

@contextmanager
def local(db):
    child = subprocess.Popen(["node", "server.js"], stdout=subprocess.PIPE,
                             text=True, cwd=ROOT, env=dict(os.environ,PORT="0",STUDY_DB=str(db)))
    try:
        url = child.stdout.readline().strip().split()[-1]
        assert url.startswith("http://127.0.0.1:")
        def send(route, token=None, data=None, tag=None, method=None, expect=200):
            req = Request(url+route,method=method)
            if data is not None:
                req.data = json.dumps(data).encode()
                req.add_header("Content-Type","application/json")
            if token:
                req.add_header("Authorization","Bearer "+token)
            if tag:
                req.add_header("If-Match",f'"{tag}"')
            try:
                with urlopen(req, timeout=8) as response:
                    assert response.status==expect
                    content=response.read()
                    if route.startswith(REVISIONS):
                        assert b"PT1." not in content
                    return Text(content.decode()).value if route.endswith("/report") else json.loads(content)
            except HTTPError as err:
                assert err.code==expect,(route,err.code,expect)
                return None
        yield send
    finally:
        child.terminate()
        child.wait(timeout=10)

def study(base, **changes):
    return dict(scene=dict(BASE,base=base,**changes),views=[],allowanceMm=5)

def run(db):
    # At z=165 the ray passes 11/12 of the way from bottom to eye.
    # h=131 touches and the effective lever arm is 1/12.
    expected = [(117,76.7,15,20),(132,100,0,5),(137,100,0,0),(131,100,1,6)]
    with local(db) as api:
        first = api(BOOK+"s",data=dict(wing="East",bay=17,study=study(117)),expect=201)
        edit = first["key"]
        viewer = api(BOOK+"/reader",edit,{})["key"]
        for i, (h,*_) in enumerate(expected[1:],1):
            api(REVISIONS,edit,study(h),i,expect=201)
        # 210/211 mm rounds to 1.00, but one more centimetre of lift is required.
        close = study(113,distance=211,boxes=[dict(x=0,width=30,near=14,depth=20,top=110)])
        close["allowanceMm"]=1
        r=api(REVISIONS,edit,close,4,expect=201)["results"]
        assert math.isclose(r["critical"]["gap"]*10,float(F(210,211)))
        assert r["lineLift"]==0 and r["allowanceLift"]==1
        text=api(REVISIONS+"/5/report",viewer)
        assert "<1 mm" in text and "1.00 mm" not in text
        # A 1.82 cm² sliver must not become visually identical to full clearance.
        sliver = study(117,distance=186,boxes=[dict(x=18,width=10,near=20,depth=65,top=107)])
        r=api(REVISIONS,edit,sliver,5,expect=201)["results"]["active"]
        assert 1.82 < r["hiddenCm2"] < 1.83 and r["visible"]==100 and r["lift"]==1
        assert api(REVISIONS+"/6/report",viewer).count(">99.9%")>=2
        # The farther active line clears. P1 is nearer. Its own x=0 is clear,
        # but another x on that same line controls the minimum.
        pinned = study(132,distance=300)
        pinned["views"]=[dict(x=0,eye=95,distance=180)]
        r=api(REVISIONS,edit,pinned,6,expect=201)["results"]
        assert r["active"]["clearance"]["gap"]>0.5 and r["samples"][0]["visible"]==100
        assert r["critical"]["view"]==1 and r["allowanceLift"]==5
        assert r["critical"]["x"]>0 and r["critical"]["depth"]==165
        print("R5 exact 210/211 mm short of 1 mm. R6 partial area. R7 pinned line controls despite clear sample.")
    with local(db) as api:
        assert api(BOOK,viewer)["head"]==7
        for n in (3,1,4,2):
            h,area,nominal,allowance=expected[n-1]
            route=REVISIONS+"/"+str(n)
            item=api(route,viewer)
            record=api(route+"/export",viewer)
            native=api(route+"/native",viewer)
            paper=api(route+"/report",viewer)
            result=record["results"]
            gap=F(10*(h-131),12)
            assert item["head"]==7 and item["revision"]["n"]==record["n"]==n
            assert item["revision"]["data"]==record["data"]==study(h)
            assert native=={"version":1,"scene":study(h)["scene"]}
            assert result==item["results"]
            assert result["active"]["visible"]==area
            assert result["lineLift"]==nominal and result["allowanceLift"]==allowance
            assert math.isclose(result["critical"]["gap"]*10,float(gap),abs_tol=1e-10)
            assert math.isclose(result["nominalGap"]["gap"]*10,float(gap+F(10*nominal,12)))
            assert math.isclose(result["targetGap"]["gap"]*10,5.0)
            assert f"Bay 17 · R{n} ·" in paper and f"bottom {h} cm" in paper
            assert f"Required lift {allowance} cm" in paper and f"signed gap is {float(gap):.2f} mm" in paper
            print(f"R{n} after restart, {h} cm, {area}% area, {gap} mm signed gap, nominal/5 mm lifts {nominal}/{allowance} cm. HTML + JSON + manual transfer match.")
        api(BOOK+"/reader",edit,method="DELETE")
        api(REVISIONS+"/1/report",viewer,expect=401)
    with local(db) as api:
        for suffix in ("","/export","/report","/native"):
            api(REVISIONS+"/1"+suffix,viewer,expect=401)
        assert api(BOOK,edit)["head"]==7
        print("Two restarts. Revoked viewer denied on all R1 routes after restart. Editor retains R7.")

if __name__=="__main__":
    with tempfile.TemporaryDirectory() as tmp:
        run(Path(tmp)/"checks.sqlite")
