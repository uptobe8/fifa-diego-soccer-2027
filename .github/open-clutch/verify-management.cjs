const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const url=process.argv[2];fs.mkdirSync('evidence',{recursive:true});
 const browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage']});
 const p=await browser.newPage({viewport:{width:844,height:390},screen:{width:844,height:390},hasTouch:true,isMobile:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{Object.defineProperty(document,'fullscreenEnabled',{get:()=>false});if(!localStorage.getItem('floodlight-fc-settings-v1'))localStorage.setItem('floodlight-fc-settings-v1',JSON.stringify({quality:'low',tutorialSeen:true,controlsChosen:true,deviceProfileApplied:true,adaptiveQuality:false,dynamicResolution:false,replays:'off',homeTeam:'CATM',awayTeam:'CRMA',format:'11v11'}));});
 const dialog=p.locator('dialog.management-room');
 const tap=async name=>dialog.getByRole('button',{name,exact:true}).tap({timeout:30000});
 const open=async mode=>{await p.locator('.menu [data-action='+mode+']').tap({timeout:30000});await dialog.waitFor({state:'visible'});};
 const begin=async(mode,team)=>{await open(mode);await dialog.getByLabel('Club inicial').selectOption(team);await tap('Comenzar');};
 const waitMatch=async()=>p.waitForFunction(()=>window.__game?.state==='playing'&&window.__game.match?.world.players.length===22,{},{timeout:120000});
 const finish=async(ours,theirs)=>{await p.evaluate(([a,b])=>{const g=window.__game,m=g.match;g.cam.cinematic=null;m.score[0]=a;m.score[1]=b;m.endMatch();g.fullTimeTimer=.02;},[ours,theirs]);await p.locator('[data-action=managementContinue]').waitFor({state:'visible',timeout:30000});await p.locator('[data-action=managementContinue]').tap();await dialog.waitFor({state:'visible',timeout:30000});};
 try{
 await p.goto(url+'?management='+Date.now(),{waitUntil:'domcontentloaded',timeout:90000});await p.waitForFunction(()=>window.__game?.state==='menu',{},{timeout:180000});
 await begin('career','CATM');
 await tap('Clasificación');assert.equal(await dialog.locator('tbody tr').count(),20);await tap('División 2');assert.equal(await dialog.locator('tbody tr').count(),6);
 await tap('Calendario');assert.equal(await dialog.locator('details').count(),10);await tap('División 1');assert.equal(await dialog.locator('details').count(),38);
 await tap('Fichajes');const candidate=await p.evaluate(()=>{const m=window.__game.management;return m.market('career','',0).find(q=>m.rival('career',q.team).filter(x=>x.id!==q.player.id&&x.role==='GK').length>=1&&m.rival('career',q.team).filter(x=>x.id!==q.player.id&&x.role!=='GK').length>=10);});
 assert.ok(candidate);const before=await p.evaluate(()=>window.__game.management.state.career.budget);
 const row=dialog.locator('.management-player').filter({hasText:candidate.player.name}).first();await row.getByRole('button',{name:'Fichar',exact:true}).tap();assert.equal(await p.evaluate(()=>window.__game.management.state.career.budget),before-candidate.price);
 await tap('Plantilla');assert.match(await dialog.innerText(),/EXP/);assert.equal(await dialog.locator('.management-lineup select').count(),11);await tap('Guardar alineación');
 await tap('Inicio');await p.screenshot({path:'evidence/management-career.png'});await tap('Jugar partido');await waitMatch();
 assert.ok(await p.evaluate(()=>window.__game.match.options.rosters[0].some(q=>q.id===window.__game.management.squad('career').find(p=>p.id===q.id)?.id)));
 assert.ok(await p.evaluate(id=>window.__game.match.options.rosters[0].some(q=>q.id===id),candidate.player.id));
 await finish(3,0);assert.ok(await p.evaluate(()=>Object.values(window.__game.management.state.career.xp).some(x=>x>0)));await tap('Clasificación');assert.equal(await p.evaluate(()=>window.__game.management.table('career',0).find(x=>x.team==='CATM').points),3);await tap('Volver al menú');
 console.log('CAREER_MATCH_TRANSFER_XP_VERIFIED');
 await begin('league','CZAR');await tap('Clasificación');assert.equal(await dialog.locator('tbody tr').count(),6);await tap('Inicio');await tap('Jugar partido');await waitMatch();await finish(1,1);assert.equal(await p.evaluate(()=>window.__game.management.table('league',1).find(x=>x.team==='CZAR').points),1);await tap('Volver al menú');console.log('LEAGUE_FIXTURE_AND_TABLE_VERIFIED');
 await begin('ultimate','CATM');await dialog.getByLabel('Nombre de tu equipo').fill('Diego FC');await tap('Guardar nombre');await tap('Jugar partido');await waitMatch();assert.equal(await p.evaluate(()=>window.__game.clubs[0].name),'Diego FC');await finish(2,0);
 await tap('Objetivos');await dialog.locator('.management-player').filter({hasText:'Primera victoria'}).getByRole('button',{name:'Reclamar'}).tap();assert.ok(await p.evaluate(()=>window.__game.management.state.ultimate.claimed.includes('first-win')));
 await tap('Mercado');const first=await p.evaluate(()=>window.__game.management.market('ultimate','',0)[0]);await dialog.locator('.management-player').filter({hasText:first.player.name}).first().getByRole('button',{name:'Fichar',exact:true}).tap();assert.ok(await p.evaluate(id=>window.__game.management.squad('ultimate').some(p=>p.id===id),first.player.id));await tap('Plantilla');assert.equal(await dialog.locator('.management-lineup select').count(),11);await p.screenshot({path:'evidence/management-ultimate.png'});await tap('Volver al menú');
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__game?.state==='menu',{},{timeout:180000});const saved=await p.evaluate(()=>window.__game.management.state);assert.equal(saved.ultimate.teamName,'Diego FC');assert.equal(saved.ultimate.played,1);assert.ok(saved.career.budget>0);assert.equal(saved.league.team,'CZAR');assert.deepEqual(errors,[]);
 console.log('ULTIMATE_REWARDS_AND_ALL_SAVES_VERIFIED');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
