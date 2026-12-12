import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {quadLawnTint} from './lawn-tint.mjs';

const read = name => JSON.parse(readFileSync(new URL('../../data/'+name,import.meta.url),'utf8'));
const ids = new Set([835345013,835345014,835345015,835345016,835345017,835345018,835345019,835345020,835345021,835345022,835345023,835345024,835345025,835345026,835345030,835345031,835345032,835345033,835345034,835345035,835345036,835345037,835345040,835345041,835345045,835345049,835345050,835345054]);
test('mapped Quad lawn edge tints remain continuous and DEM-supported',()=>{
  const {areas}=read('world.json'),{grid}=read('terrain.json');
  const lawns=areas.filter(a=>ids.has(a.id)&&a.tags?.landuse==='grass');
  assert.equal(lawns.length,28);
  assert.equal(grid.verticalDatum,'NAVD88');
  let min=Infinity,max=-Infinity,count=0;
  for(const lawn of lawns) for(let i=1;i<lawn.points.length;i++){
    const a=lawn.points[i-1],b=lawn.points[i];
    for(let k=0;k<=20;k++){
      const x=a[0]+(b[0]-a[0])*k/20,z=a[1]+(b[1]-a[1])*k/20;
      const gx=Math.floor((x-grid.x)/grid.dx),gz=Math.floor((z-grid.z)/grid.dz);
      assert(gx>=0&&gz>=0&&gx+1<grid.nx&&gz+1<grid.nz);
      for(const o of [0,1,grid.nx,grid.nx+1]) assert(Number.isFinite(grid.heights[gz*grid.nx+gx+o]));
      const c=quadLawnTint(x,z),d=quadLawnTint(x+.001,z+.001);
      assert(c.every(v=>Number.isFinite(v)&&v>=.70&&v<=1));
      assert.deepEqual(c,quadLawnTint(x,z));
      assert(c.every((v,j)=>Math.abs(v-d[j])<.001));
      count++;min=Math.min(min,c[1]);max=Math.max(max,c[1]);
    }
  }
  assert(count>0&&max-min>.04);
  console.log('Mapped lawn edge samples:',count,'green multiplier range:',min,max);
});
test('live renderer uses the tint on lawns only, without modifying height or UVs',()=>{
  const src=readFileSync(new URL('../../systems/quad-landscape.js',import.meta.url),'utf8');
  assert.match(src,/const heights=stageQuadGroundHeights\(p,height,bias\)/);
  assert.match(src,/p\.setY\(i,heights\[i\]\)/);
  assert.match(src,/if \(paved\) shade\.push\(1,1,1\);\s*else shade\.push\(\.\.\.quadLawnTint\(x,z\)\);/);
});
