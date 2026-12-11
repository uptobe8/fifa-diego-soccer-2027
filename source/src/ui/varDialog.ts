import type {Review} from '../sim/var';
const el=<K extends keyof HTMLElementTagNameMap>(tag:K,text='',cls=''):HTMLElementTagNameMap[K]=>{const a=document.createElement(tag);a.textContent=text;if(cls)a.className=cls;return a;};
export function openVarDialog(reviews:Review[],teams:[string,string]){
 const d=el('dialog','','online-room management-room development-room'),body=el('div','','management-inner');d.setAttribute('aria-label','VAR · Revisión de jugadas');d.append(body);document.body.append(d);
 body.append(el('h2','VAR · Revisión de jugadas'),el('p','Revisión visual de decisiones registradas por el motor. No altera el resultado ni la decisión arbitral. Las posiciones son las del momento de la acción.'));
 const close=()=>{d.close();d.remove();};d.addEventListener('cancel',e=>{e.preventDefault();close();});
 const area=el('div');if(!reviews.length)area.append(el('p','Todavía no hay jugadas revisables.'));
 else{
 const select=el('select');select.setAttribute('aria-label','Jugada');[...reviews].reverse().forEach((r,i)=>select.add(new Option(r.minute+"′ · "+r.decision+' · '+r.name,String(i))));
 const paint=()=>{const r=reviews[reviews.length-1-Number(select.value)];if(!r)return;area.replaceChildren();area.append(el('h3',r.decision),el('p',r.name+' · '+teams[r.team]+' · minuto '+r.minute));
 const f=r.frame,L=Math.max(1,f.length),W=Math.max(1,f.width);const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 640 360');svg.setAttribute('role','img');svg.setAttribute('aria-label','Posiciones registradas en el momento de la jugada');
 const add=(tag:string,attrs:Record<string,string|number>)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));svg.append(node);return node;};
 const x=(v:number)=>20+(v/L+.5)*600,z=(v:number)=>20+(v/W+.5)*320;
 add('rect',{x:20,y:20,width:600,height:320,fill:'#245932',stroke:'#fff'});add('path',{d:'M320 20V340 M20 100H115V260H20 M620 100H525V260H620',fill:'none',stroke:'#ffffffaa'});add('circle',{cx:320,cy:180,r:36,fill:'none',stroke:'#ffffffaa'});
 for(const p of f.players)add('circle',{cx:x(p.x),cy:z(p.z),r:5.6,fill:p.team===0?'#62c9ff':'#ff7777',stroke:'#fff','stroke-width':.8});
 add('circle',{cx:x(f.ballX),cy:z(f.ballZ),r:3.8,fill:'#fff',stroke:'#222'});
 if(r.kind==='offside'&&typeof r.lineX==='number'&&typeof r.playerX==='number'){for(const [v,c] of [[r.lineX,'#45deff'],[r.playerX,'#ffb340']] as const)add('line',{x1:x(v),x2:x(v),y1:20,y2:340,stroke:c,'stroke-width':2.8});area.append(el('p','Azul: límite de fuera de juego · Naranja: atacante · Distancia: '+(r.margin??0).toFixed(2)+' m (modelo de puntos del juego).'));}
 if(r.point)add('circle',{cx:x(r.point.x),cy:z(r.point.z),r:14,fill:'none',stroke:'#ffdf44','stroke-width':3});area.append(svg);
 };select.addEventListener('change',paint);body.append(select);paint();}
 const back=el('button','Volver','btn primary');back.addEventListener('click',close);body.append(area,back);d.showModal();
}
