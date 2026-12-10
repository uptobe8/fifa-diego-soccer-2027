import 'webrtc-adapter';
type Signal={type:'voice';kind:string;enabled?:boolean;sdp?:string;candidate?:RTCIceCandidateInit;iceServers?:RTCIceServer[]};
type Mode='ptt'|'free';
const stun:RTCIceServer={urls:'stun:stun.cloudflare.com:3478'};
export class MatchVoice {
 private root:HTMLElement;
 private status:HTMLElement;
 private toggle:HTMLButtonElement;
 private talk:HTMLButtonElement;
 private modeBtn:HTMLButtonElement;
 private muteBtn:HTMLButtonElement;
 private panel:HTMLElement;
 private playBtn:HTMLButtonElement;
 private audio:HTMLAudioElement;
 private stream:MediaStream|null=null;
 private remote:MediaStream|null=null;
 private pc:RTCPeerConnection|null=null;
 private context:AudioContext|null=null;
 private gain:GainNode|null=null;
 private source:MediaStreamAudioSourceNode|null=null;
 private localReady=false;
 private peerReady=false;
 private enabling=false;
 private closed=false;
 private epoch=0;
 private mode:Mode='ptt';
 private pressed=false;
 private muted=false;
 private level=.8;
 private ice:RTCIceServer[]|null=null;
 private iceResolve:((servers:RTCIceServer[])=>void)|null=null;
 private iceTimer=0;
 private pending:RTCIceCandidateInit[]=[];
 private negotiating=false;
 private queue=Promise.resolve();
 constructor(private seat:0|1,private send:(msg:Signal)=>boolean){
  const root=document.createElement('section');this.root=root;root.className='match-voice';root.setAttribute('aria-label','Chat de voz privado');
  root.innerHTML='<div class="voice-bar"><button type="button" class="voice-btn" data-voice="toggle" aria-pressed="false">Activar voz</button><button type="button" class="voice-btn voice-talk" data-voice="talk" disabled>Mantén para hablar</button><button type="button" class="voice-btn" data-voice="settings" aria-label="Ajustes de voz" aria-expanded="false">Voz ⚙</button></div><div class="voice-panel" hidden><span data-voice-status role="status">Micrófono apagado</span><button type="button" class="voice-btn" data-voice="mode">Modo: walkie-talkie</button><button type="button" class="voice-btn" data-voice="mute" aria-pressed="false">Silenciar rival</button><label>Volumen de voz <input data-voice="volume" type="range" min="0" max="100" value="80" aria-label="Volumen de voz"></label><button type="button" class="voice-btn" data-voice="play" hidden>Activar escucha</button><small>Solo los dos jugadores de esta sala. No se graba audio.</small></div>';
  this.status=root.querySelector('[data-voice-status]')!;this.toggle=root.querySelector('[data-voice=toggle]')!;this.talk=root.querySelector('[data-voice=talk]')!;this.modeBtn=root.querySelector('[data-voice=mode]')!;this.muteBtn=root.querySelector('[data-voice=mute]')!;this.panel=root.querySelector('.voice-panel')!;this.playBtn=root.querySelector('[data-voice=play]')!;
  this.audio=document.createElement('audio');this.audio.autoplay=true;this.audio.setAttribute('playsinline','');this.audio.hidden=true;root.append(this.audio);
  (document.getElementById('app')??document.body).append(root);
  this.toggle.addEventListener('click',()=>{if(this.localReady||this.enabling)this.disable(true);else void this.enable();});
  root.querySelector<HTMLButtonElement>('[data-voice=settings]')!.addEventListener('click',e=>{this.panel.hidden=!this.panel.hidden;(e.currentTarget as HTMLElement).setAttribute('aria-expanded',String(!this.panel.hidden));});
  this.modeBtn.addEventListener('click',()=>{this.mode=this.mode==='ptt'?'free':'ptt';this.pressed=false;this.sync();});
  this.muteBtn.addEventListener('click',()=>{this.muted=!this.muted;this.sync();});
  root.querySelector<HTMLInputElement>('[data-voice=volume]')!.addEventListener('input',e=>{this.level=Number((e.target as HTMLInputElement).value)/100;this.sync();});
  this.playBtn.addEventListener('click',()=>{void this.playRemote();});
  this.talk.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(this.mode==='ptt'&&this.localReady){this.pressed=true;try{this.talk.setPointerCapture(e.pointerId);}catch{}this.sync();}});
  for(const e of ['pointerup','pointercancel','lostpointercapture'] as const)this.talk.addEventListener(e,()=>this.release());
  this.talk.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();this.pressed=true;this.sync();}});
  this.talk.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();this.release();}});
  this.talk.addEventListener('blur',()=>this.release());
  window.addEventListener('blur',this.background);
  window.addEventListener('pagehide',this.onPageHide);
  document.addEventListener('visibilitychange',this.visibility);
  this.sync();
 }
 private release(){this.pressed=false;this.sync();}
 private background=()=>{this.release();};
 private visibility=()=>{if(document.hidden)this.disable(true);};
 private onPageHide=()=>this.disable(true);
 private message(s:string){this.status.textContent=s;this.toggle.title=s;}
 private sync(){
  const connected=this.pc?.connectionState==='connected';
  const speaking=this.localReady&&this.peerReady&&connected&&(this.mode==='free'||this.pressed)&&!document.hidden;
  for(const t of this.stream?.getAudioTracks()??[])t.enabled=!!speaking;
  this.toggle.textContent=this.enabling?'Cancelar voz':this.localReady?'Apagar voz':'Activar voz';
  this.toggle.setAttribute('aria-pressed',String(this.localReady));this.toggle.classList.toggle('on',this.localReady);
  this.talk.disabled=!this.localReady||!connected||this.mode==='free';
  this.talk.textContent=this.mode==='free'?'Micro abierto':this.pressed&&speaking?'Hablando…':'Mantén para hablar';
  this.talk.classList.toggle('on',!!speaking);
  this.modeBtn.textContent=this.mode==='ptt'?'Modo: walkie-talkie':'Modo: conversación libre';
  this.muteBtn.textContent=this.muted?'Activar sonido rival':'Silenciar rival';this.muteBtn.setAttribute('aria-pressed',String(this.muted));
  const volume=this.muted?0:this.level;
  if(this.gain&&this.context?.state==='running'){this.gain.gain.value=volume;this.audio.muted=true;}
  else{this.audio.muted=this.muted;this.audio.volume=volume;}
 }
 private async enable(){
  if(this.closed||this.enabling||this.localReady)return;
  if(!navigator.mediaDevices?.getUserMedia||!window.RTCPeerConnection){this.message('Este navegador no permite voz.');this.panel.hidden=false;return;}
  const gen=++this.epoch;this.enabling=true;this.message('Solicitando permiso de micrófono…');this.sync();
  // Start audio from the explicit activation gesture, rather than from an unsolicited remote offer.
  try{const C=window.AudioContext??(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(C){this.context=new C();void this.context.resume().catch(()=>{});}}catch{}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({video:false,audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}});
   if(this.closed||gen!==this.epoch){stream.getTracks().forEach(t=>t.stop());return;}
   this.stream=stream;for(const t of stream.getAudioTracks()){t.enabled=false;t.addEventListener('ended',()=>this.disable(true),{once:true});}
   this.enabling=false;this.localReady=true;
   if(!this.send({type:'voice',kind:'ready',enabled:true})){this.disable(false);this.message('Sin conexión con la sala.');return;}
   this.message(this.peerReady?'Conectando voz…':'Esperando a que el rival active la voz.');this.sync();this.startIfReady();
  }catch{if(gen===this.epoch&&!this.closed){this.disable(false);this.message('Micrófono no disponible o permiso denegado.');this.panel.hidden=false;}}
 }
 private async getIce(gen:number):Promise<RTCIceServer[]>{
  if(this.ice)return this.ice;
  return new Promise(resolve=>{
   const finish=(servers:RTCIceServer[])=>{clearTimeout(this.iceTimer);this.iceResolve=null;const list=[stun,...servers];if(gen===this.epoch)this.ice=list;resolve(list);};
   this.iceResolve=finish;this.iceTimer=window.setTimeout(()=>finish([]),6000);
   if(!this.send({type:'voice',kind:'ice-request'}))finish([]);
  });
 }
 private async ensurePC(gen:number):Promise<RTCPeerConnection|null>{
  if(this.pc)return this.pc;
  const servers=await this.getIce(gen);
  if(this.closed||gen!==this.epoch||!this.localReady||!this.peerReady||!this.stream)return null;
  if(this.pc)return this.pc;
  const pc=new RTCPeerConnection({iceServers:servers});this.pc=pc;
  for(const track of this.stream.getAudioTracks())pc.addTrack(track,this.stream);
  pc.onicecandidate=e=>{if(e.candidate&&this.pc===pc)this.send({type:'voice',kind:'candidate',candidate:e.candidate.toJSON()});};
  pc.ontrack=e=>{if(this.pc!==pc)return;this.remote=e.streams[0]??new MediaStream([e.track]);this.audio.srcObject=this.remote;void this.playRemote();};
  pc.onconnectionstatechange=()=>{if(this.pc!==pc)return;if(pc.connectionState==='connected')this.message('Voz conectada');else if(pc.connectionState==='failed'){this.disable(true);this.message('No se pudo conectar la voz. Actívala de nuevo.');this.panel.hidden=false;}else if(pc.connectionState==='disconnected')this.message('Reconectando voz…');this.sync();};
  return pc;
 }
 private startIfReady(){
  if(this.seat!==0||!this.localReady||!this.peerReady||this.negotiating||this.pc)return;
  this.negotiating=true;const gen=this.epoch;
  this.queue=this.queue.then(async()=>{const pc=await this.ensurePC(gen);if(!pc)return;const offer=await pc.createOffer();if(this.pc!==pc)return;await pc.setLocalDescription(offer);if(this.pc===pc)this.send({type:'voice',kind:'offer',sdp:pc.localDescription?.sdp??''});}).catch(()=>{if(gen===this.epoch){this.disable(true);this.message('No se pudo iniciar la voz.');}}).finally(()=>{if(gen===this.epoch)this.negotiating=false;});
 }
 receive(p:Signal){
  if(this.closed)return;
  if(p.kind==='ready'){this.peerReady=p.enabled===true;if(!this.peerReady){if(this.localReady||this.enabling){this.disable(true);this.message('El rival ha apagado la voz.');}else this.dropPeer();}else{if(this.localReady)this.message('Conectando voz…');this.startIfReady();}return;}
  if(p.kind==='ice-config'){this.iceResolve?.(Array.isArray(p.iceServers)?p.iceServers:[]);return;}
  if(!this.localReady||!this.peerReady)return;
  const gen=this.epoch;
  this.queue=this.queue.then(async()=>{
   if(gen!==this.epoch||!this.localReady||!this.peerReady)return;
   if(p.kind==='candidate'&&p.candidate){if(!this.pc?.remoteDescription)this.pending.push(p.candidate);else await this.pc.addIceCandidate(p.candidate);return;}
   if(p.kind==='offer'&&this.seat===1&&typeof p.sdp==='string'){const pc=await this.ensurePC(gen);if(!pc)return;await pc.setRemoteDescription({type:'offer',sdp:p.sdp});for(const c of this.pending.splice(0))await pc.addIceCandidate(c);const a=await pc.createAnswer();await pc.setLocalDescription(a);if(this.pc===pc)this.send({type:'voice',kind:'answer',sdp:pc.localDescription?.sdp??''});}
   if(p.kind==='answer'&&this.seat===0&&this.pc&&typeof p.sdp==='string'){await this.pc.setRemoteDescription({type:'answer',sdp:p.sdp});for(const c of this.pending.splice(0))await this.pc.addIceCandidate(c);}
  }).catch(()=>{if(gen===this.epoch){this.disable(true);this.message('Error de conexión de voz.');}});
 }
 private async playRemote(){
  if(!this.remote||this.closed)return;
  if(this.context){try{await this.context.resume();if(this.context.state==='running'){if(!this.source){this.source=this.context.createMediaStreamSource(this.remote);this.gain=this.context.createGain();this.source.connect(this.gain).connect(this.context.destination);}this.audio.muted=true;this.sync();this.playBtn.hidden=true;return;}}catch{}}
  this.sync();try{await this.audio.play();this.playBtn.hidden=true;}catch{this.playBtn.hidden=false;this.panel.hidden=false;}
 }
 private dropPeer(){this.pc?.close();this.pc=null;this.pending=[];this.negotiating=false;this.remote=null;this.audio.pause();this.audio.srcObject=null;this.source?.disconnect();this.source=null;this.gain?.disconnect();this.gain=null;this.sync();}
 private disable(notify:boolean){const was=this.localReady||this.enabling;this.epoch++;this.localReady=false;this.enabling=false;this.pressed=false;this.iceResolve?.([]);clearTimeout(this.iceTimer);this.ice=null;this.dropPeer();this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;if(this.context){void this.context.close().catch(()=>{});this.context=null;}if(notify&&was)this.send({type:'voice',kind:'ready',enabled:false});this.message('Micrófono apagado');this.sync();}
 disconnected(){this.peerReady=false;this.disable(false);}
 close(){if(this.closed)return;this.disable(true);this.closed=true;window.removeEventListener('blur',this.background);window.removeEventListener('pagehide',this.onPageHide);document.removeEventListener('visibilitychange',this.visibility);this.root.remove();}
}
