import assert from 'node:assert/strict';
import {normalizeStreetFurniture} from '../systems/udistrict-street-furniture.mjs';
const input=[
 {kind:'traffic_signal',x:12,z:34,yaw:.2,source:'sdot',id:'signal-1'},
 {kind:'traffic_signal',x:12,z:34,yaw:.2,source:'sdot',id:'signal-1'},
 {kind:'street_sign',x:-4,z:5,yaw:1.2,source:'osm',id:'node/2'},
 {kind:'bench',x:5000,z:0,yaw:0,source:'osm',id:'node/3'},
 {kind:'unknown',x:0,z:0,yaw:0,source:'osm',id:'node/4'},
 {kind:'bollard',x:NaN,z:0,yaw:0,source:'osm',id:'node/5'},
 {kind:'waste_bin',x:1,z:2,yaw:0,source:'',id:'node/6'}
];
const result=normalizeStreetFurniture(input,[-100,-100,100,100]);
assert.equal(result.length,2);
assert.deepEqual(result.map(x=>x.id),['signal-1','node/2']);
assert.equal(normalizeStreetFurniture(null).length,0);
assert.equal(normalizeStreetFurniture([{kind:'bench',x:0,z:0,source:'osm',id:'1'}]).length,1);
console.log('U District street furniture inventory tests passed.');
