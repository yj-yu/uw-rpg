import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const source=readFileSync(new URL('../systems/terrain.js',import.meta.url),'utf8');
const {triangleHeight,validateGrid}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const g={nx:2,nz:2,x:10,z:-20,dx:4,dz:4,heights:[0,8,12,40]};
validateGrid(g);
for(const [x,z,y] of [[10,-20,0],[14,-20,8],[10,-16,12],[14,-16,40],[11,-19,5],[13,-17,25],[12,-18,10],[100,-20,8],[10,-100,0]])assert.equal(triangleHeight(g,g.heights,x,z),y);
for(const change of [{dx:0},{dz:-4},{x:NaN},{nx:1},{heights:[0,1,2,-9999]}])assert.throws(()=>validateGrid({...g,...change}));
const world=load('data/world.json'),dem=load('data/terrain.json'),grid=dem.grid;
validateGrid(grid);assert.deepEqual(dem.origin,world.origin);assert.deepEqual(dem.bounds,world.bounds);
const [south,west,north,east]=world.bounds,[lon,lat]=world.origin,scale=111320*Math.cos(lat*Math.PI/180);
const near=(a,b)=>assert(Math.abs(a-b)<.3,'Grid extent mismatch: '+a+' vs '+b);
near(grid.x-grid.dx/2,(west-lon)*scale);near(grid.x+(grid.nx-.5)*grid.dx,(east-lon)*scale);
near(grid.z-grid.dz/2,(lat-north)*110574);near(grid.z+(grid.nz-.5)*grid.dz,(lat-south)*110574);
assert.equal(grid.verticalDatum,'NAVD88');
console.log('Terrain triangle orientation, noData rejection and Seattle extent passed:',grid.nx,grid.nz);

// KAIST surface clip regression: a polygon over a non-planar 2x2 Seattle DEM.
// Every emitted triangle remains on one rendered terrain plane.
const lc=readFileSync(new URL('../systems/landcover.js',import.meta.url),'utf8');
const {terrainClip}=await import('data:text/javascript;base64,'+Buffer.from(lc).toString('base64'));
const clip=terrainClip([10,-20,14,-16],{parameters:{widthSegments:1,heightSegments:1}});
let pieces=[];clip([[10,-20],[14,-20],[14,-16],[10,-16]],p=>pieces.push(p));
const area=p=>Math.abs(p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0]},0))/2;
assert.equal(pieces.length,2);assert.equal(pieces.reduce((s,p)=>s+area(p),0),16);
for(const p of pieces){
 const d=p.map(([x,z])=>1-(x-10)/4-(z+20)/4);
 assert(!(d.some(v=>v<-1e-7)&&d.some(v=>v>1e-7)));
 const center=p.reduce((s,q)=>[s[0]+q[0]/p.length,s[1]+q[1]/p.length],[0,0]);
 const expected=p.reduce((s,q)=>s+triangleHeight(g,g.heights,...q)/p.length,0);
 assert(Math.abs(triangleHeight(g,g.heights,...center)-expected)<1e-8);
}
pieces=[];clip([[8,-22],[16,-22],[16,-14],[8,-14]],p=>pieces.push(p));
assert.equal(pieces.reduce((s,p)=>s+area(p),0),16);
console.log('KAIST terrain clipping: diagonal, exact triangle interpolation, and boundary clipping passed');
