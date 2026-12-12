// Verify the existing SNU character renderer against UW's real progression module.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const src=read('systems/ui/gwanak-menu-adapter.js');
const bridge=read('systems/ui/uw-bridge.js');
const progression=read('systems/progression.js');
(async()=>{
 const {createProgress}=await import('data:text/javascript;base64,'+Buffer.from(progression).toString('base64'));
 let saved=null;
 global.localStorage={getItem:()=>saved,setItem:(_key,value)=>{saved=value}};
 const points=[{name:'The Quad',x:0,z:0},{name:'Odegaard Undergraduate Library',x:100,z:0},{name:'Husky Union Building',x:200,z:0}];
 let p=createProgress(points);
 const w={get progress(){return p},D:{poi:points}};
 const U={getVisited:()=>new Set(p.state.visited),questProgress:v=>points.map(x=>({complete:v.has(x.name),reward:100}))};
 const start=src.indexOf(' char(body){'),end=src.indexOf('\n quests(body)',start);
 assert.ok(start>=0&&end>start,'character tab source');
 const method=src.slice(start+1,end).trim().replace(/,$/,'');
 const char=new Function('UWRPG','w','E','btn','close','openMap','return ({'+method+'}).char')(U,w,String,()=>({}),()=>{},()=>{});
 function expect(level,xp,pct){
  const body={innerHTML:'',append(){}};
  char(body);
  assert.ok(body.innerHTML.includes('Lv '+level+' · '+xp+' XP'),body.innerHTML);
  assert.ok(body.innerHTML.includes('aria-valuenow="'+pct+'"'),body.innerHTML);
  assert.ok(body.innerHTML.includes('width:'+pct+'%'),body.innerHTML);
 }
 assert.ok(bridge.includes('const w={D,avatar:player,progress,'));
 expect(1,0,0);
 p.update(1,points[0]);expect(1,100,50);
 p.update(1,points[1]);expect(2,200,0);
 assert.equal(p.startJob('quad-coffee'),true);
 p.update(1,points[0]);
 for(let x=20;x<=200;x+=20)p.update(1,{x,z:0});
 assert.equal(p.job,null);
 assert.ok(Object.hasOwn(p.state.dispatch,'quad-coffee'));
 expect(2,360,80);
 p=createProgress(points);expect(2,360,80);
 console.log('Character progression: initial, discovery, level boundary, dispatch, reload passed');
})().catch(e=>{console.error(e);process.exitCode=1});
