// Run: node tests/uw-exploration-slots.mjs (no dependencies).
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../systems/progression.js',import.meta.url),'utf8');
const {createProgress}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function run(createProgress){
const mem=new Map();let denied=false;const store={getItem(k){if(denied)throw Error('denied');return mem.get(k)??null},setItem(k,v){if(denied)throw Error('denied');mem.set(k,v)},removeItem(k){if(denied)throw Error('denied');mem.delete(k)}};
globalThis.localStorage=store;
const P=createProgress([{name:'Quad',x:0,z:0},{name:'HUB',x:100,z:0}]),S=P.slots;
let passed=0;const check=(name,condition)=>{if(!condition)throw Error(name);passed++;};
check('slot shape',S.slots.join(',')==='auto,1,2,3');
check('empty slot',S.read('1').status==='empty');
check('auto live',S.list()[0].status==='live');
P.update(1,{x:0,z:0});check('discovery baseline',P.state.xp===100&&P.state.cash===25);
check('manual save',S.save('1'));
check('isolated namespace',mem.has('uw.exploration.slot.v1.1'));
P.update(1,{x:100,z:0});check('second discovery',P.state.xp===200&&P.state.visited.length===2);
check('snapshot detached',S.read('1').progress.visited.length===1);
check('load',S.load('1')&&P.state.xp===100&&P.state.visited.length===1);
check('live save persisted',JSON.parse(mem.get('uw-rpg-exploration-v1')).visited.length===1);
check('rank and notification restored',P.rank===1&&P.notice==='');
check('reload',createProgress([]).state.xp===100);
check('invalid slot id',!S.save('auto')&&!S.load('auto')&&!S.del('../x'));
mem.set('uw.exploration.slot.v1.2','{bad');check('corrupt data rejected',S.read('2').status==='invalid'&&!S.load('2'));
mem.set('uw.exploration.slot.v1.2',JSON.stringify({format:'gwanak-rpg-save',version:2,savedAt:new Date().toISOString(),progress:P.state}));check('upstream save rejected',S.read('2').status==='invalid');
check('negative or nonfinite rejected',!P.restore({visited:[],xp:-1,cash:0})&&!P.restore({visited:[],xp:Infinity,cash:0}));
check('restore deduplicates',P.restore({visited:['Quad','Quad'],xp:100,cash:25})&&P.state.visited.length===1);
denied=true;check('denied read',S.read('1').status==='unavailable');check('denied writes',!S.save('1')&&!S.del('1')&&!P.restore({visited:[],xp:0,cash:0}));check('failed restore unchanged',P.state.xp===100);denied=false;
check('delete',S.del('1')&&S.read('1').status==='empty'&&P.state.xp===100);
check('other slot unchanged',S.read('2').status==='invalid');
check('no upstream storage writes',[...mem.keys()].every(k=>k.startsWith('uw')));
const jobs=createProgress([{name:'The Quad',x:0,z:0},{name:'Husky Union Building',x:100,z:0},{name:'Odegaard Undergraduate Library',x:200,z:0}]);
check('record snapshot',jobs.restore({visited:[],xp:100,cash:25,dispatch:{'quad-coffee':104.5}})&&jobs.slots.save('3'));
check('pending dispatch',jobs.startJob('quad-coffee')&&!jobs.slots.load('3'));
jobs.cancelJob();
check('reject invalid score',!jobs.restore({visited:[],xp:0,cash:0,dispatch:{'quad-coffee':-1}}));
check('dispatch restored with snapshot',jobs.restore({visited:[],xp:0,cash:0,dispatch:{}})&&jobs.slots.load('3')&&jobs.state.dispatch['quad-coffee']===104.5);
return passed;
}
console.log(run(createProgress)+' exploration slot assertions passed');
