import type { CelebrationStyle } from '../sim/celebration';
import type { Settings } from './settings';
export class SpanishNarrator {
 private last=-Infinity;
 private synth:SpeechSynthesis|null=typeof window!=='undefined'&&'speechSynthesis' in window?window.speechSynthesis:null;
 speak(text:string,settings:Settings,priority=false):void{
  if(!settings.narrator||!this.synth||settings.narratorVolume<=0||settings.masterVolume<=0||document.hidden)return;
  const now=performance.now();if(!priority&&(now-this.last<6500||this.synth.speaking))return;
  try{
   if(priority)this.synth.cancel();
   const msg=new SpeechSynthesisUtterance(text);msg.lang='es-ES';
   const voices=this.synth.getVoices();const voice=voices.find(v=>v.lang.toLowerCase()==='es-es'&&v.localService)??voices.find(v=>v.lang.toLowerCase().startsWith('es')&&v.localService)??voices.find(v=>v.lang.toLowerCase()==='es-es')??voices.find(v=>v.lang.toLowerCase().startsWith('es'));
   if(voice)msg.voice=voice;
   msg.rate=1.05;msg.volume=Math.max(0,Math.min(1,settings.narratorVolume*settings.masterVolume));this.last=now;this.synth.speak(msg);
  }catch{}
 }
 stop():void{this.synth?.cancel();this.last=-Infinity;}
}
const styles:Array<[CelebrationStyle,string]>=[['armsUp','Brazos'],['fistPump','Puño'],['cornerRun','Córner'],['huddle','Equipo'],['yes','¡Sí!'],['pointSky','Al cielo'],['applaudFans','Aplausos']];
export class MatchExtras {
 readonly weather:HTMLElement;
 readonly root:HTMLElement;
 private replay:HTMLElement;private celebrations:HTMLElement;private speedBtn:HTMLButtonElement;
 private currentWeather='';
 constructor(app:HTMLElement,stage:HTMLElement,select:(s:CelebrationStyle)=>void,angle:()=>void,speed:()=>string,skip:()=>void){
  this.weather=document.createElement('div');this.weather.className='diego-weather';this.weather.hidden=true;this.weather.setAttribute('aria-hidden','true');stage.append(this.weather);
  const root=document.createElement('div');this.root=root;root.className='diego-extras';root.hidden=true;
  this.replay=document.createElement('div');this.replay.className='diego-extra-row';this.replay.hidden=true;this.replay.setAttribute('aria-label','Controles de repetición');
  this.celebrations=document.createElement('div');this.celebrations.className='diego-extra-row';this.celebrations.hidden=true;this.celebrations.setAttribute('aria-label','Elegir celebración');
  const button=(label:string,action:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.className='diego-extra-btn';b.addEventListener('pointerdown',e=>e.stopPropagation());b.addEventListener('pointerup',e=>e.stopPropagation());b.addEventListener('click',e=>{e.stopPropagation();action();b.blur();});return b;};
  this.replay.append(button('Cambiar ángulo',angle));this.speedBtn=button('Velocidad 1×',()=>{this.speedBtn.textContent='Velocidad '+speed();});this.replay.append(this.speedBtn,button('Saltar',skip));
  for(const [key,label] of styles)this.celebrations.append(button(label,()=>select(key)));
  root.append(this.replay,this.celebrations);app.append(root);
 }
 resetReplay():void{this.speedBtn.textContent='Velocidad 1×';}
 setWeather(value:Settings['weather'],live:boolean,reduceMotion:boolean):void{
  const v=live?value:'clear';const key=v+':'+reduceMotion;if(key===this.currentWeather)return;this.currentWeather=key;this.weather.hidden=v==='clear';this.weather.dataset.weather=v;this.weather.classList.toggle('still',reduceMotion);
 }
 update(replay:boolean,celebration:boolean):void{const visible=replay||celebration;if(this.root.hidden===visible)this.root.hidden=!visible;if(this.replay.hidden===replay)this.replay.hidden=!replay;if(this.celebrations.hidden===celebration)this.celebrations.hidden=!celebration;}
}
