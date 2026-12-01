// Hand-authored playable preview, not surveyed Seattle geography.
export const landmarks=[{name:"The Quad",x:0,z:-245},{name:"The Ave",x:-170,z:-245},{name:"University Village",x:650,z:-420},{name:"Ai2 — Northlake Commons",x:-850,z:310},{name:"Red Square",x:0,z:-100}];
export function demoWorld(){
 const roads=[],buildings=[];let id=0;
 const road=(points,highway='residential')=>roads.push({id:++id,points,tags:{highway}});
 const b=(x,z,w,d,h,name)=>buildings.push({id:++id,points:[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2],[x-w/2,z-d/2]],tags:{height:String(h),name}});
 for(const x of [-850,-650,-430,-170,110,340,650])road([[x,-500],[x,380]],'secondary');
 for(const z of [-500,-350,-100,100,310])road([[-900,z],[730,z]],'secondary');
 road([[-120,-245],[90,-245]],'footway');road([[0,-340],[0,-110]],'footway');
 for(let x=-800;x<700;x+=52)for(let z=-460;z<350;z+=56){
  if((x>-135&&x<120&&z<-110&&z>-350)||Math.abs(z-310)<30||[-850,-650,-430,-170,110,340,650].some(v=>Math.abs(x-v)<27)||[-500,-350,-100,100,310].some(v=>Math.abs(z-v)<26))continue;
  b(x,z,25+(Math.abs(x)%13),28,8+Math.abs(x+z)%14);
 }
 b(-85,-245,28,105,16,"Gothic Hall");b(75,-245,28,105,16,"Gothic Hall");b(0,-65,75,38,25,"Suzzallo Library");
 b(600,-420,55,55,10,"University Village");b(-800,260,55,45,22,"Ai2");
 return {roads,buildings};
}
