const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
(async () => {
  const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const out='review-screenshots';fs.mkdirSync(out,{recursive:true});
  try{
    const page=await browser.newPage({viewport:{width:1024,height:640},deviceScaleFactor:1});
    // Use the pinned npm package for the same CDN module to make CI independent of CDN access.
    await page.route('https://cdn.jsdelivr.net/npm/three@0.160.1/**',async route=>{
      const rel=new URL(route.request().url()).pathname.split('/three@0.160.1/')[1];
      const root=path.resolve('node_modules/three'),file=path.resolve(root,rel);
      if(file.startsWith(root+path.sep)&&fs.existsSync(file))await route.fulfill({path:file,contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}});
      else await route.abort();
    });
    const errors=[],events=[];
    const safe=s=>String(s).replace(/https?:\/\/[^\s]+/g,u=>u.split('?')[0]).slice(0,500);
    const log=(kind,message)=>{const record={kind,message:safe(message)};events.push(record);console.log(kind+': '+record.message);};
    page.on('pageerror',e=>{errors.push(safe(e.message));log('pageerror',e.message)});
    page.on('console',m=>{if(['info','warning','error'].includes(m.type()))log(m.type(),m.text());if(m.type()==='error'&&/THREE\.WebGLProgram|Shader Error|VALIDATE_STATUS|shader compilation/i.test(m.text()))errors.push(safe(m.text()))});
    page.on('requestfailed',req=>log('requestfailed',req.url()+' '+req.failure()?.errorText));
    page.on('response',res=>{if(res.status()>=400)log('http',res.status()+' '+res.url())});
    const screenshot=file=>page.screenshot({path:out+'/'+file,timeout:90000,animations:'disabled'});
    await page.goto('http://127.0.0.1:8000/?review=1',{waitUntil:'domcontentloaded'});
    try{
      await page.waitForFunction(()=>document.querySelector('#loading')?.hidden||document.querySelector('#load-retry')?.hidden===false,null,{timeout:120000,polling:250});
      const state=await page.evaluate(()=>({stage:document.querySelector('#load-stage')?.textContent,percent:document.querySelector('#load-percent')?.textContent,ready:!!window.__uwReview,hidden:document.querySelector('#loading')?.hidden}));
      if(!state.ready||!state.hidden)throw Error('Campus startup failed: '+JSON.stringify(state));
    }catch(error){
      const state=await page.evaluate(()=>({stage:document.querySelector('#load-stage')?.textContent,percent:document.querySelector('#load-percent')?.textContent,ready:!!window.__uwReview,hidden:document.querySelector('#loading')?.hidden})).catch(()=>null);
      fs.writeFileSync(out+'/startup-diagnostics.json',JSON.stringify({state,events},null,2));
      await screenshot('startup-failure.png').catch(()=>{});
      throw error;
    }
    const hud=page.locator('#hx-bar');await hud.waitFor({state:'visible',timeout:15000});
    await page.locator('#hx-menu').click();await page.locator('#gm-menu').waitFor({state:'visible'});
    await screenshot('game-menu.png');
    await page.locator('#gm-x').click();
    await page.locator('#hx-map').click();await page.locator('#ui-map').waitFor({state:'visible'});
    await screenshot('campus-map.png');await page.locator('#ui-mapX').click();
    await page.locator('#hx-settings').click();await page.locator('#game-options').waitFor({state:'visible'});
    await screenshot('settings.png');
    await page.evaluate(()=>document.querySelector('#game-options').close());
    await screenshot('play-hud.png');
    // Actual browser UI: choose a fictional rally, gate a mapped stamp,
    // complete a knowledge-only quiz and retain the active selection.
    // The legacy #codex-open button lives in the normally hidden side panel.
    // Exercise the visible SNU menu entry used by players, not a forced click.
    await page.locator('#hx-menu').click();
    const campusMenu=page.locator('#gm-menu');
    await campusMenu.getByRole('tab',{name:'Campus life',exact:true}).click();
    await campusMenu.getByRole('button',{name:'Husky History Codex',exact:true}).click();
    const codex=page.locator('#campus-codex');
    await codex.waitFor({state:'visible'});
    const clickCodex=name=>codex.getByRole('button',{name,exact:true}).click();
    await clickCodex('Campus quests');
    await clickCodex('Follow Postdoc Poster Trail');
    await clickCodex('Next quest step');
    await clickCodex('2003');
    if(!(await codex.innerText()).includes('Visit Paul G. Allen Center'))throw Error('Mapped stamp must require discovery');
    await clickCodex('Campus quests');
    await clickCodex('Sharing Research');
    await clickCodex('Undergraduate researchers');
    const codexState=await page.evaluate(()=>({active:localStorage.getItem('uw-campus-codex-active-v1'),stamps:JSON.parse(localStorage.getItem('uw-campus-codex-v1')||'{}')}));
    if(codexState.active!=='research'||codexState.stamps.symposium!==true||codexState.stamps['allen-center'])throw Error('Codex save or mapped discovery gating failed');
    await clickCodex('Campus quests');
    await screenshot('campus-codex-rally.png');
    fs.writeFileSync(out+'/campus-codex.json',JSON.stringify(codexState,null,2));
    await clickCodex('Close');
    // The menu previously replaced the game clock with the real Pacific clock.
    // Exercise the menu refresh twice and ensure both HUDs still mirror the sky.
    await page.waitForTimeout(650);
    const sky=await page.evaluate(()=>({...window.__uwReview.sky(),miniClock:document.querySelector('#hx-clk')?.textContent,day:document.querySelector('#day')?.textContent}));
    if(sky.miniClock!=='12:00'||sky.day!=='2026-03-21 · Game PST')throw Error('SNU HUD does not mirror the Seattle game clock: '+JSON.stringify(sky));
    if(!sky.shader||!sky.centered||sky.name!=='SNU Seattle procedural sky'||sky.clock!=='12:00'||Math.abs(Math.hypot(...sky.solar)-1)>1e-6||sky.solar[1]<.5)throw Error('Seattle sky or deterministic review clock missing: '+JSON.stringify(sky));
    if(!Array.isArray(sky.lunar)||Math.abs(Math.hypot(...sky.lunar)-1)>1e-6)throw Error('Lunar shader uniform missing: '+JSON.stringify(sky));
    if(!Array.isArray(sky.cloud)||sky.cloud.length!==4||Math.abs(sky.cloud[0]-0.47355177651450503)>1e-6||sky.cloud[3]!==.45||sky.fog?.[0]!==250||sky.fog?.[1]!==1600)throw Error('SNU daily cloud or UW clear fog missing: '+JSON.stringify(sky));
    fs.writeFileSync(out+'/sky.json',JSON.stringify(sky,null,2));

    // Compile the actual SNU-derived water material with the pinned game Three
    // module. A small offscreen render checks live uniform updates rather than
    // only checking injected shader text. Synthetic colors are test inputs,
    // not a Seattle water measurement or a gameplay screenshot.
    const waterShader=await page.evaluate(async()=>{
      const T=await import('https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js');
      const {bindWaterSky}=await import('/systems/terrain.js');
      const renderer=new T.WebGLRenderer({antialias:false});
      // An odd-sized target puts pixel (4,4) exactly on the camera axis.
      const target=new T.WebGLRenderTarget(9,9);
      const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);
      camera.position.set(0,3,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);
      const geometry=new T.PlaneGeometry(12,12);geometry.rotateX(-Math.PI/2);
      const material=new T.MeshStandardMaterial({color:0x396c80,roughness:.32,metalness:.08,side:T.DoubleSide});
      const top={value:new T.Color(1,0,0)},hor={value:new T.Color(1,0,0)},uSunHaze={value:new T.Color(1,0,0)};
      const uniforms={top,hor,uSunHaze,uScat:{value:0},sunDir:{value:new T.Vector3(0,1,0)},uTwilightNight:{value:0}};
      try{
        if(!bindWaterSky(material,uniforms)||!bindWaterSky(material,uniforms))throw Error('Water material binding failed');
        scene.add(new T.Mesh(geometry,material));
        const sample=(x=4,y=4)=>{
          renderer.setRenderTarget(target);renderer.render(scene,camera);
          const pixel=new Uint8Array(4);renderer.readRenderTargetPixels(target,x,y,1,1,pixel);
          return [...pixel];
        };
        const red=sample();
        for(const u of [top,hor,uSunHaze])u.value.setRGB(0,0,1);
        const blue=sample();
        // Parallel orthographic rays over a flat surface must reflect the
        // same gradient at the center and edge, even with a wide camera.
        top.value.setRGB(1,0,0);
        camera.left=-5;camera.right=5;camera.updateProjectionMatrix();
        const orthoCenter=sample(),orthoEdge=sample(0,4);
        const orthoDelta=Math.max(...orthoCenter.slice(0,3).map((v,i)=>Math.abs(v-orthoEdge[i])));
        top.value.setRGB(0,0,1);
        camera.left=-1;camera.right=1;camera.updateProjectionMatrix();
        // At a genuinely grazing angle (~1.43 degrees), the solar horizon
        // band changes by about four linear RGBA8 codes in this fixture.
        // The old 0.5/3 slope rounded both blue samples to 75, even for
        // correct GLSL. Keep all other uniforms fixed.
        camera.position.set(0,.075,3);camera.up.set(0,1,0);camera.lookAt(0,0,0);
        const dayHorizon=sample();
        uniforms.uTwilightNight.value=1;
        const nightHorizon=sample();
        return {red,blue,orthoCenter,orthoEdge,orthoDelta,dayHorizon,nightHorizon,programs:renderer.info.programs.length};
      }finally{renderer.setRenderTarget(null);target.dispose();geometry.dispose();material.dispose();renderer.dispose();}
    });
    // Preserve the diagnostic artifact even when a GPU assertion fails.
    fs.writeFileSync(out+'/water-shader.json',JSON.stringify(waterShader,null,2));
    if(!(waterShader.red[0]>waterShader.red[2]&&waterShader.blue[2]>waterShader.blue[0]&&waterShader.dayHorizon[2]-waterShader.nightHorizon[2]>=2&&waterShader.orthoCenter[0]>waterShader.orthoCenter[2]&&waterShader.orthoEdge[0]>waterShader.orthoEdge[2]&&waterShader.orthoDelta<=1&&waterShader.programs===1))throw Error('Water reflection shader or live uniform update failed: '+JSON.stringify(waterShader));

    const diagnostics=await page.evaluate(()=>({terrain:window.__uwReview.terrain,landcover:window.__uwReview.landcover,landscapes:window.__uwReview.landscapes,landmarkGlbs:window.__uwReview.landmarkGlbs,furniturePlacements:window.__uwReview.furniturePlacements,buildingLabels:window.__uwReview.buildingLabels,aveWayfindingCount:window.__uwReview.aveWayfindingCount}));
    if(!diagnostics.terrain||diagnostics.terrain.nx<500||diagnostics.terrain.nz<500)throw Error('High-resolution DEM did not load in browser');
    if(!diagnostics.terrain.water?.some(n=>/Lake Union/i.test(n||''))||!diagnostics.terrain.water?.some(n=>/Lake Washington/i.test(n||'')))throw Error('Real lake surfaces missing in browser');
    fs.writeFileSync(out+'/terrain-landcover.json',JSON.stringify(diagnostics,null,2));
    if(!diagnostics.landcover||!diagnostics.landcover.areas||diagnostics.buildingLabels<1)throw Error('OSM landcover or building nameplates did not load');
    if(!Number.isInteger(diagnostics.furniturePlacements)||diagnostics.furniturePlacements<1)throw Error('No licensed campus furniture rendered; inspect CC0 staging and placement');
    const map=JSON.parse(fs.readFileSync('data/world.json','utf8'));
    // Inspect the mounted layer, not a separately reconstructed sign scene.
    const aveSites=await page.evaluate(()=>window.__uwReview.aveWayfindingSites);
    if(!Array.isArray(aveSites)||!aveSites.length||aveSites.length!==diagnostics.aveWayfindingCount)throw Error('OSM Ave wayfinding not mounted');
    const roadsById=new Map(map.roads.map(r=>[String(r.id),r]));
    for(const site of aveSites){
      const ave=roadsById.get(String(site.aveId)),cross=roadsById.get(String(site.crossId));
      const shares=road=>road?.points?.some(p=>p[0]===site.junction?.[0]&&p[1]===site.junction?.[1]);
      if(![site.x,site.y,site.z,site.aveYaw].every(Number.isFinite)||!shares(ave)||!shares(cross)||cross.tags?.name!==site.crossName)throw Error('Wayfinding site lost its mapped junction');
    }
    fs.writeFileSync(out+'/ave-wayfinding.json',JSON.stringify({count:aveSites.length,sites:aveSites},null,2));
    // Capture two actual game views at a mapped pole, facing its Ave blade.
    const site=aveSites[Math.floor(aveSites.length/2)];
    for(const [file,r,elevation] of [['ave-wayfinding-detail.png',5,.35],['ave-wayfinding-street.png',15,.35]]){
      if(!await page.evaluate(view=>window.__uwReview.focusGround(...view),[site.x,site.z,r,-site.aveYaw,elevation]))throw Error('Ave review camera unavailable');
      await screenshot(file);
    }
    if(map.trees?.length){
      if(diagnostics.landcover.treeNodeInventory!==map.trees.length||diagnostics.landcover.treeRowInventory!==(map.treeRows||[]).length||diagnostics.landcover.trees<1)throw Error('Actual OSM vegetation inventory did not render');
    }
    if(!Number.isInteger(diagnostics.landcover.woodlandProxyTrees)||diagnostics.landcover.woodlandProxyTrees<1)throw Error('No visual woodland canopy rendered from mapped wood/forest areas');
    const outdoor=diagnostics.landscapes;
    if(!outdoor?.redSquare||!outdoor.quad.trees||!outdoor.quad.walkSegments||!outdoor.northlake?.pavingTriangles||!outdoor.drumheller?.jets||!outdoor.memorialWay||outdoor.sylvan?.columns!==4)throw Error('Photo-guided outdoor scenery is missing');
    for(const [name,view] of Object.entries({redSquare:[-89,-103,98,-1.07,.61],quad:[68,-244,88,-.63,.63],drumheller:[14.65,131.46,78,.17,.50],northlake:[-1287,28,43,3.03,.26],memorialWay:[-124.25,-656,25,Math.PI,.14],sylvan:[148,260,37,-2.37,.11]})){
      if(!await page.evaluate(view=>window.__uwReview.focusGround(...view),view))throw Error('Outdoor review view unavailable: '+name);
      await screenshot('outdoors-'+name+'.png');
    }
    const models=await page.evaluate(()=>window.__uwReview.models());
    // The exact landmark relations load independently of these legacy way aliases.
    if(models.some(m=>String(m.id)==='238213605'||String(m.id)==='222831554'&&m.name!=='Allen Library'))throw Error('Misidentified legacy landmark rendered');
    if(!models.some(m=>String(m.id)==='53533396'&&/marine studies/i.test(m.name)))throw Error('Marine Studies replacement is missing');
    fs.writeFileSync(out+'/models.json',JSON.stringify(models,null,2));
    if(!models.length)throw Error('No named OSM landmarks matched');
    const researchIds=['222825541','1491155067','1256658649','522343055'];
    for(const id of researchIds)if(!models.some(m=>String(m.id)===id&&m.source==='research-facade'))throw Error('Live research facade missing: '+id);
    const campusAssets=JSON.parse(fs.readFileSync('assets/buildings/campus/landmarks.json','utf8')).models;
    for(const asset of campusAssets){
      if(!models.some(m=>String(m.id)===String(asset.osm_id)&&m.glbFile===asset.file))throw Error('Campus GLB not rendered: '+asset.file);
    }
    const priority=m=>researchIds.includes(String(m.id))?0:/suzzallo|northlake|allen institute|marine studies/i.test(m.name)?1:2;
    models.sort((a,b)=>priority(a)-priority(b));
    for(const m of models.slice(0,8)){
      if(!await page.evaluate(id=>window.__uwReview.focus(id),m.id))throw Error('Missing landmark '+m.id);
      const slug=m.name.replace(/[^a-z0-9]+/gi,'-').slice(0,70);
      const fileId=String(m.id).replace(/[^a-z0-9-]/gi,'-');
      await screenshot(slug+'-'+fileId+'.png');
    }
    // Render the actual donor line segments on the same mapped campus, not a concept image.
    const dry=await page.evaluate(()=>window.__uwReview.rain());
    const dryRoad=await page.evaluate(()=>window.__uwReview.streetWetness());
    if(dryRoad.wet!==0||!dryRoad.materials.some(m=>m.kind==='asphalt')||!dryRoad.materials.some(m=>m.kind==='walk'))throw Error('Dry street materials missing');
    if(dry.visible)throw Error('Rain is visible in clear weather');
    if(!await page.evaluate(()=>window.__uwReview.weather('overcast')))throw Error('Overcast preset missing');
    const overcastRain=await page.evaluate(()=>window.__uwReview.rain());
    if(overcastRain.visible)throw Error('Overcast must not imply falling rain');
    if(!await page.evaluate(()=>window.__uwReview.weather('rain')))throw Error('Rain preset missing');
    const wet=await page.evaluate(()=>({rain:window.__uwReview.rain(),sky:window.__uwReview.sky()}));
    if(!wet.rain.visible||wet.rain.streaks!==1600||Math.abs(wet.rain.opacity-.39)>1e-6||Math.abs(wet.sky.fog[1]-982.5)>1e-6||wet.rain.anchor[0]!==wet.rain.camera[0]||wet.rain.anchor[2]!==wet.rain.camera[2])throw Error('SNU rain renderer or fog not applied: '+JSON.stringify(wet));
    fs.writeFileSync(out+'/rain.json',JSON.stringify({dry,overcastRain,wet},null,2));
    await screenshot('campus-rain.png');
    if(!await page.evaluate(()=>window.__uwReview.advanceWetness(10)))throw Error('Review wetness clock missing');
    const soaked=await page.evaluate(()=>window.__uwReview.streetWetness());
    if(Math.abs(soaked.wet-1)>1e-6||!soaked.materials.filter(m=>m.kind==='asphalt').every(m=>Math.abs(m.roughness-(m.dryRoughness-.6))<1e-6&&m.color.every((c,i)=>Math.abs(c-.62*m.dryColor[i])<1e-6)))throw Error('SNU wet asphalt material response missing');
    // Check the actual mapped concrete street material and every loaded paved batch.
    const pavedKinds=['concrete','brick','pavers','curb','joint'];
    if(!soaked.materials.some(m=>m.kind==='concrete')||!soaked.materials.filter(m=>pavedKinds.includes(m.kind)).every(m=>Math.abs(m.roughness-(m.dryRoughness-.45))<1e-6&&m.color.every((v,i)=>Math.abs(v-.7*m.dryColor[i])<1e-6)))throw Error('SNU paved street material response missing');
    await screenshot('campus-wet-streets.png');
    await page.evaluate(()=>window.__uwReview.weather('clear'));
    if(await page.evaluate(()=>window.__uwReview.rain().visible))throw Error('Rain did not clear');
    const residual=await page.evaluate(()=>window.__uwReview.streetWetness());
    if(Math.abs(residual.wet-1)>1e-6)throw Error('Road dried instantly');
    await page.evaluate(()=>window.__uwReview.advanceWetness(101));
    const recovered=await page.evaluate(()=>window.__uwReview.streetWetness());
    if(recovered.wet!==0||recovered.materials.some(m=>Math.abs(m.roughness-m.dryRoughness)>1e-6||m.color.some((c,i)=>Math.abs(c-m.dryColor[i])>1e-6)))throw Error('Dry street material did not recover');
    fs.writeFileSync(out+'/street-wetness.json',JSON.stringify({dryRoad,soaked,residual,recovered},null,2));
    if(!await page.evaluate(()=>window.__uwReview.weather('snow')))throw Error('Snow preset missing');
    const snow=await page.evaluate(()=>({snow:window.__uwReview.snow(),rain:window.__uwReview.rain(),road:window.__uwReview.streetWetness()}));
    if(!snow.snow.visible||snow.snow.flakes!==1500||Math.abs(snow.snow.opacity-.78)>1e-6||snow.rain.visible||snow.road.wet!==0||snow.snow.anchor[0]!==snow.snow.camera[0]||snow.snow.anchor[2]!==snow.snow.camera[2])throw Error('SNU snow renderer missing: '+JSON.stringify(snow));
    await screenshot('campus-snow.png');
    await page.evaluate(()=>window.__uwReview.weather('clear'));
    if(await page.evaluate(()=>window.__uwReview.snow().visible))throw Error('Snow did not clear');
    fs.writeFileSync(out+'/snow.json',JSON.stringify(snow,null,2));
    const bridges=await page.evaluate(()=>window.__uwReview.bridges());
    if(bridges.length!==3||!['4921383','160546651','4704942'].every(id=>bridges.some(d=>d.id===id&&Number.isFinite(d.start)&&Number.isFinite(d.end))))throw Error('Mapped bridge profiles missing');
    fs.writeFileSync(out+'/bridge-decks.json',JSON.stringify(bridges,null,2));
    if(!await page.evaluate(()=>window.__uwReview.focusBridge('160546651')))throw Error('Wahkiakum Overpass review camera missing');
    await screenshot('wahkiakum-overpass-deck.png');
    const poses=await page.evaluate(()=>window.__uwReview.vehiclePoses());
    if(!poses.length||poses.some(p=>p.order!=='YXZ'||![...p.position,p.pitch,p.yaw,p.roll,p.ground].every(Number.isFinite)))throw Error('Vehicle terrain pose not applied');
    if(!poses.some(p=>Math.abs(p.pitch)+Math.abs(p.roll)>.001))throw Error('No parked vehicle follows Seattle terrain slope');
    fs.writeFileSync(out+'/vehicle-ground-poses.json',JSON.stringify(poses,null,2));
    if(!await page.evaluate(()=>window.__uwReview.focusSlopeVehicle()))throw Error('Vehicle slope review camera missing');
    await screenshot('vehicle-ground-pose.png');
    if(errors.length)throw Error('Browser errors: '+errors.join('; '));
    console.log('Rendered landmark matches:',models.length);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
