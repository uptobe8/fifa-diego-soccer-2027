const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
 try{
  const p=await b.newPage({viewport:{width:844,height:280},screen:{width:844,height:390},hasTouch:true,isMobile:true});
  await p.addInitScript(()=>localStorage.setItem('floodlight-fc-settings-v1',JSON.stringify({quality:'low',tutorialSeen:true,controlsChosen:true,deviceProfileApplied:true,adaptiveQuality:false,dynamicResolution:false})));
  await p.goto(process.argv[2],{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForFunction(()=>window.__game?.state==='menu',{},{timeout:180000});
  await p.waitForTimeout(800);
  const old=await p.evaluate(()=>{const g=window.__game,r=g.renderer,f=r.render.bind(r);window.__frames=0;r.render=(...a)=>{window.__frames++;return f(...a)};return g.stepCount});
  await p.waitForTimeout(800);
  const current=await p.evaluate(()=>({renders:window.__frames,steps:window.__game.stepCount}));
  console.log('OLD_MENU_BASELINE',JSON.stringify({renders:current.renders,steps:current.steps-old}));
  assert.ok(current.renders>0&&current.steps>old,'Old compiled game must demonstrate continuous background work');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
