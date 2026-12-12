import assert from 'node:assert/strict';
import {loadMappedWorld} from '../systems/world-loader.js';
const valid={roads:[{}],buildings:[{}]};
const response=(value,ok=true)=>async()=>({ok,json:async()=>value});
assert.equal(await loadMappedWorld(async (url,options)=>{
 assert.equal(url,'./data/world.json');assert(options.signal instanceof AbortSignal);
 return {ok:true,json:async()=>valid};
}),valid);
for(const bad of [null,{},[],{roads:[],buildings:[{}]},{roads:[{}],buildings:[]},{roads:{},buildings:[{}]},{roads:[{}],buildings:null}]){
 let data;
 try{data=await loadMappedWorld(response(bad));assert.fail('Invalid map accepted');}catch(error){assert.match(error.message,/Invalid map/);}
 assert.equal(data,undefined,'Failed load must not publish candidate');
}
await assert.rejects(loadMappedWorld(response(valid,false)),/Map unavailable/);
await assert.rejects(loadMappedWorld(async()=>{throw Error('offline')}),/offline/);
await assert.rejects(loadMappedWorld(async()=>({ok:true,json:async()=>{throw SyntaxError('bad JSON')}})),/bad JSON/);
console.log('World startup: valid identity, seven invalid payloads, HTTP, offline and invalid JSON passed');
