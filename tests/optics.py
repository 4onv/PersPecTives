"""Check shader rays against independent pinhole math and the CPU occlusion mask."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    p=browser.new_page(offline=True, reduced_motion="reduce")
    p.goto((Path(__file__).resolve().parents[1]/"index.html").as_uri())
    p.click("#visitor")
    p.wait_for_selector("#perspective:visible",timeout=5000)
    data=p.evaluate("""()=>{
      const canvas=document.getElementById('perspective'),gl=canvas.getContext('webgl2');
      const w=canvas.width=240,h=canvas.height=150;
      const pixels=new Uint8Array(w*h*4);
      let checked=0,errors=0,badEdges=0,scenes=0,ms=[];
      const cases=[];
      for(const [,original] of installations)for(const x of [-112,-48,0,72,120])for(const eye of [95,160])
        cases.push({...original,x,eye});
      // Test on both sides of each rational endpoint, and at the mount limit for clearance.
      for(const x of [8,9,14,15,20,25,26,32,33,160/11,817/32,166/19,626/19])
        cases.push({...installations[2][1], x});
      for(const base of [131,132])cases.push({...installations[2][1],base});
      for(const trial of cases){
        const {x,eye}=trial,m=measureScene(trial);
        const yaw=Math.atan2(-x,trial.distance);
        const pitch=Math.atan2(trial.base+30-eye,Math.hypot(x,trial.distance));
        const t=performance.now();
        optics(trial,false,true);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        ms.push(performance.now()-t);
        scenes++;
        const tangent=Math.tan(Math.PI/12);
        for(let i=0;i<w;i++)for(let j=0;j<h;j++){
          const a=(2*i+1-w)*tangent/h,b=(2*j+1-h)*tangent/h;
          const z=Math.cos(pitch)-b*Math.sin(pitch),y=Math.sin(pitch)+b*Math.cos(pitch);
          const dist=trial.distance/(z*Math.cos(yaw)-a*Math.sin(yaw));
          const X=x+dist*(a*Math.cos(yaw)+z*Math.sin(yaw)),Y=eye+dist*y;
          const offset=4*(j*w+i),inside=Math.abs(X)<=40&&Y>=trial.base&&Y<=trial.base+60;
          if(inside!==(pixels[offset]===255))badEdges++;
          if(inside){checked++;if(m.blocked(X,Y)!==(pixels[offset+1]===255))errors++;}
        }
      }
      return {scenes,checked,errors,badEdges,medianReadbackMs:ms.sort((a,b)=>a-b)[Math.floor(ms.length/2)]};
    }""")
    print(data)
    assert data['checked']>100000 and data['errors']<=5 and data['badEdges']<=5
    # A lost context must not expose the previous layout or mode.
    p.click("#section")
    p.select_option("#case","2")
    p.wait_for_selector("#perspective:visible")
    p.evaluate("document.querySelector('#perspective').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    p.wait_for_selector("#perspective", state="hidden")
    assert p.get_attribute("#scene","aria-label").startswith("visitor • 76.7%")
    p.click("#rail")
    assert p.get_attribute("#scene","aria-label").startswith("visitor • 100%")
    p.click("#undo")
    assert p.get_attribute("#scene","aria-label").startswith("visitor • 76.7%")
    q=browser.new_page(offline=True)
    q.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
    q.goto(p.url)
    q.click("#visitor")
    assert q.locator("#perspective").is_hidden() and "Parallel" in q.inner_text("#legend")
    q.click("#all")
    assert q.inner_text("#score")=="100%"
    browser.close()
