import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mapBounds,intersectsMap} from '../systems/ui/minimap-bounds.js';
const visible=(points,x=0,z=0,halfX=150,halfZ=150)=>intersectsMap(mapBounds(points),x,z,halfX,halfZ);
test('long road crossing view with both vertices outside',()=>assert.equal(visible([[-1000,0],[1000,0]]),true));
test('large footprint enclosing view with centroid outside',()=>assert.equal(visible([[-20,-20],[1000,-20],[1000,1000],[-20,1000]]),true));
test('road completely outside view',()=>assert.equal(visible([[151,-1000],[200,1000]]),false));
test('touching edge stays visible',()=>assert.equal(visible([[150,-200],[150,200]]),true));
test('rectangular canvas uses independent Z extent',()=>{
 assert.equal(visible([[0,100],[100,100]],0,0,150,75),false);
 assert.equal(visible([[0,100],[100,100]],0,0,150,225),true);
});
test('moving viewport tracks the same cached geometry',()=>{
 const b=mapBounds([[1000,1000],[1200,1200]]);
 assert.equal(intersectsMap(b,0,0,150,150),false);
 assert.equal(intersectsMap(b,1100,1100,150,150),true);
});
test('empty and nonfinite paths are ignored',()=>{
 assert.equal(mapBounds([]),null);
 assert.equal(mapBounds([[NaN,0],[1,1]]),null);
 assert.equal(visible([]),false);
});
test('negative coordinates and unsorted points',()=>assert.deepEqual(mapBounds([[-5,4],[-7,-6],[3,-2]]),{minX:-7,minZ:-6,maxX:3,maxZ:4}));
