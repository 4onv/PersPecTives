// One primary ray per pixel. Coordinates match the metric kernel, in cm.
// Screen coverage is deliberately separate from physical print-area scoring.
"use strict";
const lensVertex = `#version 300 es
void main(){
 vec2 corner=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(2.*corner-1.,0.,1.);
}`;
const lensFragment = `#version 300 es
precision highp float;
uniform vec3 eye;
uniform float base;
uniform vec3 low[2], high[2];
uniform int count;
uniform bool pin, classify;
uniform sampler2D image;
uniform vec2 size;
out vec4 frag;
float grain(vec2 p){
 vec3 t=fract(vec3(p.xyx)*.1031);
 t+=dot(t,t.yzx+33.33);
 return fract((t.x+t.y)*t.z)-.5;
}
float box(vec3 origin,vec3 dir,vec3 lo,vec3 hi,out vec3 face){
 vec3 safe=mix(dir,vec3(1e-7),lessThan(abs(dir),vec3(1e-7)));
 vec3 a=(lo-origin)/safe,b=(hi-origin)/safe;
 vec3 enter=min(a,b),leave=max(a,b);
 float t=max(max(enter.x,enter.y),enter.z);
 if(t<0.||t>min(min(leave.x,leave.y),leave.z))return 1e6;
 face=-sign(safe)*(t==enter.x?vec3(1,0,0):t==enter.y?vec3(0,1,0):vec3(0,0,1));
 return t;
}
float line(float x,float period,float w){
 return 1.-smoothstep(w,w+.16,abs(mod(x+.5*period,period)-.5*period));
}
void main(){
 vec2 uv=(gl_FragCoord.xy-size*.5)/size.y;
 vec3 f=normalize(vec3(0.,base+30.,0.)-eye);
 vec3 r=normalize(cross(f,vec3(0,1,0))),u=cross(r,f);
 float focal=.5/tan(radians(15.));
 vec3 ray=normalize(f*focal+r*uv.x+u*uv.y);
 float t=-eye.z/ray.z;
 vec3 w=eye+t*ray;
 vec2 paper=w.xy-vec2(0.,base+30.);
 vec2 edge=abs(paper)-vec2(40.,30.);
 float margin=max(edge.x,edge.y);
 bool art=margin<=0.;
 vec3 normal=vec3(0,0,1);
 int id=0;
 if(ray.y<0. && -eye.y/ray.y<t){t=-eye.y/ray.y;id=1;normal=vec3(0,1,0);}
 for(int i=0;i<2;i++){
  if(i>=count)break;
  vec3 n;
  float d=box(eye,ray,low[i],high[i],n);
  if(d<t){t=d;normal=n;id=i+2;}
 }
 if(classify){
  frag=vec4(art?1.:0.,id>=2?1.:0.,0.,1.);return;
 }
 vec3 p=eye+ray*t;
 float speck=grain(gl_FragCoord.xy);
 vec3 c;
 if(id==0 && art){
   c=texture(image,vec2(.5+paper.x/80.,.5-paper.y/60.)).rgb;
 }else if(id==0 && margin<2.7){
   c=margin<1.7?vec3(.985,.957,.89):margin<1.95?vec3(.41,.26,.18):vec3(.145,.116,.095);
 }else{
  if(id==0){
   c=vec3(.84,.811,.75);
   c-=.046*line(p.x+88.,88.,.11);
   c-=.026*line(p.y-24.,96.,.09);
   vec2 sh=abs(paper-vec2(2.,-2.6))-vec2(42.7,32.7);
   c*=1.-.3*exp(-length(max(sh,0.))*.49);
   c*=1.-.15*exp(-max(0.,margin-2.7)*1.5);
   c*=1.-.24*exp(-p.y*.18);
   if(p.y<3.)c*=.59;
   if(p.x>50.&&p.x<61.&&paper.y< -19.&&paper.y> -26.){
    c=vec3(.985,.97,.9);
    if(p.x>51.&&p.x<59.&&paper.y< -20.&&paper.y> -25.)c-=.45*line(p.y,1.,.03);
   }
  }else if(id==1){
   c=vec3(.69,.635,.56);
   c-=.1*max(line(p.x,60.,.12),line(p.z,60.,.12));
   c*=1.-.31*exp(-p.z*.16);
  }else{
   int k=id-2;
   vec3 q=p-low[k],h=high[k]-p;
   c=k==0?vec3(.76,.727,.66):vec3(.57,.62,.585);
   float bevel=min(normal.x!=0.?999.:min(q.x,h.x),min(normal.y!=0.?999.:min(q.y,h.y),normal.z!=0.?999.:min(q.z,h.z)));
   c*=.72+.44*max(0.,dot(normal,normalize(vec3(-.56,.79,.21))));
   c+=.08*(1.-smoothstep(.03,.24,bevel));
   c-=.035*line(p.y,37.,.05);
   if(p.y<4.)c*=.48;
   c+=grain(floor(vec2(p.x+p.z,p.y+p.z)*4.))*.035;
  }
  // Raking light from a window high on the left. Directional contact shadows.
  vec3 sun=normalize(vec3(-.73,.92,.56));
  float wash=p.x-.46*p.z-.54*p.y;
  float light=smoothstep(-176.,-169.,wash)*(1.-smoothstep(-25.,-18.,wash));
  light*=1.-.8*smoothstep(-145.,-141.,wash)*(1.-smoothstep(-134.,-130.,wash));
  for(int i=0;i<2;i++){
   if(i>=count||id==i+2)continue;
   vec3 sn;
   float d=box(p+normal*.02,sun,low[i],high[i],sn);
   if(d<1e5){light*=.06;c*=.87;}
   vec3 toBox=max(max(low[i]-p,p-high[i]),0.);
   c*=1.-.24*exp(-length(toBox)*.12);
  }
  c*=.88+.25*light+.07*smoothstep(0.,145.,p.y);
  c+=speck*.028;
 }
 c*=1.-.095*dot(uv,uv);
 if(pin){
  vec3 focus=vec3(-4.,base+13.,0.)-eye;
  float d=length(uv-focal*vec2(dot(focus,r),dot(focus,u))/dot(focus,f))*size.y;
  float radius=size.y*.036;
  if(abs(d-radius)<3.4||d<3.)c=vec3(.065,.16,.14);
  if(abs(d-radius)<1.65||d<1.6)c=vec3(1.,.99,.86);
 }
 frag=vec4(c,1.);
}`;
function createOptics(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, src] of [
    [gl.VERTEX_SHADER, lensVertex],
    [gl.FRAGMENT_SHADER, lensFragment],
  ]) {
    const sh = gl.createShader(kind);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program, sh);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms = Object.fromEntries(
    [
      "size",
      "eye",
      "base",
      "pin",
      "classify",
      "count",
      "low[0]",
      "high[0]",
    ].map((key) => [key, gl.getUniformLocation(program, key)]),
  );
  const image = new Image(),
    texture = gl.createTexture();
  let ready = false,
    latest;
  function draw(state, pin, diagnostic = false) {
    latest = [state, pin];
    if (!ready || gl.isContextLost()) return false;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    gl.uniform3f(uniforms.eye, state.x, state.eye, state.distance);
    gl.uniform1f(uniforms.base, state.base);
    gl.uniform1i(uniforms.count, state.boxes.length);
    gl.uniform1i(uniforms.pin, +pin);
    gl.uniform1i(uniforms.classify, +diagnostic);
    gl.uniform3fv(
      uniforms["low[0]"],
      state.boxes.flatMap((b) => [b.x - b.width / 2, 0, b.near]),
    );
    gl.uniform3fv(
      uniforms["high[0]"],
      state.boxes.flatMap((b) => [b.x + b.width / 2, b.top, b.near + b.depth]),
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
  image.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    ready = gl.getError() === gl.NO_ERROR;
    if (latest && ready && !canvas.hidden) draw(...latest);
    if (ready) canvas.dispatchEvent(new Event("opticsready"));
  };
  image.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">' +
        defs +
        '<use href="#art"/></svg>',
    );
  return draw;
}
