import type { Role } from './config';
export interface PlayerAttributes {pace:number;dribbling:number;shooting:number;defending:number;stamina:number}
const neutral:PlayerAttributes=Object.freeze({pace:75,dribbling:75,shooting:75,defending:75,stamina:75});
const roleBias:Record<Role,number[]>={GK:[-8,-9,-18,8,0],DEF:[0,-4,-10,10,3],MID:[0,7,0,3,7],FWD:[7,7,10,-10,0]};
const cache=new Map<string,PlayerAttributes>();
/** Game balancing estimates only: participation index, position and a stable identity seed, not measured skill. */
export function attributesFor(id:string|null,rating:number|null,role:Role):PlayerAttributes{
 if(!id)return neutral;
 const key=id+':'+role+':'+rating;const cached=cache.get(key);if(cached)return cached;
 let seed=2166136261;for(let i=0;i<id.length;i++)seed=Math.imul(seed^id.charCodeAt(i),16777619)>>>0;
 const base=rating===null?75:Math.max(62,Math.min(86,75+(rating-75)*.6));
 const vals=roleBias[role].map(b=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.max(40,Math.min(97,Math.round(base+b+(seed%13)-6)));});
 const a=Object.freeze({pace:vals[0],dribbling:vals[1],shooting:vals[2],defending:vals[3],stamina:vals[4]});cache.set(key,a);return a;
}
export function attributeFactor(value:number,range:number):number{return 1+Math.max(-1,Math.min(1,(value-75)/35))*range;}
export const attributeText=(a:PlayerAttributes)=>'RIT '+a.pace+' · REG '+a.dribbling+' · TIR '+a.shooting+' · DEF '+a.defending+' · RES '+a.stamina;
