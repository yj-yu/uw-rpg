// The sample is a fictional exercise. UW's research explains the 70% threshold.
export function renderFieldwork(body,progress,landmarks,weather){
 const quad=landmarks.find(p=>p.name==='The Quad'),square=landmarks.find(p=>p.name==='Red Square');
 const element=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el};
 const card=element('section','');card.className='gm-sec';body.append(card);
 card.append(element('h3','Campus conditions'),element('p','In-game weather · '+weather()));
 if(!quad||!square||!progress.recordBloomSample)return;
 const note=element('p','');note.setAttribute('aria-live','polite');
 const controls=element('div',''),source=element('a','UW cherry blossom research');
 source.href='https://sefs.uw.edu/2024/03/sefs-researchers-predict-peak-cherry-tree-bloom-time/';
 source.target='_blank';source.rel='noopener noreferrer';
 card.append(element('h3','Quad cherry blossom field note'),note,controls,source);
 function action(label,fn){
  const b=element('button',label);b.type='button';b.onclick=fn;controls.append(b);
 }
 function render(){
  const pos=progress.position,near=p=>pos&&Math.hypot(pos.x-p.x,pos.z-p.z)<=24;
  controls.replaceChildren();
  if(progress.state.bloomNote==='filed'){
   note.textContent='Filed · 14 out of 20 is 70%. The fictional sample reached peak bloom. You earned 50 XP.';
  }else if(progress.state.bloomNote==='sampled'){
   if(!near(square)){
    note.textContent='Sample recorded · 14 of 20 blossoms opened. Find Red Square on your map, then reopen Campus life there.';
    return;
   }
   note.textContent='At Red Square · In your fictional sample, 14 of 20 blossoms opened. Peak bloom begins at 70%. Which call fits?';
   action('Before peak',()=>{note.textContent='Include the 6 closed buds. Divide 14 by all 20 blossoms and try again.'});
   action('Peak bloom',()=>{progress.fileBloomNote();render()});
  }else if(near(quad)){
   note.textContent='In this fictional sample, 14 blossoms have opened on a Yoshino branch and 6 buds remain closed.';
   action('Record branch sample',()=>{progress.recordBloomSample();render()});
  }else note.textContent='Start in The Quad. Open Campus life there to record a cherry blossom sample for 50 XP.';
 }
 render();
}

// Geometry batches can hold multiple buildings. Intersect the original footprint
// edges so an unnamed foreground building can still block a more distant name.
export function facingBuilding(buildings,position,yaw){
 const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
 let best=100,name='';
 for(const b of buildings){
  const p=b.p;
  if(!p?.length)continue;
  const box=b.bounds;
  if(box&&(position.x+best<box.minX||position.x-best>box.maxX||position.z+best<box.minZ||position.z-best>box.maxZ))continue;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[j],x=p[i][0]-a[0],z=p[i][1]-a[1],det=dx*z-dz*x;
   if(Math.abs(det)<1e-9)continue;
   const ax=a[0]-position.x,az=a[1]-position.z;
   const t=(ax*z-az*x)/det,u=(ax*dz-az*dx)/det;
   if(t>0&&t<best&&u>=0&&u<=1){best=t;name=b.n||''}
  }
 }
 return name;
}
export function mountQuadSign({T,scene,height,blocked,landmarks}){
 const q=landmarks.find(p=>p.name==='The Quad'),r=landmarks.find(p=>p.name==='Red Square');
 if(!q||!r||!T||!scene||!height||!blocked)return;
 const x=q.x+4,z=q.z-3,y=height(x,z);
 if(!Number.isFinite(y)||blocked(x,z,.5))return;
 const face=document.createElement('canvas');face.width=768;face.height=320;
 const ink=face.getContext('2d');if(!ink)return;
 ink.fillStyle='#302344';ink.fillRect(0,0,768,320);ink.fillStyle='#cfb685';ink.fillRect(0,0,768,12);
 ink.font='bold 46px system-ui';
 const angle=Math.atan2(r.x-x,z-r.z);
 const compass=['NORTH','NORTHEAST','EAST','SOUTHEAST','SOUTH','SOUTHWEST','WEST','NORTHWEST'];
 ink.fillText(compass[(Math.round(angle*4/Math.PI)+8)%8],32,78);
 ink.fillStyle='#fffaf1';ink.font='bold 78px system-ui';ink.fillText('Red Square',32,180);
 ink.font='60px system-ui';ink.fillText('Suzzallo Library',32,275);
 const texture=new T.CanvasTexture(face);texture.colorSpace=T.SRGBColorSpace;
 const board=new T.Mesh(new T.BoxGeometry(4.2,1.75,.12),new T.MeshStandardMaterial({color:0x302344}));
 const post=new T.Mesh(new T.BoxGeometry(.18,2,.18),new T.MeshStandardMaterial({color:0x655b54}));
 const lettering=new T.Mesh(new T.PlaneGeometry(4.2,1.75),new T.MeshBasicMaterial({map:texture}));
 board.name='Quad visitor guide';board.position.set(x,y+2.65,z);post.position.y=-1.65;lettering.position.z=.065;
 board.add(post,lettering);scene.add(board);
}
export function mountPathHighlight(w,scene,storage){
 const key='uw-rpg-highlight-paths';
 const label=document.createElement('label'),toggle=document.createElement('input');
 toggle.type='checkbox';label.append(toggle,' Highlight pedestrian paths');
 document.querySelector('#uo-disp').append(label);
 try{toggle.checked=storage?.getItem(key)==='true'}catch{}
 // Current road batches are grouped by material. Only tint dedicated sidewalks.
 const walks=(scene?.children||[]).filter(m=>['Street walk','Street path','DEM-draped street walk'].includes(m.name)&&m.material?.emissive).map(m=>[m.material,m.material.emissive.clone()]);
 function apply(){
  w.highlightPaths=toggle.checked;
  for(const [material,original] of walks){
   if(w.highlightPaths)material.emissive.setHex(0x986600);
   else material.emissive.copy(original);
  }
 }
 apply();toggle.onchange=()=>{apply();try{storage?.setItem(key,String(toggle.checked))}catch{}};
}
