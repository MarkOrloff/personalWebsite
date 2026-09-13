type Surface = {pial:number[];inflated:number[];faces:number[];sulc:number[];labels:number[];names:string[]};
function normals(vertices:number[],faces:number[]) {
 const result=new Float32Array(vertices.length);
 for(let i=0;i<faces.length;i+=3){
  const [a,b,c]=faces.slice(i,i+3).map(v=>v*3);
  const u=[0,1,2].map(k=>vertices[b+k]-vertices[a+k]),v=[0,1,2].map(k=>vertices[c+k]-vertices[a+k]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  for(const start of [a,b,c])for(let k=0;k<3;k++)result[start+k]+=n[k];
 }
 for(let i=0;i<result.length;i+=3){const length=Math.hypot(result[i],result[i+1],result[i+2])||1;for(let k=0;k<3;k++)result[i+k]/=length;}
 return result;
}
const vertexSource=`
 attribute vec3 aPial,aInflated,aPialNormal,aInflatedNormal;
 attribute float aSulc,aSelected;
 uniform float uInflation,uYaw,uPitch,uAspect;
 varying float vShade,vGrey,vSelected;
 vec3 rotate(vec3 p){
  p=vec3(p.y,p.z,p.x);
  p=vec3(cos(uYaw)*p.x+sin(uYaw)*p.z,p.y,-sin(uYaw)*p.x+cos(uYaw)*p.z);
  return vec3(p.x,cos(uPitch)*p.y-sin(uPitch)*p.z,sin(uPitch)*p.y+cos(uPitch)*p.z);
 }
 void main(){
  vec3 p=rotate(mix(aPial,aInflated,uInflation));
  vec3 n=normalize(rotate(mix(aPialNormal,aInflatedNormal,uInflation)));
  gl_Position=vec4(p.x/uAspect,p.y,-p.z*.5,1.);
  vShade=.62+.38*max(dot(n,normalize(vec3(-.35,.6,1.))),0.);
  vGrey=clamp(.82-.10*aSulc,.48,.94);vSelected=aSelected;
 }`;
const fragmentSource=`
 precision mediump float;
 uniform vec3 uColor;
 varying float vShade,vGrey,vSelected;
 void main(){vec3 cortex=vec3(vGrey*.96,vGrey*.985,vGrey);gl_FragColor=vec4(mix(cortex,uColor,clamp(vSelected,0.,1.)) * vShade,1.);}`;
class BrainExplorer extends HTMLElement {
 canvas!:HTMLCanvasElement;gl!:WebGLRenderingContext;program!:WebGLProgram;
 surface?:Surface;selectedBuffer?:WebGLBuffer;uniforms:Record<string,WebGLUniformLocation|null>={};
 abort?:AbortController;observer?:ResizeObserver;frame=0;ready=false;drag?:{x:number;y:number};
 yaw=0;pitch=.06;inflation=.35;targetYaw=0;targetPitch=.06;targetInflation=.35;
 color=[1,.42,.42];reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 async connectedCallback(){
  this.abort=new AbortController();this.canvas=this.querySelector('canvas')!;
  this.setup();
  try {
   const context=this.canvas.getContext('webgl',{alpha:true,antialias:true});if(!context)throw Error('WebGL unavailable');this.gl=context;
   const response=await fetch('/brains/fsaverage5-left.json',{signal:this.abort.signal});if(!response.ok)throw Error('Surface unavailable');
   this.surface=await response.json();if(!this.isConnected)return;
   this.prepare();this.ready=true;this.select(this.querySelector<HTMLButtonElement>('[data-region][aria-pressed="true"]')!);
   this.querySelector<HTMLElement>('[data-brain-loading]')!.hidden=true;
   this.observer=new ResizeObserver(()=>this.schedule());this.observer.observe(this.canvas);this.schedule();
  } catch {
   if(!this.isConnected)return;
   this.ready=false;
   this.querySelector<HTMLElement>('[data-brain-loading]')!.hidden=true;this.querySelector<HTMLElement>('[data-brain-error]')!.hidden=false;
   this.querySelectorAll<HTMLButtonElement|HTMLInputElement>('.surface-controls button,.surface-controls input').forEach(control=>control.disabled=true);
  }
 }
 disconnectedCallback(){this.ready=false;this.abort?.abort();this.observer?.disconnect();cancelAnimationFrame(this.frame);this.frame=0;}
 prepare(){
  const gl=this.gl;
  const compile=(type:number,source:string)=>{const shader=gl.createShader(type)!;gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error('Shader compilation failed');return shader;};
  this.program=gl.createProgram()!;gl.attachShader(this.program,compile(gl.VERTEX_SHADER,vertexSource));gl.attachShader(this.program,compile(gl.FRAGMENT_SHADER,fragmentSource));gl.linkProgram(this.program);
  if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw Error('Shader link failed');gl.useProgram(this.program);
  for(const name of ['uYaw','uPitch','uInflation','uColor','uAspect'])this.uniforms[name]=gl.getUniformLocation(this.program,name);
  const s=this.surface!;
  this.attribute('aPial',new Float32Array(s.pial),3);this.attribute('aInflated',new Float32Array(s.inflated),3);
  this.attribute('aPialNormal',normals(s.pial,s.faces),3);this.attribute('aInflatedNormal',normals(s.inflated,s.faces),3);
  this.attribute('aSulc',new Float32Array(s.sulc),1);this.selectedBuffer=this.attribute('aSelected',new Float32Array(s.labels.length),1);
  const indices=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(s.faces),gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 }
 attribute(name:string,data:Float32Array,size:number){
  const gl=this.gl,buffer=gl.createBuffer()!,location=gl.getAttribLocation(this.program,name);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,size,gl.FLOAT,false,0,0);return buffer;
 }
 select(button:HTMLButtonElement){
  const parcels:number[]=JSON.parse(button.dataset.parcels!);this.color=button.dataset.color!.slice(1).match(/../g)!.map(v=>parseInt(v,16)/255);
  if(this.selectedBuffer&&this.surface){this.gl.bindBuffer(this.gl.ARRAY_BUFFER,this.selectedBuffer);this.gl.bufferData(this.gl.ARRAY_BUFFER,Float32Array.from(this.surface.labels,v=>parcels.includes(v)?1:0),this.gl.DYNAMIC_DRAW);}
  this.querySelectorAll<HTMLButtonElement>('[data-region]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  this.querySelectorAll<HTMLElement>('[data-region-panel]').forEach(panel=>panel.hidden=panel.dataset.regionPanel!==button.dataset.region);
  this.targetYaw=Number(button.dataset.yaw);this.targetPitch=.06;this.targetInflation=Number(button.dataset.inflation);
  this.querySelector<HTMLInputElement>('input[data-inflation]')!.value=String(this.targetInflation);this.schedule();
 }
 setup(){
  const options={signal:this.abort!.signal};
  this.querySelectorAll<HTMLButtonElement>('[data-region]').forEach(b=>b.addEventListener('click',()=>this.select(b),options));
  this.querySelector<HTMLInputElement>('input[data-inflation]')!.addEventListener('input',event=>{this.targetInflation=Number((event.target as HTMLInputElement).value);this.schedule();},options);
  this.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach(b=>b.addEventListener('click',()=>{
   if(b.dataset.camera==='reset')this.select(this.querySelector<HTMLButtonElement>('[data-region][aria-pressed="true"]')!);
   else {this.targetYaw=b.dataset.camera==='medial'?0:Math.PI;this.targetPitch=.06;this.schedule();}
  },options));
  this.canvas.addEventListener('pointerdown',event=>{this.drag={x:event.clientX,y:event.clientY};this.canvas.setPointerCapture(event.pointerId);},options);
  this.canvas.addEventListener('pointermove',event=>{if(!this.drag)return;this.targetYaw+=(event.clientX-this.drag.x)*.008;this.targetPitch=Math.max(-1.2,Math.min(1.2,this.targetPitch+(event.clientY-this.drag.y)*.008));this.drag={x:event.clientX,y:event.clientY};this.schedule();},options);
  this.canvas.addEventListener('pointerup',()=>{this.drag=undefined;},options);this.canvas.addEventListener('pointercancel',()=>{this.drag=undefined;},options);
  this.canvas.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();this.targetYaw+=(event.key==='ArrowRight'?.15:event.key==='ArrowLeft'?-.15:0);this.targetPitch=Math.max(-1.2,Math.min(1.2,this.targetPitch+(event.key==='ArrowDown'?.15:event.key==='ArrowUp'?-.15:0)));this.schedule();},options);
 }
 schedule(){if(this.ready&&!this.frame)this.frame=requestAnimationFrame(()=>this.draw());}
 draw(){
  this.frame=0;const blend=this.reduced?1:.18;
  this.yaw+=(this.targetYaw-this.yaw)*blend;this.pitch+=(this.targetPitch-this.pitch)*blend;this.inflation+=(this.targetInflation-this.inflation)*blend;
  const rect=this.canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,2),width=Math.round(rect.width*ratio),height=Math.round(rect.height*ratio);
  if(!width||!height)return;
  if(this.canvas.width!==width||this.canvas.height!==height){this.canvas.width=width;this.canvas.height=height;}
  const gl=this.gl;gl.viewport(0,0,this.canvas.width,this.canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(this.uniforms.uYaw,this.yaw);gl.uniform1f(this.uniforms.uPitch,this.pitch);gl.uniform1f(this.uniforms.uInflation,this.inflation);gl.uniform1f(this.uniforms.uAspect,rect.width/rect.height);gl.uniform3fv(this.uniforms.uColor,this.color);
  gl.drawElements(gl.TRIANGLES,this.surface!.faces.length,gl.UNSIGNED_SHORT,0);
  if(Math.abs(this.targetYaw-this.yaw)+Math.abs(this.targetPitch-this.pitch)+Math.abs(this.targetInflation-this.inflation)>.002)this.schedule();
 }
}
if(!customElements.get('brain-explorer'))customElements.define('brain-explorer',BrainExplorer);
