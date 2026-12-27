"""Verify live JSON responses with a separate rational clearance oracle and a ray raster."""
from fractions import Fraction as F
from pathlib import Path
import os,json,tempfile,subprocess,random,math,urllib.request
from contextlib import contextmanager

root=Path(__file__).resolve().parents[1]

@contextmanager
def serve():
    with tempfile.TemporaryDirectory() as tmp:
        env=dict(os.environ,PORT='0',STUDY_DB=str(Path(tmp)/'oracle.sqlite'))
        server=subprocess.Popen(['node','server.js'],stdout=subprocess.PIPE,text=True,cwd=root,env=env)
        try:
            yield server.stdout.readline().strip().split()[-1]
        finally:
            server.terminate()
            server.wait(timeout=10)

def api(url,route,row,key=None,version=None):
    req=urllib.request.Request(url+route,data=json.dumps(row).encode(),headers={"Content-Type":"application/json"})
    if key:
        req.add_header("Authorization","Bearer "+key)
        req.add_header("If-Match",f'"{version}"')
    with urllib.request.urlopen(req,timeout=10) as r:
        return json.load(r)

def minimum_mount(scene,views,mm):
    """At fixed height, project the box top backwards onto the print line.
    For each z/D find the signed distance from the box to the lateral ray fan.
    The largest required bottom across feasible depth endpoints determines the mount.
    """
    bottom=scene["base"]
    for eye in [scene,*views]:
        D=eye["distance"]
        for obj in scene["boxes"]:
            cuts={F(obj['near'],D), F(obj['near']+obj['depth'],D)}
            for side in (-1,1):
                for edge in (-40,40):
                    for x in (-120,120):
                        t=(F(obj["x"]-edge)+side*F(obj["width"],2))/(x-edge)
                        if min(cuts)<=t<=max(cuts):cuts.add(t)
            for t in cuts:
                span=max((1-t)*u+t*x for u in (-40,40) for x in (-120,120))
                if span<abs(obj['x'])-F(obj['width'],2):continue
                h=(obj["top"]+F(mm,10)-min(95,eye["eye"])*t)/(1-t)
                bottom=max(bottom,math.ceil(h) if mm else math.floor(h)+1)
    return None if bottom>180 else bottom-scene['base']

def check_limit(scene, views, lift, actual):
    """Enumerate projected corner crossings, then confirm the reported
    witness actually connects an allowed eye to some point on the print."""
    if lift is None:
        assert actual is None
        return
    base=scene['base']+lift
    positions=[scene,*views]
    smallest=None
    for point in positions:
        D=point["distance"]
        for box in scene["boxes"]:
            near, far=F(box["near"],D), F(box["near"]+box["depth"],D)
            candidates={near,far}
            for side in (-1,1):
                for u in (-40,40):
                    for x in (-120,120):
                        t=F(2*box["x"]+side*box["width"]-2*u,2*(x-u))
                        if near<=t<=far:candidates.add(t)
            for t in candidates:
                xs=[(1-t)*u+t*x for u in (-40,40) for x in (-120,120)]
                if min(xs)>box["x"]+F(box["width"],2) or max(xs)<box["x"]-F(box["width"],2):continue
                signed=(1-t)*base+t*min(point['eye'],95)-box["top"]
                if smallest is None or signed<smallest:smallest=signed
    if smallest is None:
        assert actual is None
        return
    assert math.isclose(actual["gap"],float(smallest),abs_tol=1e-10)
    pt=positions[actual["view"]]
    box=scene['boxes'][actual["index"]]
    assert actual['eye']==min(95,pt['eye']) and actual['distance']==pt['distance']
    z=actual['depth']
    x=actual['x']
    assert -120<=x<=120 and box['near']<=z<=box['near']+box['depth']
    t=z/pt['distance']
    assert (1-t)*40+t*x>=box['x']-box['width']/2-1e-9
    assert (1-t)*(-40)+t*x<=box['x']+box['width']/2+1e-9
    assert math.isclose((1-t)*base+t*actual['eye']-box['top'],float(smallest),abs_tol=1e-10)

def ray(s,u,v):
    # Parameter runs along the ray from visitor to artwork.
    for b in s["boxes"]:
        start=1-(b["near"]+b["depth"])/s["distance"]
        end=1-b["near"]/s["distance"]
        for a,limit in [(u-s["x"],b["x"]+b["width"]/2-s["x"]),
                        (s["x"]-u,s["x"]-b["x"]+b["width"]/2),
                        (v-s["eye"],b["top"]-s["eye"])]:
            if a>0:end=min(end,limit/a)
            elif a<0:start=max(start,limit/a)
            elif limit<0:end=-1
        if end>=start-1e-12:return True
    return False

def run(url):
    rng=random.Random(4500)
    def eye():
        return dict(eye=rng.randint(80,190),x=rng.randint(-120,120),distance=rng.randint(180,350))
    def box():
        return dict(x=rng.randint(-130,130),near=rng.randint(10,100),width=rng.randint(10,150),depth=rng.randint(10,65),top=rng.randint(60,125))
    key=None
    rays,intervals,err,partial=0,0,0,0
    for i in range(240):
        scene=dict(**eye(),base=rng.randint(70,180),boxes=[box() for _ in range(1+i%2)])
        views=[eye() for _ in range(i%6)]
        mm=i%21
        payload=dict(scene=scene,views=views,allowanceMm=mm)
        if key is None:
            r=api(url,"/api/books",dict(wing="West",bay=9,study=payload))
            key=r["key"]
        else:
            r=api(url,"/api/book/revisions",payload,key,i)
        a=r['results']
        assert r["head"]==i+1 and r['revision']['data']==payload
        assert a['lineLift']==minimum_mount(scene,views,0)
        assert a['allowanceLift']==minimum_mount(scene,views,mm)
        for lift,field in [(0,"critical"),(a['lineLift'],"nominalGap"),(a['allowanceLift'],"targetGap")]:
            check_limit(scene,views,lift,a[field])
        assert len(a['samples'])==len(views)
        for pt,p in zip([scene,*views],[a['active'],*a['samples']]):
            t={**scene,**pt}
            assert ray(t,-4,t['base']+13)==p['blocked']
            for offset in range(-120,121):
                truth=ray({**t,'x':offset},-4,t['base']+13)
                assert truth==any(lo-1e-9<=offset<=hi+1e-9 for lo,hi in p["canoe"]["blocked"])
                intervals+=1
        if 0<a["active"]["hiddenCm2"]<4800 and partial<35:
            n=320*240
            lost=sum(ray(scene,(col+.5)/4-40,scene['base']+(row+.5)/4) for row in range(240) for col in range(320))
            err=max(err,abs(100*lost/n-a["active"]["hiddenCm2"]/48))
            partial+=1
            rays+=n
    assert err<0.45 and partial>=20
    print(f"240 revisions, 480 exact rational mount checks, 720 limiting gap or infeasibility checks, {intervals:,} interval probes, {rays:,} area rays. Max difference {err:.4f} percentage points.")

if __name__=="__main__":
    with serve() as url:
        run(url)
