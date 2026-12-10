import type { MatchFormat,TeamId } from '../sim/config';
import { attributesFor,attributeText } from '../sim/attributes';
import type { Match } from '../sim/match';
import { rosterFor,chooseLineup,rolesFor,compatible,roleLabel } from '../sim/rosters';
import type { RosterMember } from '../sim/rosters';
import type { TeamIdentity } from '../sim/teams';
const text=(tag:string,s:string,cls?:string)=>{const e=document.createElement(tag);e.textContent=s;if(cls)e.className=cls;return e;};
const rating=(p:RosterMember)=>p.rating===null?'—':String(p.rating);
const option=(p:RosterMember)=>new Option((p.number??'—')+' · '+p.name+' · '+roleLabel[p.role]+' · '+rating(p),p.id);
function openDialog(title:string):{dialog:HTMLDialogElement;body:HTMLElement;close:()=>void}{
 const d=document.createElement('dialog');d.className='online-room roster-room';
 const body=document.createElement('div');body.className='online-inner roster-inner';body.append(text('h2',title));
 d.append(body);document.body.append(d);
 const close=()=>{d.close();d.remove();};d.addEventListener('cancel',e=>{e.preventDefault();close();});
 d.showModal();return {dialog:d,body,close};
}
export function editLineup(team:TeamIdentity,format:MatchFormat,preferred:string[],save:(ids:string[])=>void,customRoles?:ReturnType<typeof rolesFor>):void{
 const r=rosterFor(team.short);if(!r)return;
 const {body,close}=openDialog('Alineación · '+team.name);
 body.append(text('p','Plantilla masculina · '+(r.season||'Última convocatoria disponible')+' · Media de participación y atributos estimados propios del juego (no son estadísticas de habilidad oficiales).'));
 const roles=customRoles??rolesFor(format);let lineup=chooseLineup(r.players,roles,preferred);
 const list=document.createElement('div');list.className='roster-list';body.append(list);
 const render=()=>{
  list.replaceChildren();const active=new Set(lineup.map(p=>p.id));
  roles.forEach((role,i)=>{
   const row=document.createElement('label');row.className='roster-row';
   row.append(text('b',roleLabel[role]+' '+(i+1)));
   const select=document.createElement('select');
   const choices=r.players.filter(p=>compatible(role,p)&&(!active.has(p.id)||p.id===lineup[i].id));
   for(const p of choices)select.add(option(p));
   select.value=lineup[i].id;select.setAttribute('aria-label','Titular '+(i+1)+' '+roleLabel[role]);
   select.addEventListener('change',()=>{const p=r.players.find(p=>p.id===select.value);if(p){lineup[i]=p;render();}});
   row.append(select,text('b',rating(lineup[i]),'roster-rating'));const a=text('small',attributeText(attributesFor(lineup[i].id,lineup[i].rating,lineup[i].role)),'roster-attributes');row.append(a);list.append(row);
  });
  const bench=text('div','Suplentes disponibles: '+r.players.filter(p=>!active.has(p.id)).length);list.append(bench);
 };
 render();
 const actions=document.createElement('div');actions.className='row end roster-actions';
 const cancel=text('button','Cancelar','btn'),auto=text('button','Automática','btn'),ok=text('button','Guardar alineación','btn primary');
 cancel.addEventListener('click',close);auto.addEventListener('click',()=>{lineup=chooseLineup(r.players,roles);render();});
 ok.addEventListener('click',()=>{save(lineup.map(p=>p.id));close();});
 actions.append(cancel,auto,ok);body.append(actions);
}
export function editSubstitutions(m:Match,team:TeamId,name:string,submit:(slot:number,incoming:string)=>boolean):void{
 const {body,close}=openDialog('Cambios · '+name);
 const status=text('p','');body.append(status);const list=document.createElement('div');list.className='roster-list';body.append(list);
 const render=()=>{
  list.replaceChildren();status.textContent='Cambios: '+m.substitutions[team]+'/5 · Se aplican con el balón parado.';
  const bench=m.bench(team);
  for(const p of m.world.players.filter(p=>p.team===team)){
   const row=document.createElement('div');row.className='roster-row';row.append(text('span',p.number+' '+p.name+' · '+roleLabel[p.role]));
   const q=m.pendingSubstitutions.find(q=>q.slot===p.id);
   if(p.sentOff){row.append(text('span','Expulsado'));list.append(row);continue;}
   if(q){row.append(text('span','Cambio programado'));list.append(row);continue;}
   const select=document.createElement('select');select.add(new Option('Elegir suplente',''));
   for(const a of bench.filter(a=>compatible(p.role,a)))select.add(option(a));
   const btn=text('button','Cambiar','btn');btn.addEventListener('click',()=>{if(select.value&&submit(p.id,select.value)){render();}else status.textContent='No se puede realizar este cambio.';});
   row.append(select,btn);list.append(row);
  }
 };
 render();const back=text('button','Volver al partido','btn primary');back.addEventListener('click',close);body.append(back);
}
