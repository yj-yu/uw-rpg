// Run: node --test tests/snu-map-gestures.test.cjs
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../systems/ui/gwanak-menu-adapter.js'),'utf8');
const start=code.indexOf(' const pts=new Map();'),end=code.indexOf(' function select(b,center)',start);
assert.ok(start>=0&&end>start);
const source=code.slice(start,end).replace(/\n }\n(?=\s*function zoomAt)/,'\n');
function harness(){
 const events=new Map(),view={cx:0,cz:0,s:1},rect={left:10,top:20,width:400,height:300};
 let draws=0,taps=0,observer,prevented=false;
 const mc={addEventListener(n,f){events.set(n,f)},setPointerCapture(){},getBoundingClientRect(){return rect}};
 const context={mc,view,named:[{c:[0,0]}],select(){taps++},draw(){draws++},window:{ResizeObserver:true},ResizeObserver:class{constructor(f){observer=f}observe(){}},mapEl:{hidden:false},resetMapPointers:null};
 vm.runInNewContext(source,context);
 return {view,context,emit(n,id,x,y,extra={}){events.get(n)({pointerId:id,clientX:x,clientY:y,button:0,preventDefault(){prevented=true},...extra})},get taps(){return taps},get draws(){return draws},get prevented(){return prevented},resize(){observer()}};
}
test('single tap selects landmark',()=>{const h=harness();h.emit('pointerdown',1,210,170);h.emit('pointerup',1,210,170);assert.equal(h.taps,1)});
test('drag pans without selecting',()=>{const h=harness();h.emit('pointerdown',1,210,170);h.emit('pointermove',1,230,180);h.emit('pointerup',1,230,180);assert.equal(h.view.cx,-20);assert.equal(h.view.cz,-10);assert.equal(h.taps,0)});
test('stationary pinch never selects',()=>{const h=harness();h.emit('pointerdown',1,210,170);h.emit('pointerdown',2,230,170);h.emit('pointerup',2,230,170);h.emit('pointerup',1,210,170);assert.equal(h.taps,0)});
test('pinch scales; remaining finger pans without jump',()=>{const h=harness();h.emit('pointerdown',1,190,170);h.emit('pointerdown',2,230,170);h.emit('pointermove',2,270,170);assert.equal(h.view.s,2);h.emit('pointerup',2,270,170);h.emit('pointermove',1,210,170);assert.equal(h.view.cx,-10);h.emit('pointerup',1,210,170);assert.equal(h.taps,0)});
test('coincident fingers stay finite',()=>{const h=harness();h.emit('pointerdown',1,210,170);h.emit('pointerdown',2,210,170);h.emit('pointermove',2,220,170);h.emit('pointermove',2,230,170);assert.equal(h.view.s,2)});
test('cancel and lost capture clear tap state',()=>{for(const event of ['pointercancel','lostpointercapture']){const h=harness();h.emit('pointerdown',1,210,170);h.emit(event,1,210,170);h.emit('pointerup',1,210,170);assert.equal(h.taps,0)}});
test('closing resets held pointers',()=>{const h=harness();h.emit('pointerdown',1,210,170);h.context.resetMapPointers();h.emit('pointermove',1,250,170);h.emit('pointerup',1,250,170);assert.equal(h.view.cx,0);assert.equal(h.taps,0)});
test('wheel anchors cursor world coordinate',()=>{const h=harness();h.emit('wheel',0,310,220,{deltaY:-1});assert.equal(h.prevented,true);assert.ok(Math.abs(h.view.cx+100/h.view.s-100)<1e-9);assert.ok(Math.abs(h.view.cz+50/h.view.s-50)<1e-9)});
test('zoom limits stay finite',()=>{const h=harness();for(let i=0;i<100;i++)h.emit('wheel',0,210,170,{deltaY:-1});assert.equal(h.view.s,4);for(let i=0;i<100;i++)h.emit('wheel',0,210,170,{deltaY:1});assert.equal(h.view.s,.08)});
test('resize redraws only open map',()=>{const h=harness();h.resize();assert.equal(h.draws,1);h.context.mapEl.hidden=true;h.resize();assert.equal(h.draws,1)});
