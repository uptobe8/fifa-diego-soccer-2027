const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const url=process.argv[2],label=process.argv[3]||'test';fs.mkdirSync('evidence',{recursive:true});
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
 const p=await b.newPage({viewport:{width:844,height:280},screen:{width:844,height:390},hasTouch:true,isMobile:true});
 const problems=[];
 p.on('pageerror',e=>problems.push(e.message));p.on('response',r=>{if(r.status()>=400)problems.push(r.status()+' '+r.url());});
 try{
  await p.addInitScript(()=>localStorage.setItem('floodlight-fc-settings-v1',JSON.stringify({format:'5v5',quality:'low',tutorialSeen:true,controlsChosen:true,deviceProfileApplied:true,adaptiveQuality:false,dynamicResolution:false})));
  const response=await p.goto(url+'?verify='+Date.now(),{waitUntil:'domcontentloaded',timeout:90000});assert.equal(response.status(),200);
  await p.waitForFunction(()=>window.__game?.state==='menu',{},{timeout:180000});
  const setup=p.locator('.menu [data-action=setup]').filter({visible:true}).last();
  await setup.waitFor({state:'visible',timeout:60000});
  assert.equal(await p.locator('html').getAttribute('lang'),'es');
  assert.match(await setup.innerText(),/Equipos y opciones/);
  assert.equal(await p.evaluate(()=>window.__game.settings.format),'11v11','Legacy default 5v5 must migrate to 11v11');
  // Count actual GPU submissions and simulation steps while interacting with the mobile menus.
  await p.waitForFunction(()=>window.__game?.menuFrameDirty===false,{},{timeout:20000});
  const baseline=await p.evaluate(()=>{
    const game=window.__game, renderer=game.renderer;
    const original=renderer.render.bind(renderer);
    window.__menuRenderCount=0;
    renderer.render=(...args)=>{window.__menuRenderCount++;return original(...args);};
    return {steps:game.stepCount,background:!!game.menuBackdrop&&!game.menuBackdrop.hidden};
  });
  assert.equal(baseline.background,true);
  await p.waitForTimeout(500);
  assert.equal(await p.evaluate(()=>window.__menuRenderCount),0,'Mobile menus must not render 3D continuously');
  assert.equal(await p.evaluate(()=>window.__game.stepCount),baseline.steps,'Mobile menus must not simulate an AI match');
  const play=p.locator('.menu [data-action=play]').filter({visible:true});
  // The format subtitle is intentionally hidden by the compact landscape CSS; check its content
  // separately from the visible button, and verify the actual 22-player match below.
  assert.match(await play.innerText(),/jugar partido/i);
  assert.match(await play.locator('small').textContent(),/11 contra 11 · 22 jugadores/);
  const manifestUrl=await p.locator('link[rel=manifest]').getAttribute('href');
  assert.ok(manifestUrl);
  const manifest=await (await p.request.get(new URL(manifestUrl,p.url()).href)).json();
  assert.equal(manifest.name,'Diego FIFA Cup');assert.equal(manifest.display,'standalone');assert.equal(manifest.orientation,'landscape');
  for(const icon of manifest.icons){assert.equal((await p.request.get(new URL(icon.src,p.url()).href)).status(),200);}
  assert.equal(await p.locator('.menu h1').getAttribute('aria-label'),'Diego FIFA Cup');
  assert.match(await p.title(),/Diego FIFA Cup/);
  const layout=await p.evaluate(()=>{
   const menu=document.querySelector('.menu'),nav=menu.querySelector('nav'),app=document.querySelector('#app');
   const a=app.getBoundingClientRect(),n=nav.getBoundingClientRect();
   const btns=[...nav.querySelectorAll('button')].map(e=>{const r=e.getBoundingClientRect();return {text:e.innerText,top:r.top,bottom:r.bottom,left:r.left,right:r.right};});
   return {height:a.height,width:a.width,scrollWidth:menu.scrollWidth,clientWidth:menu.clientWidth,scrollHeight:menu.scrollHeight,clientHeight:menu.clientHeight,navTop:n.top,navBottom:n.bottom,buttons:btns};
  });
  assert.equal(layout.height,280);assert.ok(layout.scrollWidth<=layout.clientWidth+1);
  assert.ok(layout.buttons.every(r=>r.top>=0&&r.bottom<=280&&r.left>=0&&r.right<=844),JSON.stringify(layout));
  console.log('COMPACT_MENU_VERIFIED',JSON.stringify(layout),'PWA',JSON.stringify(manifest));
  await p.screenshot({path:'evidence/'+label+'-01-menu.png',timeout:90000});
  await p.locator('.menu [data-action=settings]').filter({visible:true}).click();
  await p.locator('[data-action=tab][data-v=audio]').filter({visible:true}).click();
  const audio=p.locator('.settings').filter({visible:true});
  assert.match(await audio.innerText(),/Volumen general/);
  assert.match(await audio.innerText(),/Público/);
  assert.equal(await audio.locator('input[type=range]').count(),4);
  for(const key of ['masterVolume','sfxVolume','crowdVolume','narratorVolume'])assert.equal(await audio.locator('input[data-range='+key+']').count(),1);
  await p.locator('[data-action=tab][data-v=graphics]').filter({visible:true}).click();
  assert.match(await audio.innerText(),/Calidad gráfica/);
  await p.screenshot({path:'evidence/'+label+'-02-ajustes.png',timeout:90000});
  await audio.locator('[data-action=back]').click();
  await setup.tap();
  await p.waitForFunction(()=>window.__game?.audio?.ctx?.state==='running',{},{timeout:20000});
  await p.waitForFunction(()=>window.__game?.audio?.sampleCount===10,{},{timeout:30000});
  await p.waitForFunction(()=>window.__game.audio.nativeCrowdPlaying,{},{timeout:20000});
  const sound=await p.evaluate(async()=>{
    const a=window.__game.audio,m=a.nativeCrowd,c=a.ctx;
    const start=m.currentTime;await new Promise(r=>setTimeout(r,700));
    return {nativePlaying:a.nativeCrowdPlaying,mediaAdvanced:m.currentTime>start,muted:m.muted,context:c.state,samples:a.sampleCount};
  });
  assert.equal(sound.nativePlaying,true);assert.equal(sound.mediaAdvanced,true);assert.equal(sound.muted,false);
  console.log('MOBILE_NATIVE_MEDIA',JSON.stringify(sound));
  const tiles=p.locator('.team-tile');await tiles.first().waitFor({state:'visible',timeout:60000});
  assert.equal(await tiles.count(),132);
  assert.ok(await p.getByText('Atlético de Madrid',{exact:true}).count()>0);
  await p.screenshot({path:'evidence/'+label+'-02-teams.png',timeout:90000});
  await p.locator('.team-tile[data-code=CATM]').click();
  await p.locator('.team-tile[data-code=CRMA]').click();
  await p.locator('[data-action=lineupHome]').tap();
  const roster=p.locator('dialog.roster-room');
  await roster.waitFor({state:'visible'});
  assert.equal(await roster.locator('.roster-list select').count(),11);
  const keeper=roster.locator('.roster-list select').first();
  await keeper.selectOption('Q134954030');
  assert.match(await keeper.locator('option:checked').innerText(),/Salvi Esquivel/);
  await p.screenshot({path:'evidence/'+label+'-lineup.png',timeout:90000});
  await roster.getByRole('button',{name:'Guardar alineación'}).tap();
  await roster.waitFor({state:'detached'});
  assert.equal(await p.evaluate(()=>window.__menuRenderCount),0,'Team selection and graphics/audio tabs must not trigger background 3D work');
  console.log('MENU_BACKGROUND_IDLE',JSON.stringify({renderCalls:await p.evaluate(()=>window.__menuRenderCount),simulatedSteps:await p.evaluate(()=>window.__game.stepCount)-baseline.steps}));
  assert.equal(await p.locator('[data-action=opt][data-v="11v11"]').filter({visible:true}).first().evaluate(e=>e.classList.contains('on')),true);
  // Start directly, without selecting a match format.
  await p.locator('.setup [data-action=back]').filter({visible:true}).click();
  await p.locator('.menu [data-action=play]').filter({visible:true}).click();
  await p.waitForFunction(()=>window.__game?.state==='playing',{},{timeout:180000});
  if(await p.evaluate(()=>document.fullscreenEnabled)) await p.waitForFunction(()=>!!document.fullscreenElement || document.documentElement.dataset.fullscreenState==='denied',{},{timeout:20000});
  const displayState=await p.evaluate(()=>({supported:document.fullscreenEnabled,active:!!document.fullscreenElement,mobile:window.__game.cam.mobileBroadcast,request:document.documentElement.dataset.fullscreenState}));
  assert.equal(displayState.mobile,true);
  if(displayState.supported)assert.equal(displayState.active,true,'Fullscreen should activate from the Play gesture: '+JSON.stringify(displayState));
  console.log('AUTO_FULLSCREEN_VERIFIED',JSON.stringify(displayState));
  await p.waitForFunction(()=>window.__game?.characters&&window.__game?.surface,{},{timeout:120000});
  const result=await p.evaluate(()=>({state:window.__game.state,characters:!!window.__game.characters,surface:!!window.__game.surface,teams:window.__game.clubs.map(c=>c.short),format:window.__game.match.options.format,players:window.__game.match.world.players.length,homePlayers:window.__game.match.world.players.filter(p=>p.team===0).length,awayPlayers:window.__game.match.world.players.filter(p=>p.team===1).length}));
  assert.ok(await p.evaluate(()=>window.__menuRenderCount)>0,'3D renderer must resume for the actual match');
  assert.equal(await p.evaluate(()=>window.__game.menuBackdrop.hidden),true);
  assert.equal(await p.evaluate(()=>window.__game.match.world.players[0].name),'Salvi Esquivel');
  assert.equal(await p.evaluate(()=>window.__game.match.world.players[0].number),25);
  console.log('REAL_STARTER_VERIFIED');
  assert.equal(result.format,'11v11');assert.equal(result.players,22);assert.equal(result.homePlayers,11);assert.equal(result.awayPlayers,11);assert.deepEqual(result.teams,['CATM','CRMA']);
  await p.waitForFunction(()=>window.__game?.cam?.mode==='broadcast'&&!window.__game.cam.cinematic,{},{timeout:120000});
  await p.waitForTimeout(1800);
  const zoom=await p.evaluate(()=>{const c=window.__game.cam;return {mode:c.mode,distance:c.camera.position.distanceTo(c.aim),fov:c.camera.fov,height:c.camera.position.y,axis:c.camera.position.x-c.aim.x};});
  assert.ok(zoom.distance<44,'11v11 broadcast must be closer than the original gantry: '+JSON.stringify(zoom));
  assert.ok(zoom.height>=17,'Elevated camera '+JSON.stringify(zoom)); 
  // Reproduce Safari's dynamic toolbar changing available height without a window resize.
  // Validate real rendered proportions, not merely the existence of 22 players.
  const geometry=async page=>page.evaluate(()=>{
    const g=window.__game,c=g.renderer.canvas,cam=g.cam.camera,r=c.getBoundingClientRect();
    const m=cam.projectionMatrix.elements;
    return {cssWidth:r.width,cssHeight:r.height,bufferWidth:c.width,bufferHeight:c.height,
      cameraAspect:cam.aspect,projectionAspect:m[5]/m[0],pixelAspect:(r.width/r.height)/(m[5]/m[0]),
      canvasScale:(r.width/r.height)/(c.width/c.height)};
  });
  const checkGeometry=async page=>{
    const z=await geometry(page);
    assert.ok(Math.abs(z.pixelAspect-1)<0.012,'Distorted projection: '+JSON.stringify(z));
    assert.ok(Math.abs(z.canvasScale-1)<0.012,'Stretched canvas: '+JSON.stringify(z));
    return z;
  };
  const initialGeometry=await checkGeometry(p);
  for(const height of [390,280]){
    await p.evaluate(h=>document.documentElement.style.setProperty('--app-viewport-height',h+'px'),height);
    await p.waitForFunction(h=>Math.abs(window.__game.cam.camera.aspect-window.__game.renderer.canvas.clientWidth/h)<0.012,{},{timeout:20000}).catch(()=>{});
    await p.waitForTimeout(300);
    const z=await checkGeometry(p);
    console.log('LIVE_ASPECT_VERIFIED',JSON.stringify(z));
    assert.equal(z.cssHeight,height);
  }
  console.log('MATCH_INITIAL_ASPECT',JSON.stringify(initialGeometry));
  const hud=await p.evaluate(()=>{
    const box=s=>{const el=document.querySelector(s),r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};};
    return {radar:box('.minimap'),buttons:[...document.querySelectorAll('.touch .tb')].map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};}),pause:box('.touch-pause')};
  });
  const overlap=(a,b)=>a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y;
  assert.ok(hud.buttons.every(r=>!overlap(r,hud.radar)&&!overlap(r,hud.pause)&&r.bottom<=280),JSON.stringify(hud));
  console.log('COMPACT_HUD_VERIFIED',JSON.stringify(hud));
  console.log('BROADCAST_ZOOM_VERIFIED',JSON.stringify(zoom));
  await p.screenshot({path:'evidence/'+label+'-03-match.png',timeout:90000});
  assert.deepEqual(problems.filter(x=>!/GPU stall|swiftshader|WebGL.*performance/i.test(x)),[]);
  console.log('MATCH_VERIFIED',JSON.stringify(result),'TEAMS',132);
  if(displayState.supported) {
    await p.locator('.touch-pause').tap();
    const minimize=p.locator('.pause [data-app-display]');
    await minimize.waitFor({state:'visible'});
    assert.match(await minimize.innerText(),/Salir de pantalla completa/i);
    await minimize.click();
    await p.waitForFunction(()=>!document.fullscreenElement);
    assert.match(await minimize.innerText(),/Instalar \/ pantalla completa/i);
    console.log('FULLSCREEN_EXIT_VERIFIED');
    await p.locator('.pause [data-action=resume]').filter({visible:true}).tap();
    await p.waitForFunction(()=>window.__game.state==='playing');
    await p.waitForTimeout(500);
    console.log('RESUMED_ASPECT_VERIFIED',JSON.stringify(await checkGeometry(p)));
  }
  // Verify a real substitution through the pause menu, then a controlled stoppage.
  await p.locator('.touch-pause').tap();
  await p.locator('.pause [data-action=substitutions]').tap();
  const changes=p.locator('dialog.roster-room');await changes.waitFor({state:'visible'});
  const row=changes.locator('.roster-row').first();
  await row.locator('select').selectOption('Q2058682');
  await row.getByRole('button',{name:'Cambiar',exact:true}).tap();
  assert.match(await changes.innerText(),/Cambio programado/);
  await p.screenshot({path:'evidence/'+label+'-substitutions.png',timeout:90000});
  await changes.getByRole('button',{name:'Volver al partido'}).tap();
  const sub=await p.evaluate(()=>{const m=window.__game.match;const original=m.phase;m.phase='stoppage';m.applyQueuedSubstitutions();m.phase=original;return {name:m.world.players[0].name,number:m.world.players[0].number,count:m.substitutions[0],players:m.world.players.length};});
  assert.deepEqual(sub,{name:'Jan Oblak',number:13,count:1,players:22});
  await p.locator('.pause [data-action=resume]').tap();
  await p.waitForFunction(()=>window.__game.state==='playing');
  console.log('REAL_SUBSTITUTION_VERIFIED',JSON.stringify(sub));
  // A second context with the fullscreen capability disabled reproduces the iPhone limitation.
  await p.close();
  const q=await b.newPage({viewport:{width:844,height:280},screen:{width:844,height:390},hasTouch:true,isMobile:true});
  await q.addInitScript(()=>{
    Object.defineProperty(navigator,'standalone',{get:()=>true});
    Object.defineProperty(document,'fullscreenEnabled',{get:()=>false});
    Object.defineProperty(document,'webkitFullscreenEnabled',{get:()=>false});
    localStorage.setItem('floodlight-fc-settings-v1',JSON.stringify({quality:'low',tutorialSeen:true,controlsChosen:true,deviceProfileApplied:true,adaptiveQuality:false,dynamicResolution:false}));
  });
  await q.goto(url+'?verify-fallback='+Date.now(),{waitUntil:'domcontentloaded',timeout:90000});
  await q.waitForFunction(()=>window.__game?.state==='menu',{},{timeout:180000});
  await q.locator('.menu [data-action=setup]').filter({visible:true}).last().tap();
  const sc=q.locator('.setup:not([hidden])');
  const grid=sc.locator('.ts-grid');
  // Real touch dispatch in Chromium, not assigning scrollTop or moving the mouse wheel.
  const cdp=await q.context().newCDPSession(q);
  const swipe=async(x,y,dy)=>{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]});
    for(let i=1;i<=12;i++){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y+dy*i/12,id:1}]});
      await q.waitForTimeout(20);
    }
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await q.waitForTimeout(300);
  };
  await grid.scrollIntoViewIfNeeded();
  const gb=await grid.boundingBox();
  const gx=Math.round(gb.x+gb.width/2), gy=Math.round(Math.min(265,gb.y+gb.height-8));
  await swipe(gx,gy,-Math.min(70,gy-12));
  await q.waitForFunction(()=>document.querySelector('.setup:not([hidden]) .ts-grid').scrollTop>0,{},{timeout:10000});
  // Reset the outer position for a swipe that starts outside the inner catalogue.
  await sc.evaluate(e=>{e.scrollTop=0;});
  await swipe(30,245,-165);
  await q.waitForFunction(()=>document.querySelector('.setup:not([hidden])').scrollTop>0,{},{timeout:10000});
  await sc.locator('[data-action=back]').tap();
  console.log('STANDALONE_MENU_SCROLL_VERIFIED');
  await q.locator('.menu [data-action=play]').filter({visible:true}).tap();
  await q.waitForFunction(()=>window.__game?.state==='playing',{},{timeout:120000});
  assert.equal(await q.locator('dialog.app-install-dialog').count(),0);
  assert.equal(await q.evaluate(()=>!!document.fullscreenElement),false);
  await q.waitForFunction(()=>window.__game.audio.ctx?.state==='running',{},{timeout:20000});
  await q.waitForFunction(()=>window.__game.audio.nativeCrowdPlaying,{},{timeout:20000});
  console.log('NO_FULLSCREEN_NO_NOTICE_VERIFIED');
  await q.close();
 }catch(e){console.error('FAIL',e,problems);await p.screenshot({path:'evidence/'+label+'-error.png',timeout:15000}).catch(()=>{});throw e;}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
