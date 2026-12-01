import {makePath,pedestrianPaths,createMappedPeople} from '../systems/mapped-people.js';
function runTests(makePath,pedestrianPaths,createMappedPeople){
  let count=0;
  function check(condition,name){if(!condition)throw Error(name);count++;}
  const p=makePath([[0,0],[0,0],[0,10],[10,10]]);
  check(p.length===20,"arc length");
  check(p.at(15).x===5&&p.at(15).z===10,"corner interpolation");
  check(p.at(-1).z===0&&p.at(21).x===10,"open route clamps");
  check(makePath([[0,0],[NaN,0]])===null,"bad coordinates");
  const road=(id,points,tags={})=>({id,points,tags:{highway:'footway',...tags}});
  const roads=[road(1,[[0,0],[0,30]]),road(2,[[20,0],[20,30]],{access:'private'}),road(3,[[40,0],[40,30]],{bridge:'yes'}),road(4,[[60,0],[60,30]]),road(5,[[80,0],[80,30]],{highway:'residential'}),road(6,[[100,0],[100,30]],{tunnel:'yes'}),road(7,[[120,0],[120,30]],{foot:'no'}),road(8,[[150,0],[150,60]])];
  const blocked=(x,z)=>x===60&&z>9&&z<11;
  const paths=pedestrianPaths(roads,[0,0],blocked);
  check(paths.some(r=>r.id===1),"public footway");
  check(!paths.some(r=>[2,3,5,6,7].includes(r.id)),"exclude restricted or non-walkable paths");
  check(!paths.some(r=>r.id===4),"reject collision within segment");
  check(paths.filter(r=>r.id===8).length===2,"split long way");
  const scene={children:[],add(o){this.children.push(o);}};
  const make=()=>({position:{set(x,y,z){Object.assign(this,{x,y,z});}},rotation:{},userData:{animate(phase,amount){this.amount=amount;}}});
  const c=createMappedPeople(scene,{roads:[roads[0]]},[0,0],(x,z)=>z*.1,()=>false,make);
  const person=c.people[0],obj=person.obj,z0=obj.position.z;
  check(scene.children.length===1&&obj.userData.roadId===1,"real mapped mesh and road identity");
  check(obj.position.y===z0*.1,"initial DEM seating");
  c.update(.05,{x:20,z:0},false);
  check(obj.position.z<z0&&obj.position.y===obj.position.z*.1,"moving DEM seating");
  check(obj.userData.amount===.7,"gait");
  const before=obj.position.z;c.update(0,{x:20,z:0},false);
  check(obj.position.z===before,"paused");
  c.update(.05,{x:obj.position.x,z:obj.position.z},false);
  check(obj.position.z===before&&obj.userData.amount===0,"yield to player");
  c.update(.05,{x:999,z:999},false);
  check(obj.visible===false&&obj.position.z===before,"distance culling");
  const empty=createMappedPeople(scene,{roads:[]},[0,0],()=>0,()=>false,make);
  check(empty.people.length===0,"empty map safe");
  return count;
}
console.log('Mapped pedestrians: '+runTests(makePath,pedestrianPaths,createMappedPeople)+' checks passed');
