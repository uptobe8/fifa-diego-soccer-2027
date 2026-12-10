const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const url=process.argv[2];fs.mkdirSync('evidence',{recursive:true});
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
 const p=await browser.newPage({viewport:{width:844,height:390},screen:{width:844,height:390},hasTouch:true,isMobile:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  Object.defineProperty(document,'fullscreenEnabled',{get:()=>false});
  localStorage.setItem('floodlight-fc-settings-v1',JSON.stringify({quality:'low',tutorialSeen:true,controlsChosen:true,deviceProfileApplied:true,adaptiveQuality:false,dynamicResolution:false,replays:'all',homeTeam:'CATM',awayTeam:'CRMA'}));
  window.narration=[];Object.defineProperty(window.speechSynthesis,'speak',{value:u=>window.narration.push({text:u.text,lang:u.lang,volume:u.volume})});
 });
 try{
 await p.goto(url+'?enhancements='+Date.now(),{waitUntil:'domcontentloaded',timeout:90000});await p.waitForFunction(()=>window.__game?.state==='menu',{},{timeout:180000});
 await p.locator('.menu [data-action=records]').tap();assert.match(await p.locator('.records h2').innerText(),/Perfil de Diego/i);assert.match(await p.locator('.records').innerText(),/Copas ganadas/i);await p.locator('.records [data-action=back]').tap();
 await p.locator('.menu nav [data-action=setup]').tap();
 await p.locator('[data-action=lineupHome]').tap();const roster=p.locator('dialog.roster-room');await roster.waitFor({state:'visible'});assert.match(await roster.locator('.roster-attributes').first().innerText(),/RIT \d+ · REG \d+ · TIR \d+ · DEF \d+ · RES \d+/);await roster.getByRole('button',{name:'Cancelar',exact:true}).tap();await p.locator('.setup:not([hidden]) [data-action=back]').tap();
 await p.locator('.menu [data-action=settings]').tap();await p.locator('[data-action=tab][data-v=graphics]').tap();await p.locator('[data-key=weather][data-v=rain]').tap();
 await p.locator('[data-action=tab][data-v=audio]').tap();await p.locator('[data-key=narrator]').tap();
 await p.locator('.screen:not([hidden]) [data-action=back]').tap();
 await p.locator('.menu nav [data-action=play]').tap();
 await p.waitForFunction(()=>window.__game?.state==='playing',{},{timeout:120000});
 await p.waitForFunction(()=>document.querySelector('.diego-weather')?.dataset.weather==='rain'&&!document.querySelector('.diego-weather').hidden,{},{timeout:10000});
 assert.ok(await p.evaluate(()=>window.narration.some(x=>x.lang==='es-ES'&&x.text.includes('Comienza el partido'))));
 await p.evaluate(()=>{const g=window.__game,m=g.match;g.cam.cinematic=null;m.phase='playing';m.restart=null;const scorer=m.world.players.find(x=>x.team===0&&x.role==='FWD');m.world.lastTouchId=scorer.id;m.world.lastTouchTeam=0;m.onGoal(0);});
 const celebrations=p.locator('.diego-extras [aria-label="Elegir celebración"]');await celebrations.waitFor({state:'visible',timeout:20000});await celebrations.getByRole('button',{name:'Al cielo',exact:true}).tap();
 assert.equal(await p.evaluate(()=>window.__game.match.celebration?.style),'pointSky');
 assert.ok(await p.evaluate(()=>window.narration.some(x=>x.lang==='es-ES'&&x.text.includes('marca para'))));
 console.log('CELEBRATION_NARRATION_VERIFIED');
 // Capture an explicit buffered goal replay via the real engine, without waiting for a random goal.
 await p.evaluate(()=>{const g=window.__game,m=g.match;for(let i=0;i<120;i++){m.world.time+=1/60;g.replayBuf.push(m);}g.replayFrames=g.replayBuf.last(120);m.phase='replay';g.startReplay();});
 const replay=p.locator('.diego-extras [aria-label="Controles de repetición"]');await replay.waitFor({state:'visible',timeout:10000});await replay.getByRole('button',{name:'Cambiar ángulo'}).tap();assert.equal(await p.evaluate(()=>window.__game.cam.cinematic.manualView),1);await replay.getByRole('button',{name:'Velocidad 1×'}).tap();assert.equal(await p.evaluate(()=>window.__game.replay.playbackRate),1.5);
 await replay.getByRole('button',{name:'Saltar',exact:true}).tap();await p.waitForFunction(()=>!window.__game.replay,{},{timeout:10000});console.log('REPLAY_CONTROLS_VERIFIED');
 // Verify all four presentation modes, pause/exit, and real completed-match record persistence.
 for(const weather of ['snow','fog','clear','rain']){await p.evaluate(w=>{const g=window.__game;g.settings.weather=w;g.applySettings('weather');},weather);await p.waitForFunction(w=>document.querySelector('.diego-weather').dataset.weather===w&&document.querySelector('.diego-weather').hidden===(w==='clear'),weather,{timeout:10000});}
 await p.evaluate(()=>window.__game.pause());assert.equal(await p.locator('.diego-weather').isHidden(),true);await p.evaluate(()=>window.__game.resume());await p.waitForFunction(()=>!document.querySelector('.diego-weather').hidden,{},{timeout:10000});
 await p.evaluate(()=>{const g=window.__game,m=g.match;m.phase='fullTime';m.score[0]=2;m.score[1]=0;m.events.emit('fullTime',{score:[2,0],winner:0});g.fullTimeTimer=.02;});
 await p.waitForFunction(()=>window.__game.state==='fulltime',{},{timeout:10000});assert.ok(await p.evaluate(()=>window.__game.progress.history.length>0&&window.__game.progress.history[0].goalsFor===2));
 await p.evaluate(()=>window.__game.quitToMenu());await p.locator('.menu [data-action=records]').tap();assert.match(await p.locator('.records').innerText(),/2–0/);assert.equal(await p.locator('.diego-weather').isHidden(),true);
 await p.screenshot({path:'evidence/diego-profile.png',timeout:60000});
 assert.deepEqual(errors,[]);console.log('WEATHER_PROFILE_VERIFIED');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
