'use strict';
// World up is +Y, local forward is +Z. All six faces are captured from one
// eye position and one heading. No texture, frame loop or listener per stop.
window.createTownCamera = function(canvas, onChange, onLoss) {
  const gl=canvas.getContext('webgl', {alpha:false,antialias:false,depth:false,powerPreference:'low-power'});
  if (!gl || gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE)<1280) return null;
  const program=gl.createProgram();
  function shader(kind, source) {
    const part=gl.createShader(kind);
    gl.shaderSource(part,source);
    gl.compileShader(part);
    if(!gl.getShaderParameter(part,gl.COMPILE_STATUS)) throw new Error('shader');
    gl.attachShader(program,part);
    gl.deleteShader(part);
  }
  shader(gl.VERTEX_SHADER, 'attribute vec2 xy; varying vec2 uv; void main(){uv=xy; gl_Position=vec4(xy,0.,1.);}');
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    uniform samplerCube sky;
    uniform vec4 rotation;
    uniform vec2 scale;
    varying vec2 uv;
    void main() {
      vec2 p=uv*scale;
      vec3 ray=vec3(p.x, p.y*rotation.z+rotation.w, rotation.z-p.y*rotation.w);
      gl_FragColor=textureCube(sky,vec3(ray.x*rotation.x+ray.z*rotation.y,ray.y,ray.z*rotation.x-ray.x*rotation.y));
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error('program');
  gl.useProgram(program);
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const xy=gl.getAttribLocation(program,'xy');
  gl.enableVertexAttribArray(xy);
  gl.vertexAttribPointer(xy,2,gl.FLOAT,false,0,0);
  const rotation=gl.getUniformLocation(program,'rotation'), scale=gl.getUniformLocation(program,'scale');
  gl.uniform1i(gl.getUniformLocation(program,'sky'),0);
  const cube=gl.TEXTURE_CUBE_MAP;
  const limit=(x,a,b)=>Math.min(b,Math.max(a,x));
  const rad=Math.PI/180;
  let tex=null, yaw=0,pitch=0,fov=65,frame=0, home=0, manualFOV=false;
  const pointers=new Map();
  const startFov=()=>limit(70-25*Math.log2(Math.max(.1,canvas.clientWidth/canvas.clientHeight)/1.5),52,96);
  function paint() {
    frame=0;
    if(!tex||gl.isContextLost()) return;
    const {clientWidth:w,clientHeight:h}=canvas;
    if(!w||!h) return;
    const d=Math.min(devicePixelRatio||1,2,Math.sqrt(3640000/(w*h)),4096/w,4096/h);
    const W=Math.max(1,Math.round(w*d)),H=Math.max(1,Math.round(h*d));
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
    const z=Math.tan(fov*rad*.5);
    gl.viewport(0,0,W,H);
    gl.uniform4f(rotation,Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),Math.sin(pitch));
    gl.uniform2f(scale,z*W/H,z);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function refresh(){
    if(!tex)return;
    if(!frame)frame=requestAnimationFrame(paint);
    onChange(fov);
  }
  function move(dx,dy){
    yaw=Math.atan2(Math.sin(yaw+dx),Math.cos(yaw+dx));
    pitch=limit(pitch+dy,-Math.PI*.49,Math.PI*.49);
    refresh();
  }
  function zoom(by){manualFOV=true;fov=limit(fov+by,30,105);refresh()}
  function setView(view={}) {
    yaw=limit(view.turn??0,-180,180)*rad;
    pitch=limit(view.tilt!==undefined?view.tilt*rad:home,-Math.PI*.49,Math.PI*.49);
    manualFOV=view.lens!==undefined;
    fov=manualFOV?limit(view.lens,30,105):startFov();
    refresh();
  }
  function view(){
    if(!tex)return {};
    const props={};
    if(Math.abs(yaw)>.0009) props.turn=+(yaw/rad).toFixed(1);
    if(Math.abs(pitch-home)>.0009) props.tilt=+(pitch/rad).toFixed(1);
    if(manualFOV) props.lens=+fov.toFixed(1);
    return props;
  }
  function clear(){
    pointers.clear();
    if(tex) gl.deleteTexture(tex);
    if(frame)cancelAnimationFrame(frame);
    frame=0;tex=null;
  }
  function show(images, defaultPitch, position) {
    clear();
    if(gl.isContextLost())throw new Error('lost context');
    const width=images[0].naturalWidth;
    if(images.length!==6||!width||images.some(image=>image.naturalWidth!==width||image.naturalHeight!==width))throw new Error('invalid faces');
    gl.activeTexture(gl.TEXTURE0);
    tex=gl.createTexture();gl.bindTexture(cube,tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    for(let i=0;i<6;++i)gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+i,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,images[i]);
    gl.texParameteri(cube,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(cube,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(cube,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(cube,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    if(gl.getError()!==gl.NO_ERROR){clear();throw new Error('cubemap upload')}
    home=defaultPitch;setView(position);
    cancelAnimationFrame(frame);paint();
  }
  const observer=new ResizeObserver(()=>{if(!manualFOV)fov=startFov();refresh()});
  observer.observe(canvas);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();clear();onLoss(false)});
  canvas.addEventListener('webglcontextrestored',()=>{observer.disconnect();onLoss(true)},{once:true});
  canvas.addEventListener('pointerdown',e=>{
    if(!tex||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,[e.clientX,e.clientY]);
  });
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  canvas.addEventListener('pointermove',e=>{
    if(!tex||!pointers.has(e.pointerId))return;
    const from=pointers.get(e.pointerId),to=[e.clientX,e.clientY];
    pointers.set(e.pointerId,to);
    if(pointers.size===2){
      const other=[...pointers.values()].find(p=>p!==to);
      zoom((distance(from,other)-distance(to,other))*.16);return;
    }
    if(pointers.size!==1)return;
    const speed=2*Math.tan(.5*fov*rad)/Math.max(1,canvas.clientHeight);
    move((from[0]-to[0])*speed,(to[1]-from[1])*speed);
  });
  for(const name of ['lostpointercapture','pointerup','pointercancel'])canvas.addEventListener(name,e=>pointers.delete(e.pointerId));
  canvas.addEventListener('wheel',e=>{
    if(!tex||e.ctrlKey||e.metaKey)return;
    e.preventDefault();zoom(limit(e.deltaY*(e.deltaMode===0?.055:2),-12,12));
  },{passive:false});
  function keys(e){
    if(!tex||e.ctrlKey||e.metaKey||e.altKey)return false;
    const n=e.shiftKey?.18:.08;
    switch(e.key){
      case 'ArrowLeft':move(-n,0);break;
      case 'ArrowRight':move(n,0);break;
      case 'ArrowUp':move(0,n);break;
      case 'ArrowDown':move(0,-n);break;
      case 'Home':setView();break;
      case '+':case '=':zoom(-7);break;
      case '-':zoom(7);break;
      default:return false;
    }
    e.preventDefault();return true;
  }
  return {show,clear,zoom,reset:()=>setView(),view,keys};
};
