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
