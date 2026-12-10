const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const url=process.argv[2];fs.mkdirSync('evidence',{recursive:true});
 const health=await fetch('https://diego-fifa-cup-online.uptobe-media-tools.workers.dev/health');assert.equal(health.status,200);assert.equal((await health.json()).ok,true);
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 const problems=[];
 const make=async()=>{
  const p=await browser.newPage({viewport:{width:844,height:390},screen:{width:844,height:390},hasTouch:true,isMobile:true});
  p.on('pageerror',e=>problems.push(e.message));
  p.on('console',e=>{if(e.type()==='error')console.log('BROWSER',e.text())});
  await p.addInitScript(()=>{Object.defineProperty(document,'fullscreenEnabled',{get:()=>false});localStorage.setItem('floodlight-fc-settings-v1',JSON.stringify({quality:'low',tutorialSeen:true,controlsChosen:true,deviceProfileApplied:true,adaptiveQuality:false,dynamicResolution:false}));});
  await p.goto(url+'?onlinecheck='+Date.now(),{waitUntil:'domcontentloaded',timeout:90000});
  await p.waitForFunction(()=>window.__game?.state==='menu',{},{timeout:180000});
  return p;
 };
 try{
 const host=await make(), guest=await make();
 for(const p of [host,guest])await p.locator('.menu [data-action=online]').tap();
 await host.locator('[data-online=create]').tap();
 await host.waitForFunction(()=>document.querySelector('.online-code')?.textContent?.match(/[A-Z2-9]{8}$/),{},{timeout:30000});
 const code=(await host.locator('.online-code').innerText()).split(' ').pop();
 assert.match(code,/^[A-HJ-NP-Z2-9]{8}$/);
 await guest.locator('[data-online-code]').fill(code);
 await guest.locator('[data-online=join]').tap();
 await guest.locator('[data-online-team]').waitFor({state:'visible',timeout:30000});
 await host.locator('[data-online-team]').selectOption('CATM');
 await guest.locator('[data-online-team]').selectOption('CRMA');
 await host.waitForFunction(()=>window.__game.online?.lobby?.teams?.join(',')==='CATM,CRMA',{},{timeout:20000});
 await host.locator('[data-online=ready]').tap();
 await guest.locator('[data-online=ready]').tap();
 await host.locator('[data-online=start]').tap({timeout:30000});
 await Promise.all([host,guest].map(p=>p.waitForFunction(()=>window.__game?.state==='playing'&&window.__game.onlineMatch,{},{timeout:120000})));
 await guest.waitForFunction(()=>window.__game.match.world.time>0&&window.__game.match.human?.team===1,{},{timeout:60000});
 const info=async p=>p.evaluate(()=>{const g=window.__game,m=g.match;return {seat:g.online.seat,team:m.human.team,players:m.world.players.length,clock:m.clock,time:m.world.time,score:m.score,teams:g.clubs.map(c=>c.short),human:m.humanId}});
 let h=await info(host),a=await info(guest);assert.equal(h.team,0);assert.equal(a.team,1);assert.equal(h.players,22);assert.equal(a.players,22);assert.deepEqual(a.teams,h.teams);assert.deepEqual(a.score,h.score);
 const identities=async p=>p.evaluate(()=>window.__game.match.world.players.map(x=>[x.name,x.number,x.rosterId]));
 const hostNames=await identities(host),guestNames=await identities(guest);assert.deepEqual(hostNames,guestNames);assert.ok(hostNames.every(x=>x[2]));assert.ok(hostNames.some(x=>x[0]==='Jan Oblak'));console.log('ONLINE_REAL_ROSTERS_VERIFIED',hostNames.length);
 // Move both sides through the real keyboard input handlers in independent browsers.
 await host.evaluate(()=>{window.__game.match.phase='playing';window.__game.match.restart=null;window.__game.match.world.restrictTouchTo=null;window.__game.match.options.autoSwitch=false;});
 const before=await host.evaluate(()=>{const m=window.__game.match;return [m.humanId,m.awayHumanId].map(id=>({id,x:m.world.players[id].pos.x,z:m.world.players[id].pos.z}));});
 await host.keyboard.down('ArrowDown');await guest.keyboard.down('ArrowUp');
 await host.waitForFunction(before=>{const m=window.__game.match;return before.every(q=>Math.hypot(m.world.players[q.id].pos.x-q.x,m.world.players[q.id].pos.z-q.z)>.6);},before,{timeout:45000});
 await host.keyboard.up('ArrowDown');await guest.keyboard.up('ArrowUp');
 await guest.waitForFunction(()=>window.__game.match.phase==='playing'&&window.__game.match.world.time>1,{},{timeout:30000});
 h=await info(host);a=await info(guest);assert.ok(Math.abs(h.time-a.time)<4,JSON.stringify({h,a}));
 await host.screenshot({path:'evidence/online-host.png',timeout:60000});
 await guest.screenshot({path:'evidence/online-guest.png',timeout:60000});
 assert.deepEqual(problems,[]);
 console.log('ONLINE_TWO_BROWSERS_VERIFIED',JSON.stringify({host:h,guest:a,independentControls:true}));
 await guest.evaluate(()=>window.__game.quitToMenu());
 await host.waitForFunction(()=>window.__game.state==='menu',{},{timeout:30000});
 console.log('ONLINE_LEAVE_VERIFIED');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
