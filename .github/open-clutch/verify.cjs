const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const url=process.argv[2],label=process.argv[3]||'test';fs.mkdirSync('evidence',{recursive:true});
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
 const p=await b.newPage({viewport:{width:960,height:540}});
 const problems=[];
 p.on('pageerror',e=>problems.push(e.message));p.on('response',r=>{if(r.status()>=400)problems.push(r.status()+' '+r.url());});
 try{
  await p.addInitScript(()=>localStorage.setItem('floodlight-fc-settings-v1',JSON.stringify({quality:'low',tutorialSeen:true,controlsChosen:true,deviceProfileApplied:true,adaptiveQuality:false,dynamicResolution:false})));
  const response=await p.goto(url+'?verify='+Date.now(),{waitUntil:'domcontentloaded',timeout:90000});assert.equal(response.status(),200);
  await p.waitForFunction(()=>window.__game?.state==='menu',{},{timeout:180000});
  const setup=p.locator('.menu [data-action=setup]').filter({visible:true}).last();
  await setup.waitFor({state:'visible',timeout:60000});
  assert.equal(await p.locator('html').getAttribute('lang'),'es');
  assert.match(await setup.innerText(),/Equipos y opciones/);
  await p.screenshot({path:'evidence/'+label+'-01-menu.png',timeout:90000});
  await setup.click();
  const tiles=p.locator('.team-tile');await tiles.first().waitFor({state:'visible',timeout:60000});
  assert.equal(await tiles.count(),132);
  assert.ok(await p.getByText('Atlético de Madrid',{exact:true}).count()>0);
  await p.screenshot({path:'evidence/'+label+'-02-teams.png',timeout:90000});
  await p.locator('.team-tile[data-code=CATM]').click();
  await p.locator('.team-tile[data-code=CRMA]').click();
  await p.locator('[data-action=opt][data-v="11v11"]').filter({visible:true}).first().click();
  await p.locator('.setup [data-action=play]').filter({visible:true}).first().click();
  await p.waitForFunction(()=>window.__game?.state==='playing',{},{timeout:180000});
  await p.waitForFunction(()=>window.__game?.characters&&window.__game?.surface,{},{timeout:120000});
  const result=await p.evaluate(()=>({state:window.__game.state,characters:!!window.__game.characters,surface:!!window.__game.surface,teams:window.__game.clubs.map(c=>c.short),players:window.__game.match.world.players.length}));
  assert.equal(result.players,22);assert.deepEqual(result.teams,['CATM','CRMA']);
  await p.screenshot({path:'evidence/'+label+'-03-match.png',timeout:90000});
  assert.deepEqual(problems.filter(x=>!/GPU stall|swiftshader|WebGL.*performance/i.test(x)),[]);
  console.log('MATCH_VERIFIED',JSON.stringify(result),'TEAMS',132);
 }catch(e){console.error('FAIL',e,problems);await p.screenshot({path:'evidence/'+label+'-error.png',timeout:15000}).catch(()=>{});throw e;}finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
