import {drills,tacticalChoices,tacticalFormation,sanitizeTactics,type TacticalPlan,type DrillType,type IndividualRow} from '../sim/development';
import type {MatchFormat} from '../sim/config';
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='',cls=''):HTMLElementTagNameMap[K]=>{const a=document.createElement(tag);a.textContent=text;if(cls)a.className=cls;return a;};
const button=(text:string,action:()=>void,primary=false)=>{const a=el('button',text,'btn'+(primary?' primary':''));a.type='button';a.addEventListener('click',action);return a;};
function dialog(title:string){const d=el('dialog','','online-room management-room development-room'),body=el('div','','management-inner');d.setAttribute('aria-label',title);body.append(el('h2',title));d.append(body);document.body.append(d);const close=()=>{d.close();d.remove();};d.addEventListener('cancel',e=>{e.preventDefault();close();});d.showModal();return {d,body,close};}
export function openTraining(start:(type:DrillType|null)=>void){const {body,close}=dialog('Entrenamiento avanzado');body.append(el('p','Practica en el campo con controles normales. Cada ejercicio tiene un objetivo medible.'));for(const [type,info] of Object.entries(drills)){const row=el('div','','management-player');const desc=el('div');desc.append(el('strong',info.name),el('p',info.description));row.append(desc,button('Entrenar',()=>{close();start(type as DrillType);},true));body.append(row);}body.append(button('Entrenamiento libre',()=>{close();start(null);}),button('Volver',close));}
export function openTacticalDialog(format:MatchFormat,value:TacticalPlan,apply:(v:TacticalPlan)=>void,live=false){
 const {body,close}=dialog('Tácticas personalizadas');let plan=sanitizeTactics(value);
 body.append(el('p',live?'Los ajustes se aplican al reanudar. Las posiciones cambian sin sustituir jugadores.':'Configura tu equipo antes del partido. Las instrucciones modifican las decisiones de los compañeros controlados por la IA.'));
 const field=el('div','','tactic-field');const paint=()=>{field.replaceChildren();for(const s of tacticalFormation(format,plan.formation).slots){const dot=el('span',s.role==='GK'?'P':s.role==='DEF'?'D':s.role==='MID'?'M':'A');dot.style.left=(50+s.fz*43)+'%';dot.style.top=(50-s.fx*43)+'%';field.append(dot);}};
 const select=(title:string,key:keyof TacticalPlan,options:Array<[string,string]>)=>{const row=el('label',title);const s=el('select');s.setAttribute('aria-label',title);for(const [v,l] of options)s.add(new Option(l,v));s.value=plan[key];s.addEventListener('change',()=>{plan=sanitizeTactics({...plan,[key]:s.value});paint();});row.append(s);body.append(row);};
 select('Formación','formation',[['default','Original del juego'],...tacticalChoices(format).map(f=>[f.name,f.name] as [string,string])]);
 body.append(field);
 select('Presión','press',[['balanced','Equilibrada'],['low','Bloque bajo'],['high','Presión alta']]);
 select('Marcaje','marking',[['balanced','Equilibrado'],['tight','Cercano'],['loose','Con espacio']]);
 select('Ataque','attack',[['balanced','Equilibrado'],['possession','Posesión'],['direct','Ataque directo'],['wide','Por bandas']]);paint();
 body.append(button('Guardar tácticas',()=>{apply(plan);close();},true),button('Cancelar',close));
}
export function openIndividualStats(rows:IndividualRow[],names:[string,string]){
 const {body,close}=dialog('Estadísticas individuales');
 body.append(el('p','Nota de rendimiento del partido (1–10), calculada a partir de las acciones registradas. No es la media de plantilla.'));
 const tabs=el('div','','management-tabs'),area=el('div','','management-table-wrap');let team:0|1=0;
 const buttons=[button(names[0],()=>{team=0;render();}),button(names[1],()=>{team=1;render();})];
 const render=()=>{buttons.forEach((b,i)=>b.classList.toggle('on',i===team));area.replaceChildren();const t=el('table','','management-table individual-table');const tr=t.createTHead().insertRow();for(const x of ['Dorsal','Futbolista','Nota','Goles','Asist.','Pases','Complet.','Tiros','A puerta','Paradas','Entradas','Faltas','Autogol'])tr.append(el('th',x));const rowsTeam=rows.filter(r=>r.team===team).sort((a,b)=>b.rating-a.rating||a.number-b.number);const tb=t.createTBody();for(const r of rowsTeam){const row=tb.insertRow();for(const x of [r.number,r.name,r.rating.toFixed(1),r.goals,r.assists,r.passes,r.completed,r.shots,r.onTarget,r.saves,r.tackles,r.fouls,r.ownGoals])row.append(el('td',String(x)));}area.append(t);};
 tabs.append(...buttons);body.append(tabs,area,button('Volver',close,true));render();
}
