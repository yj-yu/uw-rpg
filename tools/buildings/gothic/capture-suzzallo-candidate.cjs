'use strict';
// Review-only replacement of the exact pinned GLB in the actual UW runtime.
// Uses the same Chromium, Three.js version, and local HTTP server as capture_landmarks.cjs.
// Does not write to assets/buildings/campus, the manifest, or the game entrypoint.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {isCandidateURL,assertRuntimeModel}=require('./suzzallo-review-contract.cjs');
const root=path.resolve(__dirname,'../../..');
const sha=b=>createHash('sha256').update(b).digest('hex');
async function run(){
  const flags=process.argv.slice(2);
  if(flags.length>1||(flags.length===1&&!['--batched','--tracery'].includes(flags[0])))throw Error('Usage: capture-suzzallo-candidate.cjs [--batched|--tracery]');
  const profile=flags[0]==='--tracery'?'tracery':flags.length?'batched':'near';
  const {chromium}=require('playwright');
  const staged=execFileSync(process.execPath,[path.join(__dirname,'stage-suzzallo-release.mjs'),...flags],{cwd:root,encoding:'utf8'});
  const report=JSON.parse(staged.trim().split('\n').at(-1));
  const asset=profile==='tracery'?'suzzallo-tracery-winding-review.glb':profile==='batched'?'suzzallo-flashing-batched-review.glb':'suzzallo-near-neutral-review.glb';
  const candidate=fs.readFileSync(path.join(root,'assets/buildings/gothic',asset));
  if(report.profile!==profile||!/^[0-9a-f]{64}$/.test(report.sha256)||sha(candidate)!==report.sha256||report.applied||report.written)
    throw Error('Candidate differs from read-only geometry stage');
  const out=path.join(root,'review-screenshots','gothic-suzzallo-'+report.sha256.slice(0,12));
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.mkdirSync(out); // Refuse stale screenshots from an earlier run.
  const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[];
  try{
    const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,serviceWorkers:'block'});
    page.on('pageerror',e=>errors.push(e.message.slice(0,300)));
    page.on('console',m=>{if(m.type()==='error'&&/THREE\.WebGLProgram|Shader Error|VALIDATE_STATUS|shader compilation/i.test(m.text()))errors.push(m.text().slice(0,300));});
    await page.route('https://cdn.jsdelivr.net/npm/three@0.160.1/**',async route=>{
      const rel=new URL(route.request().url()).pathname.split('/three@0.160.1/')[1];
      const dir=path.join(root,'node_modules/three'),file=path.resolve(dir,rel);
      if(file.startsWith(dir+path.sep)&&fs.existsSync(file))await route.fulfill({path:file,contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'}});
      else await route.abort();
    });
    let requests=0;
    await page.route(isCandidateURL,async route=>{
      requests++;
      if(route.request().method()!=='GET')return route.abort();
      await route.fulfill({status:200,contentType:'model/gltf-binary',headers:{'Cache-Control':'no-store'},body:candidate});
    });
    const responsePromise=page.waitForResponse(res=>isCandidateURL(new URL(res.url()))&&res.status()===200,{timeout:120000});
    const [response]=await Promise.all([responsePromise,page.goto('http://127.0.0.1:8000/?review=1',{waitUntil:'domcontentloaded'})]);
    if(sha(await response.body())!==report.sha256)throw Error('Browser received different GLB bytes');
    await page.waitForFunction(()=>window.__uwReview&&document.querySelector('#loading')?.hidden,null,{timeout:120000,polling:250});
    const models=await page.evaluate(()=>window.__uwReview.models());
    const library=assertRuntimeModel(models);
    if(requests!==1)throw Error('Expected one request for the authoritative Suzzallo GLB');
    const shot=async(name)=>page.screenshot({path:path.join(out,name+'.png'),timeout:90000,animations:'disabled'});
    if(!await page.evaluate(id=>window.__uwReview.focus(id),library.id))throw Error('Suzzallo focus failed');
    await shot('Suzzallo-overview');
    // Engineering review angles, not measured photographer positions.
    for(const [name,view] of Object.entries({west:[-52.057917,-95.220800,100,-Math.PI/2,.38],south:[-52.057917,-95.220800,100,0,.50],roof:[-52.057917,-95.220800,100,-.75,1.2]})){
      if(!await page.evaluate(v=>window.__uwReview.focusGround(...v),view))throw Error('Review camera failed: '+name);
      await shot('Suzzallo-'+name);
    }
    if(errors.length)throw Error('Browser or shader errors: '+errors.length);
    fs.writeFileSync(path.join(out,'review.json'),JSON.stringify({profile,sha256:report.sha256,bytes:candidate.length,requests,library,allen:models.find(m=>String(m.id)==='222831554'),images:['Suzzallo-overview.png','Suzzallo-west.png','Suzzallo-south.png','Suzzallo-roof.png'],visualApproval:false},null,2));
    console.log('Captured exact candidate; visual approval remains manual: '+out);
  }finally{await browser.close();}
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});
