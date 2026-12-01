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
    const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('Browser error:',e.message)});
    const screenshot=file=>page.screenshot({path:out+'/'+file,timeout:90000,animations:'disabled'});
    await page.goto('http://127.0.0.1:8000/?review=1',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__uwReview&&document.querySelector('#loading')?.hidden,null,{timeout:120000});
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
    const diagnostics=await page.evaluate(()=>({terrain:window.__uwReview.terrain,landcover:window.__uwReview.landcover,landmarkGlbs:window.__uwReview.landmarkGlbs,buildingLabels:window.__uwReview.buildingLabels}));
    if(!diagnostics.terrain||diagnostics.terrain.nx<500||diagnostics.terrain.nz<500)throw Error('High-resolution DEM did not load in browser');
    if(!diagnostics.terrain.water?.some(n=>/Lake Union/i.test(n||''))||!diagnostics.terrain.water?.some(n=>/Lake Washington/i.test(n||'')))throw Error('Real lake surfaces missing in browser');
    fs.writeFileSync(out+'/terrain-landcover.json',JSON.stringify(diagnostics,null,2));
    if(!diagnostics.landcover||!diagnostics.landcover.areas||diagnostics.buildingLabels<1)throw Error('OSM landcover or building nameplates did not load');
    const models=await page.evaluate(()=>window.__uwReview.models());
    if(!models.some(m=>/suzzallo/i.test(m.name)))throw Error('Suzzallo landmark replacement is missing');
    if(!models.some(m=>/northlake commons/i.test(m.name)))throw Error('Ai2 Northlake Commons replacement is missing');
    if(!models.some(m=>String(m.id)==='53533396'&&/marine studies/i.test(m.name)))throw Error('Marine Studies replacement is missing');
    fs.writeFileSync(out+'/models.json',JSON.stringify(models,null,2));
    if(!models.length)throw Error('No named OSM landmarks matched');
    const priority=m=>/suzzallo|northlake|allen institute|gates center|marine studies/i.test(m.name)?0:1;
    models.sort((a,b)=>priority(a)-priority(b));
    for(const m of models.slice(0,8)){
      if(!await page.evaluate(id=>window.__uwReview.focus(id),m.id))throw Error('Missing landmark '+m.id);
      const slug=m.name.replace(/[^a-z0-9]+/gi,'-').slice(0,70);
      await screenshot(slug+'-'+m.id+'.png');
    }
    if(errors.length)throw Error('Browser errors: '+errors.join('; '));
    console.log('Rendered landmark matches:',models.length);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
