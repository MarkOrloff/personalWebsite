import {corticalWeights,rotateBrainPoint,surfaceNormals} from '../lib/brain-geometry.mjs';
type Surface={pial:number[];inflated:number[];faces:number[];sulc:number[];masks:Record<string,number[]>;hippocampus:{vertices:number[];faces:number[]}};
type Region={id:string;parent:string;name:string;legend:string;color:string;yaw:number;pitch:number;inflation:number;deep:boolean};
type Mesh={attributes:Record<string,{buffer:WebGLBuffer;size:number}>;indices:WebGLBuffer;count:number};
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
 uniform float uPass;
 varying float vShade,vGrey,vSelected;
 void main(){
  vec3 cortex=vec3(vGrey*.96,vGrey*.985,vGrey);
  if(uPass>1.5){if(vSelected<.5)discard;gl_FragColor=vec4(uColor*vShade,1.);return;}
  vec3 color=mix(cortex,vec3(.69,.635,.86),min(vSelected/.28,1.)*.32);
  color=mix(color,uColor,smoothstep(.3,.9,vSelected));
  if(uPass>.5 && uPass<1.5){gl_FragColor=vec4(cortex*vShade,.16);return;}
  gl_FragColor=vec4(color*vShade,1.);
 }`;
const rgb=(hex:string)=>hex.slice(1).match(/../g)!.map(v=>parseInt(v,16)/255);
class BrainExplorer extends HTMLElement {
 canvas!:HTMLCanvasElement;gl!:WebGLRenderingContext;program!:WebGLProgram;
 surface?:Surface;cortex?:Mesh;hippocampus?:Mesh;regions:Region[]=[];
 uniforms:Record<string,WebGLUniformLocation|null>={};locations:Record<string,number>={};
 abort?:AbortController;observer?:ResizeObserver;frame=0;ready=false;drag?:{x:number;y:number};
 region='mpfc';yaw=0;pitch=.06;inflation=.2;targetYaw=0;targetPitch=.06;targetInflation=.2;
 deep=false;seeThrough=true;color=rgb('#b0a2db');reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 async connectedCallback(){
  this.abort=new AbortController();this.canvas=this.querySelector('canvas')!;
  this.regions=JSON.parse(this.querySelector('[data-region-config]')!.textContent!);
  this.setup();
  try {
   const context=this.canvas.getContext('webgl',{alpha:true,antialias:true});
   if(!context)throw Error('WebGL unavailable');this.gl=context;
   const response=await fetch('/brains/fsaverage5-left.json',{signal:this.abort.signal});
   if(!response.ok)throw Error('Surface unavailable');
   this.surface=await response.json();if(!this.isConnected)return;
   this.prepare();this.ready=true;this.select(this.region);
   this.querySelector<HTMLElement>('[data-brain-loading]')!.hidden=true;
   this.observer=new ResizeObserver(()=>this.schedule());this.observer.observe(this.canvas);this.schedule();
  } catch {
   if(!this.isConnected)return;
   this.ready=false;
   this.querySelector<HTMLElement>('[data-brain-loading]')!.hidden=true;
   this.querySelector<HTMLElement>('[data-brain-error]')!.hidden=false;
   this.querySelectorAll<HTMLButtonElement>('.surface-controls button').forEach(control=>control.disabled=true);
  }
 }
 disconnectedCallback(){
  this.ready=false;this.abort?.abort();this.observer?.disconnect();cancelAnimationFrame(this.frame);this.frame=0;
  for(const mesh of [this.cortex,this.hippocampus])if(mesh){for(const a of Object.values(mesh.attributes))this.gl.deleteBuffer(a.buffer);this.gl.deleteBuffer(mesh.indices);}
  if(this.program)this.gl.deleteProgram(this.program);
 }
 prepare(){
  const gl=this.gl;
  const compile=(type:number,source:string)=>{const shader=gl.createShader(type)!;gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error('Shader compilation failed');return shader;};
  this.program=gl.createProgram()!;
  const shaders=[compile(gl.VERTEX_SHADER,vertexSource),compile(gl.FRAGMENT_SHADER,fragmentSource)];
  shaders.forEach(shader=>gl.attachShader(this.program,shader));gl.linkProgram(this.program);shaders.forEach(shader=>gl.deleteShader(shader));
  if(!gl.getProgramParameter(this.program,gl.LINK_STATUS))throw Error('Shader link failed');gl.useProgram(this.program);
  for(const name of ['uYaw','uPitch','uInflation','uColor','uAspect','uPass'])this.uniforms[name]=gl.getUniformLocation(this.program,name);
  for(const name of ['aPial','aInflated','aPialNormal','aInflatedNormal','aSulc','aSelected'])this.locations[name]=gl.getAttribLocation(this.program,name);
  const s=this.surface!;
  this.cortex=this.mesh(s.pial,s.inflated,s.faces,s.sulc);
  const h=s.hippocampus;
  this.hippocampus=this.mesh(h.vertices,h.vertices,h.faces,new Array(h.vertices.length/3).fill(0),1);
  gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 }
 mesh(pial:number[],inflated:number[],faces:number[],sulc:number[],selected=0):Mesh {
  const gl=this.gl,attributes:Mesh['attributes']={};
  const values:[string,Float32Array,number][]=[
   ['aPial',new Float32Array(pial),3],['aInflated',new Float32Array(inflated),3],
   ['aPialNormal',surfaceNormals(pial,faces),3],['aInflatedNormal',surfaceNormals(inflated,faces),3],
   ['aSulc',new Float32Array(sulc),1],['aSelected',new Float32Array(pial.length/3).fill(selected),1],
  ];
  for(const [name,data,size] of values){const buffer=gl.createBuffer()!;gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);attributes[name]={buffer,size};}
  const indices=gl.createBuffer()!;gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(faces),gl.STATIC_DRAW);
  return {attributes,indices,count:faces.length};
 }
 renderMesh(mesh:Mesh,color:number[],pass=0){
  const gl=this.gl;
  for(const [name,{buffer,size}] of Object.entries(mesh.attributes)){
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(this.locations[name]);gl.vertexAttribPointer(this.locations[name],size,gl.FLOAT,false,0,0);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);gl.uniform3fv(this.uniforms.uColor,color);gl.uniform1f(this.uniforms.uPass,pass);
  gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
 }
 select(id:string){
  const region=this.regions.find(r=>r.id===id);if(!region)return;
  this.region=id;this.dataset.regionId=id;this.color=rgb(region.color);this.deep=region.deep;this.seeThrough=true;
  if(this.cortex&&this.surface){
   this.gl.bindBuffer(this.gl.ARRAY_BUFFER,this.cortex.attributes.aSelected.buffer);
   this.gl.bufferData(this.gl.ARRAY_BUFFER,corticalWeights(this.surface,this.deep?'ec':id),this.gl.DYNAMIC_DRAW);
  }
  this.querySelectorAll<HTMLButtonElement>('[data-region]').forEach(button=>{
   const active=button.dataset.region===id || (button.hasAttribute('data-parent-tab')&&button.dataset.region===region.parent);
   button.setAttribute('aria-pressed',String(active));
  });
  this.querySelectorAll<HTMLElement>('[data-region-panel]').forEach(panel=>panel.hidden=panel.dataset.regionPanel!==id);
  this.querySelector<HTMLElement>('[data-region-family]')!.hidden=!(id==='mpfc'||region.parent==='mpfc');
  this.querySelector<HTMLElement>('[data-region-legend]')!.textContent=region.legend;
  this.targetYaw=region.yaw;this.targetPitch=region.pitch;this.targetInflation=region.inflation;
  // Keep deep anatomy and cortex in their shared pial coordinate system throughout.
  if(this.deep)this.inflation=0;
  this.updateDeepControls();this.updateOrientation();this.schedule();
 }
 updateDeepControls(){
  this.dataset.seeThrough=String(this.deep&&this.seeThrough);
  const toggle=this.querySelector<HTMLButtonElement>('[data-deep-toggle]')!;
  toggle.hidden=!this.deep;
  this.querySelector<HTMLElement>('[data-deep-show]')!.hidden=this.seeThrough;
  this.querySelector<HTMLElement>('[data-deep-hide]')!.hidden=!this.seeThrough;
  this.querySelector<HTMLElement>('[data-deep-note]')!.hidden=!this.deep||!this.seeThrough;
  this.querySelector<HTMLElement>('[data-deep-solid]')!.hidden=!this.deep||this.seeThrough;
 }
 updateOrientation(){
  const cosine=Math.cos(this.yaw),sine=Math.sin(this.yaw);
  const view=cosine>.55?'medial':cosine<-.55?'lateral':sine<0?'front':'back';
  this.dataset.view=view;
  this.querySelectorAll<HTMLElement>('[data-view-description]').forEach(p=>p.hidden=p.dataset.viewDescription!==view);
  const aspect=this.canvas.clientWidth/this.canvas.clientHeight||1.5;
  const points:Record<string,number[]>={front:[0,1.03,0],back:[0,-1.03,0],top:[0,0,.78]};
  for(const [name,point] of Object.entries(points)){
   const [x,y]=rotateBrainPoint(point,this.yaw,this.pitch);
   const label=this.querySelector<HTMLElement>(`[data-landmark="${name}"]`)!;
   label.style.left=`${Math.max(10,Math.min(90,50+x/aspect*50))}%`;
   label.style.top=`${Math.max(8,Math.min(92,50-y*50))}%`;
   // In a face-on view these endpoints overlap. The orientation sentence takes over.
   label.hidden=name!=='top'&&Math.abs(cosine)<.35;
  }
 }
 setup(){
  const options={signal:this.abort!.signal};
  this.querySelectorAll<HTMLButtonElement>('[data-region]').forEach(button=>button.addEventListener('click',()=>this.select(button.dataset.region!),options));
  this.querySelector<HTMLButtonElement>('[data-deep-toggle]')!.addEventListener('click',()=>{this.seeThrough=!this.seeThrough;this.updateDeepControls();this.schedule();},options);
  this.querySelectorAll<HTMLButtonElement>('[data-camera]').forEach(button=>button.addEventListener('click',()=>{
   if(button.dataset.camera==='reset')this.select(this.region);
   else {this.targetYaw=button.dataset.camera==='medial'?0:Math.PI;this.targetPitch=.06;this.schedule();}
  },options));
  this.canvas.addEventListener('pointerdown',event=>{this.drag={x:event.clientX,y:event.clientY};this.canvas.setPointerCapture(event.pointerId);},options);
  this.canvas.addEventListener('pointermove',event=>{
   if(!this.drag)return;this.targetYaw+=(event.clientX-this.drag.x)*.008;
   this.targetPitch=Math.max(-.8,Math.min(.8,this.targetPitch+(event.clientY-this.drag.y)*.008));
   this.drag={x:event.clientX,y:event.clientY};this.schedule();
  },options);
  this.canvas.addEventListener('pointerup',()=>{this.drag=undefined;},options);
  this.canvas.addEventListener('pointercancel',()=>{this.drag=undefined;},options);
  this.canvas.addEventListener('keydown',event=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;event.preventDefault();
   this.targetYaw+=(event.key==='ArrowRight'?.15:event.key==='ArrowLeft'?-.15:0);
   this.targetPitch=Math.max(-.8,Math.min(.8,this.targetPitch+(event.key==='ArrowDown'?.15:event.key==='ArrowUp'?-.15:0)));this.schedule();
  },options);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  motion.addEventListener('change',()=>{this.reduced=motion.matches;this.schedule();},options);
 }
 schedule(){if(this.ready&&!this.frame)this.frame=requestAnimationFrame(()=>this.draw());}
 draw(){
  this.frame=0;const blend=this.reduced?1:.18;
  this.yaw+=(this.targetYaw-this.yaw)*blend;this.pitch+=(this.targetPitch-this.pitch)*blend;this.inflation+=(this.targetInflation-this.inflation)*blend;
  const rect=this.canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio,2),width=Math.round(rect.width*ratio),height=Math.round(rect.height*ratio);
  if(!width||!height)return;
  if(this.canvas.width!==width||this.canvas.height!==height){this.canvas.width=width;this.canvas.height=height;}
  const gl=this.gl;gl.viewport(0,0,width,height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(this.uniforms.uYaw,this.yaw);gl.uniform1f(this.uniforms.uPitch,this.pitch);gl.uniform1f(this.uniforms.uInflation,this.inflation);gl.uniform1f(this.uniforms.uAspect,rect.width/rect.height);
  const ec=rgb('#77c9b0'),hc=rgb('#e5b96b');
  if(this.deep&&this.seeThrough){
   // Resolve the nearest cortical surface before blending it once. Blending
   // unsorted folded triangles makes a distracting patchwork of opacity.
   gl.colorMask(false,false,false,false);
   this.renderMesh(this.cortex!,ec,1);
   gl.colorMask(true,true,true,true);gl.depthMask(false);gl.depthFunc(gl.EQUAL);gl.enable(gl.BLEND);
   this.renderMesh(this.cortex!,ec,1);
   gl.depthMask(true);gl.depthFunc(gl.LESS);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);
   this.renderMesh(this.hippocampus!,hc);
   this.renderMesh(this.cortex!,ec,2);
  } else {
   if(this.deep)this.renderMesh(this.hippocampus!,hc);
   this.renderMesh(this.cortex!,this.deep?ec:this.color);
  }
  this.updateOrientation();
  if(Math.abs(this.targetYaw-this.yaw)+Math.abs(this.targetPitch-this.pitch)+Math.abs(this.targetInflation-this.inflation)>.002)this.schedule();
 }
}
if(!customElements.get('brain-explorer'))customElements.define('brain-explorer',BrainExplorer);
