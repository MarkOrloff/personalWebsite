import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

test('the brain asset preserves a closed surface and matching anatomical labels',()=>{
 const raw=readFileSync(new URL('../public/brains/fsaverage5-left.json',import.meta.url));
 const surface=JSON.parse(raw);
 const source=JSON.parse(readFileSync(new URL('../public/brains/provenance.json',import.meta.url)));
 const n=surface.pial.length/3;
 assert.equal(n,10242);
 assert.equal(surface.inflated.length,surface.pial.length);
 assert.equal(surface.faces.length,20480*3);
 assert.equal(surface.labels.length,n);
 assert.equal(surface.sulc.length,n);
 assert.equal(createHash('sha256').update(raw).digest('hex'),source.output_sha256);
 for(const values of [surface.pial,surface.inflated,surface.sulc])assert.ok(values.every(Number.isFinite));
 const edges=new Map();
 for(let i=0;i<surface.faces.length;i+=3){
  const triangle=surface.faces.slice(i,i+3);
  assert.equal(new Set(triangle).size,3);
  triangle.forEach(index=>assert.ok(Number.isInteger(index)&&index>=0&&index<n));
  for(let j=0;j<3;j++){
   const edge=[triangle[j],triangle[(j+1)%3]].sort((a,b)=>a-b).join(',');
   edges.set(edge,(edges.get(edge)||0)+1);
  }
 }
 assert.ok([...edges.values()].every(count=>count===2),'every edge joins exactly two triangles');
 assert.equal(n-edges.size+surface.faces.length/3,2,'surface has spherical topology');
 for(const label of surface.labels)assert.ok(Number.isInteger(label)&&label>=0&&label<surface.names.length);
 assert.equal(surface.names[7],'G_and_S_cingul-Mid-Ant');
 assert.equal(surface.names[31],'G_rectus');
 assert.equal(surface.names[18],'G_insular_short');
});

import {corticalWeights,corticalRegions,regionCenter,rotateBrainPoint} from '../src/lib/brain-geometry.mjs';
const anatomy=JSON.parse(readFileSync(new URL('../public/brains/fsaverage5-left.json',import.meta.url)));
test('selection colors only the chosen cortical region while preserving gray anatomical context',()=>{
 const vm=anatomy.masks.vmpfc;
 assert.ok(vm.some(i=>anatomy.labels[i]===32),'subcallosal medial wall is included');
 assert.ok(vm.some(i=>anatomy.labels[i]===6),'lower anterior cingulate is included');
 for(const [region,indices] of Object.entries(anatomy.masks)){
  const selected=new Set(indices),weights=corticalWeights(anatomy,region);
  assert.ok(weights.every((weight,index)=>weight===(selected.has(index)?1:0)),`${region} cannot color an unselected region`);
 }
 const context=corticalRegions(anatomy);
 assert.ok(Object.values(anatomy.masks).flat().every(i=>context[i]===1),'all named cortical regions remain in the context mesh');
 assert.equal(corticalWeights(anatomy,'hc').reduce((a,b)=>a+b,0),0,'HC is a separate volume-derived mesh, not a cortical patch');
});
test('anterior cingulate reaches its anterior neighbor and anterior insula excludes posterior parcels',()=>{
 const acc=new Set(anatomy.masks.acc),insula=new Set(anatomy.masks.insula);
 assert.equal(anatomy.masks.mpfc,undefined);
 anatomy.labels.forEach((label,index)=>{
  assert.equal(acc.has(index),[6,7].includes(label));
  assert.equal(insula.has(index),[18,48].includes(label));
 });
 for(const region of [...Object.keys(anatomy.masks),'hc']){
  const center=regionCenter(anatomy,region);
  assert.equal(center.length,3);assert.ok(center.every(Number.isFinite));
 }
 assert.ok(regionCenter(anatomy,'hc')[2]<regionCenter(anatomy,'acc')[2],'zoom centers distinguish temporal and frontal anatomy');
});
test('entorhinal has a dedicated cortical label and hippocampus has valid closed geometry',()=>{
 assert.equal(anatomy.masks.ec.length,48);
 for(const indices of Object.values(anatomy.masks)){
  assert.equal(new Set(indices).size,indices.length);
  assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&i<anatomy.pial.length/3));
 }
 const {vertices,faces}=anatomy.hippocampus;
 assert.ok(vertices.every(Number.isFinite));
 assert.ok(vertices.length/3<65536);
 const edges=new Map();
 let volume=0;
 for(let i=0;i<faces.length;i+=3){
  const ids=faces.slice(i,i+3);
  assert.equal(new Set(ids).size,3);
  assert.ok(ids.every(n=>Number.isInteger(n)&&n>=0&&n<vertices.length/3));
  const [a,b,c]=ids.map(n=>vertices.slice(3*n,3*n+3));
  volume+=(a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]))/6;
  for(let j=0;j<3;j++){const edge=[ids[j],ids[(j+1)%3]].sort((a,b)=>a-b).join(',');edges.set(edge,(edges.get(edge)||0)+1);}
 }
 assert.ok([...edges.values()].every(n=>n===2),'each hippocampus edge belongs to two triangles');
 assert.ok(volume>0,'outward winding supports correct surface lighting');
 const provenance=JSON.parse(readFileSync(new URL('../public/brains/provenance.json',import.meta.url)));
 const [low,high]=provenance.hippocampus.ras_bounds;
 assert.ok(high[0]<0,'hippocampus is in the left hemisphere');
 assert.ok(low[1]>-50&&high[1]<0,'matches the temporal-lobe bounds in the source template');
});
test('orientation labels turn with the brain',()=>{
 const front=[0,1,0],top=[0,0,1];
 assert.deepEqual(rotateBrainPoint(front,0,0),[1,0,0]);
 assert.ok(rotateBrainPoint(front,Math.PI,0)[0]<-.99,'front switches sides in the outer view');
 assert.ok(rotateBrainPoint(front,-Math.PI/2,0)[2]>.99,'front is closest in the front view');
 assert.deepEqual(rotateBrainPoint(top,0,0),[0,1,0]);
});
