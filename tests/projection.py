"""Browser-level independent check of SVG face coverage against analytic area."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page=browser.new_page(offline=True)
    page.goto((root/"index.html").as_uri())
    result=page.evaluate("""()=>{
      let worst=0,cases=0;
      for(let x of [-110,-75,-50,0,45,75,110])for(let e of [80,95,115,160,190])for(let d of [180,245,350]){
        const trial={...gallery(),eye:e,x,distance:d,boxes:[
          {x:-23,width:35,top:110,near:15,depth:30},
          {x:30,width:25,top:123,near:60,depth:27}
        ]};
        let m=measureScene(trial);galleryView(document.querySelector("#scene"),trial,m,"visitor",false);
        const faces=[...document.querySelectorAll("#drawing polygon")];
        const pt=new DOMPoint();
        let blocked=0;
        for(let i=0;i<160;i++)for(let j=0;j<120;j++){
          pt.x=480+5.95*((i+.5)/2-40);pt.y=309+5.95*((j+.5)/2-30);
          if(faces.some(face=>face.isPointInFill(pt)))blocked++;
        }
        worst=Math.max(worst,Math.abs(m.percent-100*(1-blocked/19200)));cases++;
      }
      return {worst,cases};
    }""")
    print(result)
    assert result['worst']<1.1
    browser.close()
