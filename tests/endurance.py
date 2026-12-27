"""Optional loopback durability run. Uses two processes, an isolated SQLite
file, synthetic dimensions and an independently retained revision ledger."""
import argparse,concurrent.futures,hashlib,json,os,sqlite3,subprocess,tempfile,time
from pathlib import Path
from urllib.request import urlopen, Request
from urllib.error import HTTPError

root=Path(__file__).resolve().parents[1]
def launch(db):
    p=subprocess.Popen(["node","server.js"],stdout=subprocess.PIPE,text=True,cwd=root,
        env=dict(os.environ,PORT="0",STUDY_DB=str(db)))
    host=p.stdout.readline().strip().split()[-1]
    assert host.startswith("http://127.0.0.1:")
    return p,host

def send(host,path,key=None,body=None,match=None):
    req=Request(host+path)
    if key:req.add_header("Authorization","Bearer "+key)
    if body is not None:
        req.add_header("Content-Type","application/json")
        req.data=json.dumps(body).encode()
    if match:req.add_header("If-Match",f'"{match}"')
    try:
        with urlopen(req,timeout=10) as r:return r.status,r.read()
    except HTTPError as e:return e.code,e.read()

def challenge(db,n,interval):
    one,primary=launch(db)
    two,secondary=launch(db)
    start=time.monotonic()
    route="/api/book/revisions"
    base=json.loads((root/"native/narrow-divider.json").read_text())["scene"]
    def snapshot(i):
        return dict(scene={**base,"x":i%241-120,"base":95+i%85},allowanceMm=i%21,
          views=[dict(x=10*j-30,eye=90+j,distance=190+j*5) for j in range(8)])
    def page_hash(host,number,access):
        code,body=send(host,route+f"/{number}/export",access)
        assert code==200 and b"PT1." not in body
        return hashlib.sha256(body).digest()
    try:
        status,created=send(primary,"/api/books",body=dict(wing="East",bay=11,study=snapshot(0)))
        assert status==201
        edit=json.loads(created)["key"]
        viewer=json.loads(send(primary,"/api/book/reader",edit,{})[1])["key"]
        record=[page_hash(secondary,1,viewer)]
        restarts=rotations=conflicts=0
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            for i in range(1,n):
                if i%30==0:
                    one.kill()
                    one.wait(timeout=8)
                    one,primary=launch(db)
                    restarts+=1
                    assert page_hash(primary,i,viewer)==record[-1]
                if i%12==0:
                    new=json.loads(send(secondary,"/api/book/reader",edit,{})[1])["key"]
                    assert send(primary,"/api/book",viewer)[0]==401
                    viewer=new
                    rotations+=1
                a,b=[pool.submit(send,url,route,edit,snapshot(i+j),i) for j,url in enumerate((primary,secondary))]
                results=[a.result(),b.result()]
                assert sorted(code for code,_ in results)==[201,412]
                conflicts+=1
                won=next(pos for pos,v in enumerate(results) if v[0]==201)
                current=json.loads(results[won][1])
                assert current["revision"]["data"]==snapshot(i+won)
                record.append(page_hash(primary,i+1,viewer))
                prior=(i*117+11)%(i+1)
                assert page_hash(secondary,prior+1,viewer)==record[prior]
                if i%30==0 or i==1:
                    print(f"{i+1} revisions, {restarts} process restarts, {rotations} viewer rotations, elapsed {time.monotonic()-start:.1f} s",flush=True)
                if i+1<n:time.sleep(interval)
        for number,expected in enumerate(record,1):
            assert page_hash(secondary,number,viewer)==expected
        with sqlite3.connect(db) as check:
            assert check.execute("PRAGMA integrity_check").fetchone()==("ok",)
        print(f"Rechecked {len(record)} historical exports, {conflicts} conflicts, {restarts} restarts, {rotations} rotations, {time.monotonic()-start:.2f} s, integrity OK.")
    finally:
        for p in (one,two):
            if p.poll() is None:p.terminate()
            p.wait(timeout=10)
if __name__=="__main__":
    options=argparse.ArgumentParser()
    options.add_argument("--revisions",type=int,default=63)
    options.add_argument("--interval",type=float,default=0)
    args=options.parse_args()
    if not (2<=args.revisions<=400 and 0<=args.interval<=120):options.error("Use 2–400 revisions at intervals of 0–120 s.")
    with tempfile.TemporaryDirectory() as tmp:
        challenge(Path(tmp)/"endurance.sqlite",args.revisions,args.interval)
