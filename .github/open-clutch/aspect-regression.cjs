const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:844,height:280},screen:{width:844,height:390},hasTouch:true,isMobile:true});
  await p.addInitScript(()=>{Object.defineProperty(document,'fullscreenEnabled',{get:()=>false});localStorage.setItem('floodlight-fc-settings-v1',JSON.stringify({quality:'low',tutorialSeen:true,controlsChosen:true,deviceProfileApplied:true,adaptiveQuality:false,dynamicResolution:false}));});
  await p.goto(process.argv[2],{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForFunction(()=>window.__game?.state==='menu',{},{timeout:180000});
  await p.locator('.menu nav [data-action=play]').tap();
  await p.waitForFunction(()=>window.__game?.state==='playing',{},{timeout:120000});
  await p.waitForTimeout(500);
  await p.evaluate(()=>document.documentElement.style.setProperty('--app-viewport-height','390px'));
  await p.waitForTimeout(1000);
  const a=await p.evaluate(()=>{const g=window.__game,c=g.renderer.canvas,r=c.getBoundingClientRect(),m=g.cam.camera.projectionMatrix.elements;return {display:[r.width,r.height],buffer:[c.width,c.height],projectionAspect:m[5]/m[0],distortion:(r.width/r.height)/(m[5]/m[0])};});
  console.log('ASPECT_REGRESSION',JSON.stringify(a));
  assert.ok(Math.abs(a.distortion-1)<0.012,'Projection stretched after layout-only resize');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
