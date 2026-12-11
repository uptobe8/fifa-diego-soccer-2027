// Private two-seat WebSocket relay. No accounts or persistent personal data.
// The host simulates the original football engine; the guest sends only controls.
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const codePattern=/^[A-HJ-NP-Z2-9]{8}$/;
const tokenPattern=/^[a-f0-9]{32}$/;
const teamPattern=/^[A-Z0-9]{2,6}$/;
const lifetime=2*60*60*1000;
const allowed=new Set(['https://uptobe8.github.io','http://localhost:5173','http://127.0.0.1:8765']);
export default {
 async fetch(req,env){
  const u=new URL(req.url);
  if(u.pathname==='/health')return json({ok:true,protocol:1,mode:'private-rooms',voice:true,spectators:true});
  const origin=req.headers.get('Origin');
  if(origin&&!allowed.has(origin))return json({error:'Origen no autorizado'},403);
  const m=u.pathname.match(/^\/room\/([A-Z2-9]{8})$/);
  if(!m||!codePattern.test(m[1]))return json({error:'Sala no válida'},404);
  if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return json({error:'WebSocket requerido'},426);
  const token=u.searchParams.get('token'),seat=u.searchParams.get('seat');
  if(!tokenPattern.test(token||'')||!['host','guest','spectator'].includes(seat))return json({error:'Credenciales no válidas'},400);
  return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(req);
 }
};
export class Room {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.rate=new Map();this.room=null;ctx.blockConcurrencyWhile(async()=>{this.room=await ctx.storage.get('room')||null;});}
 sockets(){return this.ctx.getWebSockets();}
 seat(ws){return ws.deserializeAttachment()?.seat;}
 connected(seat){return this.sockets().some(w=>this.seat(w)===seat);}
 send(ws,o){try{ws.send(JSON.stringify(o));}catch{}}
 broadcast(o){for(const w of this.sockets())this.send(w,o);}
 lobby(){const r=this.room;return {type:'lobby',started:r.started,config:r.config,teams:r.teams,ready:r.ready,connected:[this.connected(0),this.connected(1)]};}
 async save(){await this.ctx.storage.put('room',this.room);}
 async fetch(req){
  const u=new URL(req.url),i=u.searchParams.get('seat')==='host'?0:u.searchParams.get('seat')==='spectator'?2:1,token=u.searchParams.get('token');
  if(this.room&&Date.now()>this.room.expires){for(const w of this.sockets())w.close(4000,'Sala caducada');this.room=null;await this.ctx.storage.deleteAll();}
  if(!this.room){
   if(i!==0)return json({error:'Sala inexistente'},404);
   this.room={tokens:[token,null],teams:['CATM','CRMA'],ready:[false,false],started:false,config:null,expires:Date.now()+lifetime};
   await this.save();await this.ctx.storage.setAlarm(this.room.expires);
  }
  const r=this.room;
  if(i===2){
   const invite=u.searchParams.get('invite');if(!r.spectatorKey||invite!==r.spectatorKey)return json({error:'Invitación no válida'},403);
   if(this.sockets().filter(w=>this.seat(w)===2).length>=4)return json({error:'Aforo de espectadores completo'},409);
   const pair=new WebSocketPair(),client=pair[0],server=pair[1];server.serializeAttachment({seat:2,token,invite});this.ctx.acceptWebSocket(server);this.send(server,{type:'welcome',seat:2});this.send(server,this.lobby());return new Response(null,{status:101,webSocket:client});
  }
  if(r.tokens[i]&&r.tokens[i]!==token)return json({error:'Sala ocupada'},409);
  if(!r.tokens[i]){if(i===0||r.started)return json({error:'Sala ocupada'},409);r.tokens[i]=token;await this.save();}
  if(r.voiceReady?.[i]){r.voiceReady[i]=false;await this.save();for(const w of this.sockets())if(this.seat(w)<2&&this.seat(w)!==i)this.send(w,{type:'voice',kind:'ready',enabled:false});}
  for(const w of this.sockets())if(this.seat(w)===i)w.close(4001,'Conexión reemplazada');
  const pair=new WebSocketPair(),client=pair[0],server=pair[1];
  server.serializeAttachment({seat:i,token});this.ctx.acceptWebSocket(server);
  this.send(server,{type:'welcome',seat:i});this.broadcast(this.lobby());
  return new Response(null,{status:101,webSocket:client});
 }
 async webSocketMessage(ws,raw){
  const i=this.seat(ws),r=this.room;
  if(i===2){if(!r||!r.spectatorKey||ws.deserializeAttachment()?.invite!==r.spectatorKey){ws.close(1008,'Invitación revocada');return;}if(typeof raw==='string'&&raw.length<128){try{if(JSON.parse(raw).type==='leave')ws.close(1000,'Salir');}catch{}}return;}
  if(!r||(i!==0&&i!==1)||ws.deserializeAttachment()?.token!==r.tokens[i]||typeof raw!=='string'||raw.length>48000){ws.close(1008,'Mensaje inválido');return;}
  const now=Date.now(),rate=this.rate.get(ws)||{t:now,n:0};
  if(now-rate.t>1000){rate.t=now;rate.n=0;}if(++rate.n>100){ws.close(1008,'Exceso de mensajes');return;}this.rate.set(ws,rate);
  let p;try{p=JSON.parse(raw);}catch{return;}if(!p||typeof p.type!=='string')return;
  if(p.type==='spectator-invite'&&i===0){if(!r.spectatorKey){r.spectatorKey=Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');await this.save();}this.send(ws,{type:'spectator-invite',key:r.spectatorKey});return;}
  if(p.type==='spectator-revoke'&&i===0){r.spectatorKey=null;await this.save();for(const w of this.sockets())if(this.seat(w)===2){this.send(w,{type:'ended',reason:'El anfitrión ha revocado la invitación de espectador.'});w.close(4003,'Invitación revocada');}this.send(ws,{type:'spectator-revoked'});return;}
  if(p.type==='select'&&!r.started&&teamPattern.test(p.team||'')){
   r.teams[i]=p.team;r.ready[i]=false;await this.save();this.broadcast(this.lobby());return;
  }
  if(p.type==='ready'&&!r.started){r.ready[i]=p.ready===true;await this.save();this.broadcast(this.lobby());return;}
  if(p.type==='start'&&i===0&&!r.started&&r.ready.every(Boolean)&&this.connected(0)&&this.connected(1)){
   const f=p.format,d=p.duration;
   if(!['3v3','5v5','11v11'].includes(f)||![180,300,480,600,900].includes(d))return;
   r.config={format:f,duration:d,seed:crypto.getRandomValues(new Uint32Array(1))[0],teams:[...r.teams]};r.started=true;await this.save();this.broadcast({type:'start',config:r.config});return;
  }
  if(p.type==='leave'){r.tokens[i]=null;r.ready[i]=false;await this.save();this.broadcast({type:'ended',reason:'El otro jugador ha abandonado el partido.'});ws.close(1000,'Salir');return;}
  if(!r.started)return;
  if(p.type==='voice'){
   r.voiceReady??=[false,false];
   const relay=msg=>{for(const other of this.sockets())if(this.seat(other)<2&&this.seat(other)!==i)this.send(other,msg);};
   if(p.kind==='ready'&&typeof p.enabled==='boolean'){
    if(r.voiceReady[i]!==p.enabled){r.voiceReady[i]=p.enabled;await this.save();}
    relay({type:'voice',kind:'ready',enabled:p.enabled});return;
   }
   if(!r.voiceReady.every(Boolean)||!this.connected(0)||!this.connected(1))return;
   if(p.kind==='ice-request'){
    // Credentials are issued only to authenticated, consenting seats. No permanent key leaves the Worker.
    r.turnIssued??=[0,0];if(r.turnIssued[i]>=2){this.send(ws,{type:'voice',kind:'ice-config',iceServers:[]});return;}
    r.turnIssued[i]++;await this.save();
    try{
     const key=JSON.parse(this.env?.VOICE_TURN_KEY||'null');
     if(!key?.uid||!key?.secret)throw Error('TURN unavailable');
     const res=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(key.uid)+'/credentials/generate-ice-servers',{method:'POST',headers:{Authorization:'Bearer '+key.secret,'Content-Type':'application/json'},body:JSON.stringify({ttl:7200})});
     if(!res.ok)throw Error('TURN error');
     const data=await res.json();
     this.send(ws,{type:'voice',kind:'ice-config',iceServers:Array.isArray(data.iceServers)?data.iceServers:[]});
    }catch{this.send(ws,{type:'voice',kind:'ice-config',iceServers:[]});}
    return;
   }
   if((p.kind==='offer'&&i===0||p.kind==='answer'&&i===1)&&typeof p.sdp==='string'&&p.sdp.length<=16000&&p.sdp.startsWith('v=0')){relay({type:'voice',kind:p.kind,sdp:p.sdp});return;}
   if(p.kind==='candidate'&&p.candidate&&typeof p.candidate.candidate==='string'&&p.candidate.candidate.length<=2048){const c=p.candidate;relay({type:'voice',kind:'candidate',candidate:{candidate:c.candidate,sdpMid:typeof c.sdpMid==='string'?c.sdpMid.slice(0,40):null,sdpMLineIndex:Number.isInteger(c.sdpMLineIndex)?c.sdpMLineIndex:null,usernameFragment:typeof c.usernameFragment==='string'?c.usernameFragment.slice(0,256):undefined}});}
   return;
  }
  // Only the guest can submit remote controls. Only the host can send match state or events.
  if((i===1&&p.type==='input')||(i===0&&['snapshot','event','pause'].includes(p.type))){
   for(const w of this.sockets())if(i===0?this.seat(w)!==0:this.seat(w)===0)this.send(w,p);
  }
 }
 async clearVoice(ws){const i=this.seat(ws);if((i!==0&&i!==1)||!this.room?.voiceReady?.[i])return;if(this.sockets().some(other=>other!==ws&&this.seat(other)===i))return;this.room.voiceReady[i]=false;await this.save();for(const other of this.sockets())if(other!==ws&&this.seat(other)<2&&this.seat(other)!==i)this.send(other,{type:'voice',kind:'ready',enabled:false});}
 async webSocketClose(ws){this.rate.delete(ws);if(this.seat(ws)===2)return;await this.clearVoice(ws);try{ws.close(1000,'Cerrado');}catch{};if(this.room)this.broadcast(this.lobby());}
 async webSocketError(ws){this.rate.delete(ws);if(this.seat(ws)===2)return;await this.clearVoice(ws);try{ws.close(1011,'Conexión perdida');}catch{};if(this.room)this.broadcast(this.lobby());}
 async alarm(){for(const w of this.sockets())w.close(4000,'Sala caducada');this.room=null;await this.ctx.storage.deleteAll();}
}
