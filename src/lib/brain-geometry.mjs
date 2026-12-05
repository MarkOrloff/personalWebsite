/** Matches the WebGL anatomical-coordinate rotation, so labels follow the brain. */
export function rotateBrainPoint([x,y,z],yaw,pitch) {
 const horizontal=Math.cos(yaw)*y+Math.sin(yaw)*x;
 const depth=-Math.sin(yaw)*y+Math.cos(yaw)*x;
 return [horizontal,Math.cos(pitch)*z-Math.sin(pitch)*depth,Math.sin(pitch)*z+Math.cos(pitch)*depth];
}
export function corticalWeights(surface,region) {
 const weights=new Float32Array(surface.pial.length/3);
 for(const index of surface.masks[region]||[])weights[index]=1;
 return weights;
}
/** Context patches remain gray when transparency exposes the selected region. */
export function corticalRegions(surface) {
 const regions=new Float32Array(surface.pial.length/3);
 for(const indices of Object.values(surface.masks))for(const index of indices)regions[index]=1;
 return regions;
}
export function regionCenter(surface,region) {
 const vertices=region==='hc'?surface.hippocampus.vertices:surface.pial;
 const indices=region==='hc'?Array.from({length:vertices.length/3},(_,i)=>i):surface.masks[region]||[];
 if(!indices.length)return [0,0,0];
 return [0,1,2].map(axis=>{
  let low=Infinity,high=-Infinity;
  for(const index of indices){const value=vertices[index*3+axis];low=Math.min(low,value);high=Math.max(high,value);}
  return (low+high)/2;
 });
}
export function surfaceNormals(vertices,faces) {
 const result=new Float32Array(vertices.length);
 for(let i=0;i<faces.length;i+=3){
  const a=faces[i]*3,b=faces[i+1]*3,c=faces[i+2]*3;
  const u=[0,1,2].map(k=>vertices[b+k]-vertices[a+k]),v=[0,1,2].map(k=>vertices[c+k]-vertices[a+k]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  for(const start of [a,b,c])for(let k=0;k<3;k++)result[start+k]+=n[k];
 }
 for(let i=0;i<result.length;i+=3){const length=Math.hypot(result[i],result[i+1],result[i+2])||1;for(let k=0;k<3;k++)result[i+k]/=length;}
 return result;
}
