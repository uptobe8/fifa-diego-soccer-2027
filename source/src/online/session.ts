import { ALL_TEAMS } from '../sim/nations';
import { MatchVoice } from './voice';
import type { CelebrationStyle } from '../sim/celebration';
import { emptyInput, consumeEdges, type InputFrame } from '../sim/human';
import { safeInput, mergeInput, type OnlineConfig, type Snapshot } from './protocol';
const endpoint='wss://diego-fifa-cup-online.uptobe-media-tools.workers.dev';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>alphabet[v%alphabet.length]).join('');
const newToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
interface Lobby {type:'lobby';started:boolean;config:OnlineConfig|null;teams:[string,string];ready:[boolean,boolean];connected:[boolean,boolean]}
export class OnlineSession {
 seat:0|1=0; spectator=false;private invite='';private spectatorKey='';private watchBar:HTMLElement|null=null;code='';connected=false;peer=false;started=false;remotePaused=false;remoteInput=emptyInput();lastInput=0;
 latest:Snapshot|null=null;private events:Snapshot['events']=[];private ws:WebSocket|null=null;private token=newToken();private closed=false;
 private voice:MatchVoice|null=null;
 private retry=0;private retries=0;private dialog:HTMLDialogElement|null=null;private lobby:Lobby|null=null;private timer=0;
 private team:string;private status:HTMLParagraphElement|null=null;private sentAt=0;private startedCallback=false;
 constructor(team:string,private onStart:(c:OnlineConfig)=>void,private onEnd:(message:string)=>void,private onCelebration?:(style:CelebrationStyle)=>void){this.team=team;}
 open(invite=''):void{
  const d=document.createElement('dialog');this.dialog=d;d.className='online-room';d.innerHTML='<div class="online-inner"><h2>Multijugador online</h2><p class="online-status" role="status">Crea una sala o introduce el código de tu amigo.</p><div class="online-entry"><button type="button" class="btn primary" data-online="create">Crear partido</button><label>Código de sala<input data-online-code maxlength="8" autocomplete="off" autocapitalize="characters" placeholder="XXXXXXXX"></label><button type="button" class="btn" data-online="join">Unirse al partido</button><label>Invitación de espectador<input data-online-watch maxlength="41" autocomplete="off" placeholder="Código de espectador"></label><button type="button" class="btn" data-online="watch">Ver partido</button></div><div class="online-lobby" hidden><div class="online-code"></div><button class="btn" data-online="copy">Copiar enlace de invitación</button><button class="btn" data-online="inviteWatch">Invitar espectador</button><input data-online-watch-link readonly hidden aria-label="Enlace de espectador"><label>Tu equipo<select data-online-team></select></label><p class="online-teams"></p><label>Formato<select data-online-format><option value="11v11">11 contra 11</option><option value="5v5">5 contra 5</option><option value="3v3">3 contra 3</option></select></label><label>Duración<select data-online-minutes><option value="180">3 min</option><option value="300" selected>5 min</option><option value="480">8 min</option><option value="600">10 min</option><option value="900">15 min</option></select></label><button class="btn" data-online="ready">Estoy listo</button><button class="btn primary" data-online="start" disabled>Iniciar partido</button></div><button class="btn" data-online="cancel">Volver</button></div>';
  this.status=d.querySelector('.online-status');const select=d.querySelector<HTMLSelectElement>('[data-online-team]')!;
  for(const t of ALL_TEAMS){const o=document.createElement('option');o.value=t.short;o.textContent=t.name;select.append(o);}select.value=this.team;
  select.addEventListener('change',()=>{this.team=select.value;this.send({type:'select',team:this.team});});
  d.addEventListener('cancel',e=>{e.preventDefault();this.close();});
  d.addEventListener('click',e=>{const a=(e.target as Element).closest<HTMLElement>('[data-online]')?.dataset.online;
   if(a==='create'){this.spectator=false;this.invite='';this.connect(newCode(),0);}
   if(a==='join'){const code=d.querySelector<HTMLInputElement>('[data-online-code]')!.value.trim().toUpperCase();if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code)){this.message('Introduce un código válido de 8 caracteres.');return;}this.spectator=false;this.invite='';this.connect(code,1);}
   if(a==='watch'){const v=d.querySelector<HTMLInputElement>('[data-online-watch]')!.value.trim();const match=/^([A-HJ-NP-Z2-9]{8})\.([a-f0-9]{32})$/.exec(v);if(!match){this.message('Introduce la invitación completa de espectador.');return;}this.spectator=true;this.invite=match[2];this.connect(match[1],1);}
   if(a==='inviteWatch')this.send({type:'spectator-invite'});
   if(a==='cancel')this.close();
   if(a==='ready')this.send({type:'ready',ready:!this.lobby?.ready[this.seat]});
   if(a==='start')this.send({type:'start',format:d.querySelector<HTMLSelectElement>('[data-online-format]')!.value,duration:Number(d.querySelector<HTMLSelectElement>('[data-online-minutes]')!.value)});
   if(a==='copy'){const url=new URL(location.href);url.search='';url.searchParams.set('sala',this.code);if(navigator.clipboard)void navigator.clipboard.writeText(url.href).then(()=>this.message('Enlace copiado.')).catch(()=>prompt('Copia este enlace:',url.href));else prompt('Copia este enlace:',url.href);}
  });
  document.body.append(d);d.showModal();if(invite)d.querySelector<HTMLInputElement>('[data-online-code]')!.value=invite;const watch=new URLSearchParams(location.search).get('ver');if(watch)d.querySelector<HTMLInputElement>('[data-online-watch]')!.value=watch;
 }
 private message(s:string):void{if(this.status)this.status.textContent=s;}
 private connect(code:string,seat:0|1):void{if(this.ws)return;this.code=code;this.seat=seat;this.message('Conectando con la sala…');this.dialog?.querySelectorAll<HTMLButtonElement>('.online-entry button').forEach(b=>b.disabled=true);this.openSocket();}
 private openSocket():void{
  if(this.closed)return;const url=endpoint+'/room/'+this.code+'?seat='+(this.spectator?'spectator':this.seat===0?'host':'guest')+'&token='+this.token+(this.spectator?'&invite='+this.invite:'');
  const w=new WebSocket(url);this.ws=w;
  w.addEventListener('open',()=>{this.connected=true;this.retries=0;});
  w.addEventListener('message',e=>{let p;try{p=JSON.parse(e.data);}catch{return;}
   if(p.type==='welcome'){this.connected=true;if(!this.started&&!this.spectator)this.send({type:'select',team:this.team});}
   if(p.type==='lobby'){this.lobby=p;this.peer=this.spectator?!!p.connected[0]:!!p.connected[1-this.seat];if(!this.peer)this.voice?.disconnected();if(p.started&&p.config&&!this.startedCallback)this.begin(p.config);this.renderLobby();}
   if(p.type==='start')this.begin(p.config);
   if(p.type==='input'&&this.seat===0){if(typeof p.celebration==='string')this.onCelebration?.(p.celebration);else{this.remoteInput=mergeInput(this.remoteInput,safeInput(p.input));this.lastInput=performance.now();}}
   if(p.type==='snapshot'&&this.seat===1){if(!this.latest||p.time>=this.latest.time){this.events.push(...(Array.isArray(p.events)?p.events:[]));this.latest=p;}}
   if(p.type==='spectator-invite'&&this.seat===0&&!this.spectator){this.spectatorKey=p.key;this.showWatchLink();}
   if(p.type==='spectator-revoked'){this.spectatorKey='';this.showWatchLink();}
   if(p.type==='voice'&&!this.spectator)this.voice?.receive(p);
   if(p.type==='pause')this.remotePaused=p.paused===true;
   if(p.type==='ended'){this.close(false);this.onEnd(String(p.reason||'Partido finalizado.'));}
  });
  w.addEventListener('close',e=>{if(this.ws!==w)return;this.ws=null;this.connected=false;this.peer=false;this.remoteInput=emptyInput();this.voice?.disconnected();if(this.closed)return;
   if(this.spectator&&(e.code===4003||e.code===4000||this.started)){this.close(false);this.onEnd('La invitación de espectador ha caducado o se ha revocado.');return;}
   if(!this.started&&!this.lobby){this.message('No se pudo acceder: sala inexistente, ocupada o sin conexión.');this.dialog?.querySelectorAll<HTMLButtonElement>('.online-entry button').forEach(b=>b.disabled=false);return;}
   if(++this.retries<=12){this.message('Reconectando…');this.retry=window.setTimeout(()=>this.openSocket(),2000);}else{this.close(false);this.onEnd('No se ha podido recuperar la conexión.');}
  });
  this.timer=window.setTimeout(()=>{if(w.readyState===WebSocket.CONNECTING)w.close();},10000);
 }
 private renderLobby():void{
  const d=this.dialog,p=this.lobby;if(!d||!p||this.started)return;
  if(this.spectator){d.querySelector<HTMLElement>('.online-entry')!.hidden=true;this.message('Espectador autorizado. Esperando el inicio del partido…');return;}
  d.querySelector<HTMLElement>('.online-entry')!.hidden=true;d.querySelector<HTMLElement>('.online-lobby')!.hidden=false;
  d.querySelector('.online-code')!.textContent='Sala: '+this.code;
  const name=(code:string)=>ALL_TEAMS.find(t=>t.short===code)?.name||code;
  d.querySelector('.online-teams')!.textContent=name(p.teams[0])+' · '+name(p.teams[1]);
  d.querySelector<HTMLButtonElement>('[data-online=ready]')!.textContent=p.ready[this.seat]?'Cancelar listo':'Estoy listo';
  d.querySelector<HTMLButtonElement>('[data-online=inviteWatch]')!.hidden=this.seat!==0;
  const start=d.querySelector<HTMLButtonElement>('[data-online=start]')!;start.hidden=this.seat!==0;start.disabled=!p.ready.every(Boolean)||!p.connected.every(Boolean);
  for(const k of ['format','minutes'])d.querySelector<HTMLElement>('[data-online-'+k+']')!.parentElement!.hidden=this.seat!==0;
  this.message(this.peer?(p.ready.every(Boolean)?'Los dos jugadores están listos.':'Rival conectado. Elegid equipo y pulsad Estoy listo.'):'Esperando al segundo jugador…');
 }
 private begin(c:OnlineConfig):void{if(this.startedCallback||this.closed)return;this.startedCallback=true;this.started=true;this.dialog?.close();this.dialog?.remove();this.dialog=null;this.status=null;this.onStart(c);if(!this.spectator)this.voice=new MatchVoice(this.seat,msg=>this.send(msg));this.createWatchBar();}
 private watchLink():string{const url=new URL(location.href);url.search='';url.searchParams.set('ver',this.code+'.'+this.spectatorKey);return url.href;}
 private showWatchLink():void{const value=this.spectatorKey?this.watchLink():'';const field=this.dialog?.querySelector<HTMLInputElement>('[data-online-watch-link]');if(field){field.hidden=!value;field.value=value;if(value){field.select();this.message('Comparte este enlace solo con la persona invitada.');}}const live=this.watchBar?.querySelector<HTMLInputElement>('input');if(live){live.hidden=!value;live.value=value;if(value){live.select();void navigator.clipboard?.writeText(value).catch(()=>{});}}}
 private createWatchBar():void{if(!this.spectator&&this.seat!==0)return;const bar=document.createElement('div');bar.className='spectator-bar';this.watchBar=bar;const button=(text:string,action:()=>void)=>{const b=document.createElement('button');b.type='button';b.className='voice-btn';b.textContent=text;b.addEventListener('click',action);bar.append(b);};if(this.spectator){button('Salir de espectador',()=>{this.close();this.onEnd('Has salido del partido.');});}else{button('Invitar espectador',()=>this.send({type:'spectator-invite'}));button('Revocar',()=>this.send({type:'spectator-revoke'}));const field=document.createElement('input');field.readOnly=true;field.hidden=true;field.setAttribute('aria-label','Enlace de espectador');field.addEventListener('click',()=>field.select());bar.append(field);} (document.getElementById('app')??document.body).append(bar);}
 send(o:object):boolean{if(this.spectator&&(o as {type?:string}).type!=='leave')return false;const w=this.ws;if(w?.readyState!==WebSocket.OPEN||w.bufferedAmount>128000)return false;w.send(JSON.stringify(o));return true;}
 sendInput(f:InputFrame):void{const now=performance.now();const edge=!!f.technique||Object.values(f.buttons).some(b=>b.pressed||b.released);if(now-this.sentAt<33&&!edge)return;if(this.send({type:'input',input:f})){this.sentAt=now;consumeEdges(f);}}
 consumeRemote():void{consumeEdges(this.remoteInput);}
 readRemote():InputFrame{if(performance.now()-this.lastInput>500)this.remoteInput=emptyInput();return this.remoteInput;}
 takeSnapshot():Snapshot|null{const s=this.latest;if(!s)return null;this.latest=null;s.events=this.events.splice(0);return s;}
 stopVoice():void{this.voice?.close();this.voice=null;}
 close(notify=true):void{if(this.closed)return;this.stopVoice();this.watchBar?.remove();this.watchBar=null;this.closed=true;if(notify)this.send({type:'leave'});clearTimeout(this.retry);clearTimeout(this.timer);this.ws?.close();this.ws=null;this.connected=false;this.dialog?.close();this.dialog?.remove();this.dialog=null;}
 get active():boolean{return !this.closed;}
}
