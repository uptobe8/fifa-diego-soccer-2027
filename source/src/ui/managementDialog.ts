import { Management,type ManagementMode } from '../game/management';
import { CLUBS,nationByCode } from '../sim/nations';
import { chooseLineup,rolesFor,compatible,roleLabel } from '../sim/rosters';
import type { MatchFormat } from '../sim/config';
const name=(code:string)=>nationByCode(code)?.name??code;
const label:Record<ManagementMode,string>={career:'Modo carrera',ultimate:'Diego Ultimate Team',league:'Ligas'};
const n=(x:number)=>x.toLocaleString('es-ES');
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='',cls=''):HTMLElementTagNameMap[K]=>{const a=document.createElement(tag);a.textContent=text;if(cls)a.className=cls;return a;};
const btn=(text:string,action:()=>void,primary=false)=>{const a=el('button',text,'btn'+(primary?' primary':''));a.type='button';a.addEventListener('click',action);return a;};
const box=(cls='management-section')=>el('div','',cls);
const money=(mode:ManagementMode,value:number)=>mode==='career'?n(value)+' cr.':n(value)+' monedas';
function selectClub():HTMLSelectElement{
 const s=el('select');s.setAttribute('aria-label','Club inicial');
 const groups=new Map<string,HTMLOptGroupElement>();
 for(const t of CLUBS){const r=t.region??'Clubes';let group=groups.get(r);if(!group){group=el('optgroup');group.label=r;groups.set(r,group);s.append(group);}group.append(new Option(t.name,t.short));}
 return s;
}
function table(headers:string[],rows:string[][],mine?:string):HTMLTableElement{
 const t=el('table','','management-table');const head=t.createTHead().insertRow();for(const h of headers)head.append(el('th',h));const body=t.createTBody();
 for(const r of rows){const tr=body.insertRow();if(mine&&r[1]===mine)tr.className='management-mine';for(const c of r)tr.append(el('td',c));}
 return t;
}
export function openManagementDialog(manager:Management,mode:ManagementMode,format:MatchFormat,defaultTeam:string,play:()=>void):void{
 const d=el('dialog','','online-room management-room'),body=box('management-inner');d.setAttribute('aria-label',label[mode]);d.append(body);document.body.append(d);
 let tab='overview',query='',page=0,tier=0,notice='';
 const close=()=>{d.close();d.remove();};d.addEventListener('cancel',e=>{e.preventDefault();close();});
 const notify=(s:string)=>{notice=s;render();};
 const heading=(t:string)=>el('h3',t);
 const render=()=>{
  const scroll=d.scrollTop;body.replaceChildren();body.append(el('h2',label[mode]));
  const state=manager.state[mode];
  if(!state){
   const b=box();b.append(el('p',mode==='ultimate'?'Construye tu equipo con futbolistas de los 132 equipos. Gana monedas jugando y elige qué fichar. No hay compras con dinero real ni recompensas aleatorias.':'Elige un club. Competiciones personalizadas con los equipos disponibles, jornadas de ida y vuelta y temporadas completas.'));
   const select=selectClub();select.value=CLUBS.some(t=>t.short===defaultTeam)?defaultTeam:'CATM';b.append(select,btn('Comenzar',()=>{if(mode==='career')manager.createCareer(select.value);else if(mode==='league')manager.createLeague(select.value);else manager.createUltimate(select.value);tier=mode==='ultimate'?0:manager.division(mode);render();},true));body.append(b,btn('Volver',close));return;
  }
  const header=box('management-summary');header.append(el('strong',mode==='ultimate'?(manager.state.ultimate?.teamName??'Equipo de Diego'):name(state.team)));
  if(mode==='career'&&manager.state.career){const c=manager.state.career;header.append(el('span','Temporada '+c.season+' · Presupuesto: '+money(mode,c.budget)));}
  if(mode==='league'&&manager.state.league)header.append(el('span','Temporada '+manager.state.league.season+' · '+manager.state.league.region));
  if(mode==='ultimate'&&manager.state.ultimate)header.append(el('span','Monedas: '+n(manager.state.ultimate.coins)+' · Partidos: '+manager.state.ultimate.played));
  body.append(header);
  const tabs=box('management-tabs');const options=mode==='league'?[['overview','Inicio'],['table','Clasificación'],['fixtures','Calendario'],['history','Historial']]:mode==='career'?[['overview','Inicio'],['table','Clasificación'],['fixtures','Calendario'],['squad','Plantilla'],['market','Fichajes'],['history','Historial']]:[['overview','Inicio'],['squad','Plantilla'],['market','Mercado'],['challenges','Objetivos'],['history','Historial']];
  for(const [key,title] of options){const a=btn(title,()=>{tab=key;notice='';render();},tab===key);a.setAttribute('aria-pressed',String(tab===key));tabs.append(a);}body.append(tabs);
  const area=box();if(notice){const status=el('p',notice,'management-notice');status.setAttribute('role','status');area.append(status);}
  if(tab==='overview'){
   const next=manager.next(mode);
   if(mode==='ultimate'){const u=manager.state.ultimate!;const custom=el('input');custom.value=u.teamName;custom.maxLength=32;custom.setAttribute('aria-label','Nombre de tu equipo');const rename=box('management-tabs');rename.append(custom,btn('Guardar nombre',()=>notify(manager.setUltimateName(custom.value)?'Nombre guardado.':'Nombre inválido: utiliza entre 2 y 32 letras, números o espacios.')));area.append(rename);area.append(heading('Tu equipo'),el('p',u.won+' victorias · '+u.drawn+' empates · '+u.lost+' derrotas · '+u.goals+' goles'),el('p','Recompensas por partido: 100 monedas, hasta 200 por goles, 250 por ganar o 100 por empatar. Objetivos con recompensas fijas.'));}
   else{const l=manager.state[mode]!;const div=manager.division(mode),rows=manager.table(mode,div),rank=rows.findIndex(x=>x.team===l.team)+1,row=rows[rank-1];area.append(heading(l.region+' · División '+(div+1)),el('p','Puesto '+rank+'/'+rows.length+' · '+row.points+' puntos · '+row.played+'/'+(rows.length-1)*2+' partidos'));
    if(l.divisions.length===2)area.append(el('p','Los dos primeros de la segunda división ascienden y los dos últimos de la primera descienden al finalizar la temporada.'));
    if(mode==='career')area.append(heading('Objetivos de la directiva'),el('p','Terminar entre los '+Math.ceil(rows.length/2)+' primeros: 4.000 créditos. Campeón: 5.000 adicionales. Nueva temporada: 3.000. Cada partido aporta presupuesto y experiencia a los jugadores que participan.'));
   }
   if(next){area.append(heading(mode==='ultimate'?'Siguiente desafío':'Jornada '+next.round),el('p',(mode==='ultimate'?manager.state.ultimate!.teamName:name(next.team))+' — '+name(next.opponent)+(mode==='ultimate'?'':next.home?' · Local':' · Visitante')),el('p','Formato: '+format+' · Duración y dificultad de tus ajustes.'),btn('Jugar partido',()=>{close();play();},true));}
   else if(mode!=='ultimate'){area.append(heading('Temporada finalizada'),el('p','Consulta la clasificación final y empieza la siguiente temporada para aplicar los ascensos, descensos y premios.'),btn('Iniciar nueva temporada',()=>{if(manager.advanceSeason(mode)){tier=manager.division(mode);notify('Nueva temporada iniciada.');}},true));}
  }else if(tab==='table'&&mode!=='ultimate'){
   const l=manager.state[mode]!,choices=box('management-tabs');l.divisions.forEach((_,i)=>choices.append(btn('División '+(i+1),()=>{tier=i;render();},i===tier)));area.append(choices);
   const rows=manager.table(mode,tier);const wrap=box('management-table-wrap');wrap.append(table(['#','Equipo','PJ','G','E','P','GF','GC','DG','Pts'],rows.map((r,i)=>[String(i+1),name(r.team),String(r.played),String(r.won),String(r.drawn),String(r.lost),String(r.gf),String(r.ga),String(r.gf-r.ga),String(r.points)]),name(l.team)));area.append(wrap);
  }else if(tab==='fixtures'&&mode!=='ultimate'){
   const l=manager.state[mode]!,choices=box('management-tabs');l.divisions.forEach((_,i)=>choices.append(btn('División '+(i+1),()=>{tier=i;render();},i===tier)));area.append(choices);
   const rows=l.rounds[tier]??[];const next=manager.next(mode);rows.forEach((round,i)=>{const details=el('details');details.open=i===0||i===((next?.round??1)-1);details.append(el('summary','Jornada '+(i+1)+' · '+round.filter(f=>f.score).length+'/'+round.length+' resultados'));for(const f of round){const own=f.home===l.team||f.away===l.team;const row=el('p',name(f.home)+' '+(f.score?f.score.join(' — '):'vs')+' '+name(f.away),own?'management-mine':'');details.append(row);}area.append(details);});
  }else if(tab==='squad'&&mode!=='league'){
   const players=manager.squad(mode);let ids=manager.lineup(mode,format);const roles=rolesFor(format);
   area.append(heading('Titulares · '+format),el('p','Media propia del juego, no oficial. Puedes elegir titulares y vender jugadores si conservas una plantilla válida.'));
   const form=box('management-lineup');
   roles.forEach((role,i)=>{const r=el('label',roleLabel[role]+' '+(i+1));const s=el('select');s.setAttribute('aria-label','Titular '+(i+1));for(const p of players.filter(p=>compatible(role,p)))s.append(new Option(p.name+' · '+roleLabel[p.role]+' · '+(p.rating??'—'),p.id));s.value=ids[i]??'';s.addEventListener('change',()=>{const old=ids[i];const other=ids.indexOf(s.value);ids[i]=s.value;if(other>=0&&other!==i){ids[other]=old;for(const [j,select] of Array.from(form.querySelectorAll('select')).entries())select.value=ids[j];}});r.append(s);form.append(r);});area.append(form,btn('Guardar alineación',()=>{if(manager.setLineup(mode,format,ids))notify('Alineación guardada.');else notify('Selecciona titulares válidos sin duplicados.');},true),btn('Alineación automática',()=>{ids=chooseLineup(players,roles).map(p=>p.id);manager.setLineup(mode,format,ids);notify('Alineación automática guardada.');}));
   area.append(heading('Plantilla completa · '+players.length));
   for(const p of players){const row=box('management-player');row.append(el('span',p.name+' · '+roleLabel[p.role]+' · '+(p.rating??'—')+(mode==='career'?' · EXP '+(manager.state.career?.xp[p.id]??0):'')+(ids.includes(p.id)?' · Titular':'')),btn('Vender',()=>{if(!confirm('¿Vender a '+p.name+'?'))return;notify(manager.sell(mode,p.id)?'Jugador vendido.':'No se puede vender: conserva suficientes jugadores por posición.');}));area.append(row);}
  }else if(tab==='market'&&mode!=='league'){
   const search=el('input');search.type='search';search.placeholder='Buscar futbolista o club';search.value=query;search.setAttribute('aria-label','Buscar futbolista o club');
   const controls=box('management-tabs');const doSearch=()=>{query=search.value;page=0;render();};search.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();doSearch();}});controls.append(search,btn('Buscar',doSearch,true));area.append(controls);
   const market=manager.market(mode,query,page);area.append(el('p','Página '+(page+1)+' · '+market.length+' resultados. Precios ficticios en moneda del juego.'));
   for(const p of market){const row=box('management-player');row.append(el('span',p.player.name+' · '+name(p.team)+' · '+roleLabel[p.player.role]+' · '+(p.player.rating??'—')+' · '+money(mode,p.price)),btn('Fichar',()=>notify(manager.buy(mode,p.key)?'Fichaje realizado: '+p.player.name:'No se puede fichar: revisa presupuesto, plantilla o disponibilidad.')));area.append(row);}
   const pages=box('management-tabs');const prev=btn('Anterior',()=>{page=Math.max(0,page-1);render();});prev.disabled=page===0;const next=btn('Siguiente',()=>{page++;render();});next.disabled=market.length<40;pages.append(prev,next);area.append(pages);
  }else if(tab==='challenges'&&mode==='ultimate'){
   for(const c of manager.challenges()){const row=box('management-player');row.append(el('span',c.label+' · '+Math.min(c.progress,c.target)+'/'+c.target+' · '+n(c.reward)+' monedas'));const claim=btn(c.claimed?'Conseguido':'Reclamar',()=>notify(manager.claim(c.id)?'Recompensa añadida.':'Objetivo aún no alcanzado.'));claim.disabled=c.claimed||c.progress<c.target;row.append(claim);area.append(row);}
  }else if(tab==='history'){
   if(mode==='ultimate'){const u=manager.state.ultimate!;if(!u.history.length)area.append(el('p','Todavía no has jugado partidos.'));for(const h of u.history)area.append(el('p',name(u.team)+' '+h.score.join(' — ')+' '+name(h.opponent)));}
   else{const l=manager.state[mode]!;if(!l.history.length)area.append(el('p','Todavía no has terminado ninguna temporada.'));for(const h of l.history)area.append(el('p','Temporada '+h.season+' · División '+(h.division+1)+' · Puesto '+h.position+' · '+h.points+' puntos · Campeón: '+name(h.champion)+' · '+h.movement));if(mode==='career'){area.append(heading('Historial de fichajes'));for(const t of manager.state.career!.transfers)area.append(el('p',t));}}
  }
  body.append(area);
  const foot=box('management-tabs management-footer');foot.append(btn('Volver al menú',close),btn('Nueva partida',()=>{if(!confirm('¿Borrar solo el progreso de '+label[mode]+'?'))return;manager.reset(mode);tab='overview';render();}));body.append(foot);d.scrollTop=scroll;
 };
 if(mode!=='ultimate')tier=Math.max(0,manager.division(mode));render();d.showModal();
}
