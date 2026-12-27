"""Generate self-contained glTF 2.0 control placement geometry in metres."""
from pathlib import Path
import base64, json, struct
from math import radians,sin,cos
glyphs={
"P":[30,17,17,30,16,16,16],"H":[17,17,17,31,17,17,17],
"A":[14,17,17,31,17,17,17],"C":[15,16,16,16,16,16,15],
"D":[30,17,17,17,17,17,30],"E":[31,16,16,30,16,16,31],
"I":[31,4,4,4,4,4,31],"L":[16,16,16,16,16,16,31],
"M":[17,27,21,21,17,17,17],"O":[14,17,17,17,17,17,14],
"R":[30,17,17,30,20,18,17],"S":[15,16,16,14,1,1,30],
"T":[31,4,4,4,4,4,4],"V":[17,17,17,17,17,10,4],
"Y":[17,17,10,4,4,4,4]}
guide=json.loads(Path(__file__).with_name("scene.json").read_text())
def position(entry):
 return [v/100 for v in entry["position"]]
def build():
 data=bytearray()
 model,readout=guide["model"],guide["readout"]
 angle=radians(model["yawDegrees"]/2)
 width,height,_=[v/100 for v in guide["target"]["boxSize"]]
 gltf={"asset":{"version":"2.0","generator":"PersPecTives • metric rig"},"scene":0,"scenes":[{"nodes":[0]}],
 "nodes":[{"name":guide["root"]["name"],"children":list(range(1,3+len(guide["plates"])))},
 {"name":model["name"],"translation":position(model),"rotation":[0,sin(angle),0,cos(angle)],"scale":[model["scale"]]*3},
 {"name":readout["name"],"translation":position(readout)}],
 "meshes":[],"materials":[],"accessors":[],"bufferViews":[]}
 for name,color in [('Backing',[.025,.11,.105,1]),('Letters',[1,.89,.68,1])]:
  gltf['materials'].append({"name":name,"doubleSided":True,"pbrMetallicRoughness":{"baseColorFactor":color,"metallicFactor":0,"roughnessFactor":1}})
 def accessor(vals,dim,indices=False):
  while len(data)%4:data.append(0)
  start=len(data)
  for row in vals:data.extend(struct.pack('<'+('H' if indices else 'f')*dim,*row))
  view=len(gltf['bufferViews'])
  gltf['bufferViews'].append({"buffer":0,"byteOffset":start,"byteLength":len(data)-start,"target":34963 if indices else 34962})
  acc={"bufferView":view,"componentType":5123 if indices else 5126,"count":len(vals),"type":"SCALAR" if indices else "VEC3"}
  if not indices:acc.update(min=list(map(min,zip(*vals))),max=list(map(max,zip(*vals))))
  gltf['accessors'].append(acc)
  return len(gltf['accessors'])-1
 def surface(rects,material):
  pts=[];ids=[]
  for x,y,w,h,z in rects:
   offset=len(pts)
   pts.extend([(x,y,z),(x+w,y,z),(x+w,y+h,z),(x,y+h,z)])
   ids.extend([(offset+i,) for i in (0,1,2,0,2,3)])
  return {"attributes":{"POSITION":accessor(pts,3),"NORMAL":accessor([(0,0,1)]*len(pts),3)},"indices":accessor(ids,1,True),"material":material}
 for n,plate in enumerate(guide["plates"]):
  word=plate["name"]
  letters=[];pitch=.0043
  for j,ch in enumerate(word.upper()):
   for y,row in enumerate(glyphs[ch]):
    for x in range(5):
     if row & (16>>x):letters.append(((j*6+x-(len(word)*6-1)/2)*pitch,(2.5-y)*pitch,pitch,pitch,.001))
  gltf['meshes'].append({"name":word,"primitives":[surface([(-width/2,-height/2,width,height,0)],0),surface(letters,1)]})
  gltf['nodes'].append({"name":word,"translation":position(plate),"mesh":n})
 gltf["buffers"]=[{"uri":"data:application/octet-stream;base64,"+base64.b64encode(data).decode(),"byteLength":len(data)}]
 return json.dumps(gltf,separators=(',',':'),ensure_ascii=False).encode()
if __name__=="__main__":
 Path(__file__).with_name("GalleryRig.gltf").write_bytes(build())
