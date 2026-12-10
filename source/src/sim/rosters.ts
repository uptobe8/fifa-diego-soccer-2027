import raw from '../data/real-squads/rosters.json';
import { FORMATIONS, type MatchFormat, type Role } from './config';
export interface RosterMember {id:string;name:string;role:Role;number:number|null;rating:number|null;apps:number|null;caps:number|null}
export interface Roster {name:string;season:string|null;source:string;players:RosterMember[]}
export const REAL_ROSTERS=raw as Record<string,Roster>;
export const rosterFor=(code:string):Roster|undefined=>REAL_ROSTERS[code];
export function rolesFor(format:MatchFormat):Role[]{const f=FORMATIONS[format];return f[f.length>1?1:0].slots.map(s=>s.role);}
export const compatible=(slot:Role,member:RosterMember)=>slot==='GK'?member.role==='GK':member.role!=='GK';
export function chooseLineup(pool:RosterMember[],roles:Role[],preferred:string[]=[]):RosterMember[]{
 const used=new Set<string>();const chosen:Array<RosterMember|undefined>=new Array(roles.length);
 // First reserve explicit picks, so default assignments never consume a later preferred player.
 roles.forEach((role,i)=>{const a=pool.find(p=>p.id===preferred[i]&&compatible(role,p)&&!used.has(p.id));if(a){chosen[i]=a;used.add(a.id);}});
 roles.forEach((role,i)=>{if(chosen[i])return;const a=pool.find(p=>p.role===role&&!used.has(p.id));if(a){chosen[i]=a;used.add(a.id);}});
 roles.forEach((role,i)=>{if(chosen[i])return;const a=pool.find(p=>compatible(role,p)&&!used.has(p.id));if(a){chosen[i]=a;used.add(a.id);}});
 return chosen.every(Boolean)?chosen as RosterMember[]:[];
}
export function jerseyNumber(member:RosterMember,occupied:Set<number>):number{
 if(member.number&&member.number>=1&&member.number<=99&&!occupied.has(member.number))return member.number;
 for(let n=1;n<=99;n++)if(!occupied.has(n))return n;
 return 99;
}
export const roleLabel:Record<Role,string>={GK:'POR',DEF:'DEF',MID:'MED',FWD:'DEL'};
