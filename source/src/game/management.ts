import { CLUBS, ALL_TEAMS } from '../sim/nations';
import { rosterFor, chooseLineup, rolesFor, type RosterMember } from '../sim/rosters';
import type { MatchFormat } from '../sim/config';
import { isRecord, readJson, writeJson, STORAGE_KEYS } from './storage';

export type ManagementMode='career'|'league'|'ultimate';
export type LeagueMode='career'|'league';
export interface Fixture {id:string;home:string;away:string;score?:[number,number]}
export interface SeasonResult {season:number;division:number;position:number;points:number;champion:string;movement:string}
export interface LeagueState {team:string;region:string;season:number;divisions:string[][];rounds:Fixture[][][];history:SeasonResult[]}
export interface CareerState extends LeagueState {budget:number;moves:Record<string,string>;xp:Record<string,number>;lineups:Partial<Record<MatchFormat,string[]>>;transfers:string[]}
export interface UltimateState {team:string;teamName:string;coins:number;owned:string[];lineups:Partial<Record<MatchFormat,string[]>>;played:number;won:number;drawn:number;lost:number;goals:number;claimed:string[];history:Array<{opponent:string;score:[number,number]}>}
export interface ManagementState {version:1;career:CareerState|null;league:LeagueState|null;ultimate:UltimateState|null}
export interface Ticket {mode:ManagementMode;id:string;team:string;opponent:string;home:boolean;round:number;season:number}
export interface Standing {team:string;played:number;won:number;drawn:number;lost:number;gf:number;ga:number;points:number}
export interface MarketPlayer {key:string;team:string;player:RosterMember;price:number}
const empty=():ManagementState=>({version:1,career:null,league:null,ultimate:null});
const clubSet=new Set(CLUBS.map(c=>c.short));
const teamName=(code:string)=>ALL_TEAMS.find(c=>c.short===code)?.name??code;
const int=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=min&&n<=max;
const scoreOK=(s:unknown):s is [number,number]=>Array.isArray(s)&&s.length===2&&s.every(n=>int(n,0,1000));
const formats=['3v3','5v5','11v11'] as const;
const validTeamName=(s:unknown):s is string=>typeof s==='string'&&s.length>=2&&s.length<=32&&/^[\p{L}\p{N} ._-]+$/u.test(s);
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return h;};
export function regions():Array<{name:string;teams:string[]}>{
 const m=new Map<string,string[]>();for(const t of CLUBS){const name=(t.region??'Clubes').replace(/^Clubes · /,'');const list=m.get(name)??[];list.push(t.short);m.set(name,list);}
 return [...m].map(([name,teams])=>({name,teams}));
}
export function schedule(teams:string[],season:number,tier:number):Fixture[][]{
 const order=[...teams];if(order.length%2)order.push('');const first:Fixture[][]=[];
 for(let r=0;r<order.length-1;r++){
  const round:Fixture[]=[];for(let i=0;i<order.length/2;i++){let a=order[i],b=order[order.length-1-i];if(!a||!b)continue;if((r+i)%2)[a,b]=[b,a];round.push({id:season+':'+tier+':'+r+':'+i,home:a,away:b});}first.push(round);
  order.splice(1,0,order.pop()!);
 }
 return [...first,...first.map((round,r)=>round.map((f,i)=>({id:season+':'+tier+':'+(first.length+r)+':'+i,home:f.away,away:f.home})))];
}
function newLeague(team:string):LeagueState{
 const region=regions().find(r=>r.teams.includes(team));if(!region)throw Error('Club no disponible');
 const all=region.teams,split=region.name==='España'?20:all.length>=8?Math.ceil(all.length/2):all.length;
 const divisions=split<all.length?[all.slice(0,split),all.slice(split)]:[[...all]];
 return {team,region:region.name,season:1,divisions,rounds:divisions.map((d,i)=>schedule(d,1,i)),history:[]};
}
function standings(teams:string[],rounds:Fixture[][]):Standing[]{
 const rows=new Map(teams.map(team=>[team,{team,played:0,won:0,drawn:0,lost:0,gf:0,ga:0,points:0}]));
 for(const f of rounds.flat()){if(!f.score)continue;const a=rows.get(f.home)!,b=rows.get(f.away)!;const [x,y]=f.score;a.played++;b.played++;a.gf+=x;a.ga+=y;b.gf+=y;b.ga+=x;if(x===y){a.drawn++;b.drawn++;a.points++;b.points++;}else if(x>y){a.won++;b.lost++;a.points+=3;}else{b.won++;a.lost++;b.points+=3;}}
 return [...rows.values()].sort((a,b)=>b.points-a.points||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||teamName(a.team).localeCompare(teamName(b.team)));
}
let cachedMarket:MarketPlayer[]|null=null;
function catalogue():MarketPlayer[]{
 if(cachedMarket)return cachedMarket;const seen=new Set<string>();const a:MarketPlayer[]=[];
 for(const t of [...CLUBS,...ALL_TEAMS.filter(t=>!clubSet.has(t.short))])for(const p of rosterFor(t.short)?.players??[]){
  if(seen.has(p.id))continue;seen.add(p.id);const r=p.rating??68;
  a.push({key:t.short+'/'+p.id,team:t.short,player:p,price:Math.round(150+Math.max(0,r-50)**2*1.25)});
 }
 cachedMarket=a.sort((a,b)=>a.price-b.price||a.player.name.localeCompare(b.player.name));return cachedMarket;
}
const lookup=(key:string)=>catalogue().find(p=>p.key===key);
const ratingOf=(p:RosterMember)=>p.rating??68;
const validLineups=(x:unknown)=>isRecord(x)&&Object.entries(x).every(([k,v])=>formats.includes(k as MatchFormat)&&Array.isArray(v)&&v.length<=11&&v.every(s=>typeof s==='string'&&s.length<150));
function validLeague(x:unknown):x is LeagueState{
 if(!isRecord(x)||typeof x.team!=='string'||!clubSet.has(x.team)||typeof x.region!=='string'||!int(x.season,1,10000)||!Array.isArray(x.divisions)||!Array.isArray(x.rounds)||!Array.isArray(x.history)||x.history.length>15)return false;
 const region=regions().find(r=>r.name===x.region);if(!region||!x.divisions.length||x.divisions.length>2||x.rounds.length!==x.divisions.length)return false;
 if(!x.divisions.every(d=>Array.isArray(d)&&d.length>=3&&d.every(t=>typeof t==='string'&&clubSet.has(t))))return false;
 const codes=x.divisions.flat();if(!codes.includes(x.team)||[...codes].sort().join(',')!==[...region.teams].sort().join(','))return false;
 for(let i=0;i<x.divisions.length;i++){const expected=schedule(x.divisions[i],x.season,i),saved=x.rounds[i];if(!Array.isArray(saved)||saved.length!==expected.length)return false;
  for(let r=0;r<expected.length;r++){if(!Array.isArray(saved[r])||saved[r].length!==expected[r].length)return false;for(let j=0;j<expected[r].length;j++){const f=saved[r][j],e=expected[r][j];if(!isRecord(f)||f.id!==e.id||f.home!==e.home||f.away!==e.away||f.score!==undefined&&!scoreOK(f.score))return false;}}
 }
 return x.history.every(h=>isRecord(h)&&int(h.season,1,10000)&&int(h.division,0,1)&&int(h.position,1,26)&&int(h.points,0,1000)&&typeof h.champion==='string'&&clubSet.has(h.champion)&&typeof h.movement==='string'&&h.movement.length<=30);
}
export function parseManagement(x:unknown):ManagementState|null{
 if(!isRecord(x)||x.version!==1)return null;
 if(x.league!==null&&!validLeague(x.league))return null;
 if(x.career!==null){const c=x.career;if(!validLeague(c)||!isRecord(c)||!int(c.budget,0,100000000)||!isRecord(c.moves)||!isRecord(c.xp)||!validLineups(c.lineups)||!Array.isArray(c.transfers)||c.transfers.length>30||!c.transfers.every(s=>typeof s==='string'&&s.length<500))return null;
  if(Object.keys(c.moves).length>400||!Object.entries(c.moves).every(([k,v])=>!!lookup(k)&&typeof v==='string'&&clubSet.has(v)))return null;
  if(Object.keys(c.xp).length>400||!Object.values(c.xp).every(n=>int(n,0,10000)))return null;
 }
 if(x.ultimate!==null){const u=x.ultimate;if(!isRecord(u)||typeof u.team!=='string'||!clubSet.has(u.team)||!validTeamName(u.teamName)||!int(u.coins,0,100000000)||!Array.isArray(u.owned)||u.owned.length<11||u.owned.length>60||new Set(u.owned).size!==u.owned.length||!u.owned.every(k=>typeof k==='string'&&!!lookup(k))||!validLineups(u.lineups)||!int(u.played,0,1000000)||!int(u.won,0,u.played)||!int(u.drawn,0,u.played)||!int(u.lost,0,u.played)||u.won+u.drawn+u.lost!==u.played||!int(u.goals,0,100000000)||!Array.isArray(u.claimed)||u.claimed.length>3||!u.claimed.every(k=>['first-win','five-wins','ten-goals'].includes(k))||!Array.isArray(u.history)||u.history.length>20||!u.history.every(h=>isRecord(h)&&typeof h.opponent==='string'&&clubSet.has(h.opponent)&&scoreOK(h.score)))return null;}
 return structuredClone(x) as unknown as ManagementState;
}
export class Management{
 state:ManagementState;
 constructor(saved?:unknown,private persist:(state:ManagementState)=>void=()=>{}){this.state=parseManagement(saved)??empty();}
 private save(){this.persist(this.state);}
 reset(mode:ManagementMode):void{this.state[mode]=null;this.save();}
 createLeague(team:string){this.state.league=newLeague(team);this.save();}
 createCareer(team:string){this.state.career={...newLeague(team),budget:30000,moves:{},xp:{},lineups:{},transfers:[]};this.save();}
 createUltimate(team:string){if(!clubSet.has(team))throw Error('Club no disponible');const pool=rosterFor(team)?.players??[];const starters=chooseLineup(pool,rolesFor('11v11'));const chosen=[...starters,...pool.filter(p=>!starters.some(s=>s.id===p.id))].slice(0,18);const owned=chosen.map(p=>catalogue().find(q=>q.player.id===p.id)?.key).filter((k):k is string=>!!k);this.state.ultimate={team,teamName:'Diego Ultimate Team',coins:2000,owned:[...new Set(owned)],lineups:{},played:0,won:0,drawn:0,lost:0,goals:0,claimed:[],history:[]};this.save();}
 setUltimateName(value:string):boolean{const u=this.state.ultimate;const clean=value.trim().replace(/\s+/g,' ');if(!u||!validTeamName(clean))return false;u.teamName=clean;this.save();return true;}
 private league(mode:LeagueMode):LeagueState|null{return this.state[mode];}
 division(mode:LeagueMode):number{const l=this.league(mode);return l?.divisions.findIndex(d=>d.includes(l.team))??-1;}
 table(mode:LeagueMode,tier:number):Standing[]{const l=this.league(mode);return l?.divisions[tier]?standings(l.divisions[tier],l.rounds[tier]):[];}
 next(mode:ManagementMode):Ticket|null{
  if(mode==='ultimate'){const u=this.state.ultimate;if(!u)return null;const opponents=CLUBS.filter(t=>t.short!==u.team);return {mode,id:'ultimate:'+u.played,team:u.team,opponent:opponents[(hash(u.team)+u.played*13)%opponents.length].short,home:true,round:u.played+1,season:1+Math.floor(u.played/10)};}
  const l=this.league(mode);if(!l)return null;const d=this.division(mode);for(let r=0;r<l.rounds[d].length;r++){const f=l.rounds[d][r].find(f=>!f.score&&(f.home===l.team||f.away===l.team));if(f)return {mode,id:f.id,team:l.team,opponent:f.home===l.team?f.away:f.home,home:f.home===l.team,round:r+1,season:l.season};}return null;
 }
 private clubPool(code:string,career:boolean):RosterMember[]{
  const c=career?this.state.career:null;const base=[...(rosterFor(code)?.players??[])];if(!c)return base;
  const leaving=new Set<string>();const arriving:RosterMember[]=[];
  for(const [key,dest] of Object.entries(c.moves)){const p=lookup(key);if(!p)continue;if(dest!==code)leaving.add(p.player.id);else arriving.push(p.player);}
  const byId=new Map<string,RosterMember>();for(const p of base)if(!leaving.has(p.id))byId.set(p.id,p);for(const p of arriving)byId.set(p.id,p);
  return [...byId.values()].map(p=>p.rating===null?p:{...p,rating:Math.min(99,p.rating+Math.floor((c.xp[p.id]??0)/3))});
 }
 squad(mode:ManagementMode):RosterMember[]{
  if(mode==='ultimate'){return (this.state.ultimate?.owned??[]).map(k=>lookup(k)?.player).filter((p):p is RosterMember=>!!p);}
  const l=this.league(mode);return l?this.clubPool(l.team,mode==='career'):[];
 }
 rival(mode:ManagementMode,code:string):RosterMember[]{return this.clubPool(code,mode==='career');}
 lineup(mode:ManagementMode,format:MatchFormat):string[]{
  const preferred=mode==='career'?this.state.career?.lineups[format]:mode==='ultimate'?this.state.ultimate?.lineups[format]:[];
  return chooseLineup(this.squad(mode),rolesFor(format),preferred).map(p=>p.id);
 }
 setLineup(mode:'career'|'ultimate',format:MatchFormat,ids:string[]):boolean{
  const c=this.state[mode];if(!c)return false;const chosen=chooseLineup(this.squad(mode),rolesFor(format),ids);
  if(chosen.length!==rolesFor(format).length||new Set(ids).size!==ids.length||chosen.some((p,i)=>p.id!==ids[i]))return false;c.lineups[format]=[...ids];this.save();return true;
 }
 private currentTeam(p:MarketPlayer):string{return this.state.career?.moves[p.key]??p.team;}
 private usable(pool:RosterMember[]):boolean{return pool.filter(p=>p.role==='GK').length>=1&&pool.filter(p=>p.role!=='GK').length>=10;}
 market(mode:'career'|'ultimate',query:string,page:number):MarketPlayer[]{
  const owned=new Set(this.squad(mode).map(p=>p.id)),q=query.trim().toLocaleLowerCase();return catalogue().filter(p=>{
   if(owned.has(p.player.id))return false;
   const source=mode==='career'?this.currentTeam(p):p.team;
   return (mode!=='career'||clubSet.has(source)&&source!==this.state.career?.team)&&(!q||(p.player.name+' '+teamName(source)+' '+p.player.role).toLocaleLowerCase().includes(q));
  }).slice(page*40,page*40+40).map(p=>({...p,team:mode==='career'?this.currentTeam(p):p.team}));
 }
 buy(mode:'career'|'ultimate',key:string):boolean{
  const p=lookup(key);if(!p||this.squad(mode).some(x=>x.id===p.player.id))return false;
  if(mode==='career'){const c=this.state.career,from=this.currentTeam(p);if(!c||!clubSet.has(from)||from===c.team||c.budget<p.price||this.squad(mode).length>=50||!this.usable(this.clubPool(from,true).filter(x=>x.id!==p.player.id)))return false;c.budget-=p.price;c.moves[key]=c.team;c.transfers.unshift('Alta: '+p.player.name+' · '+teamName(from)+' · '+p.price+' cr.');c.transfers=c.transfers.slice(0,30);}
  else{const u=this.state.ultimate;if(!u||u.coins<p.price||u.owned.length>=60)return false;u.coins-=p.price;u.owned.push(key);}
  this.save();return true;
 }
 sell(mode:'career'|'ultimate',id:string):boolean{
  const pool=this.squad(mode);if(!pool.some(p=>p.id===id)||!this.usable(pool.filter(p=>p.id!==id)))return false;const p=catalogue().find(x=>x.player.id===id);if(!p)return false;const price=Math.floor(p.price*.65);
  if(mode==='career'){const c=this.state.career;if(!c)return false;const dest=p.team!==c.team&&clubSet.has(p.team)?p.team:CLUBS.find(t=>t.short!==c.team&&t.region===CLUBS.find(x=>x.short===c.team)?.region&&!this.clubPool(t.short,true).some(a=>a.id===id))?.short;if(!dest)return false;c.moves[p.key]=dest;c.budget+=price;c.transfers.unshift('Baja: '+p.player.name+' · '+teamName(dest)+' · '+price+' cr.');c.transfers=c.transfers.slice(0,30);c.lineups={};}
  else{const u=this.state.ultimate;if(!u)return false;u.owned=u.owned.filter(k=>lookup(k)?.player.id!==id);u.coins+=price;u.lineups={};}this.save();return true;
 }
 challenges():Array<{id:string;label:string;progress:number;target:number;reward:number;claimed:boolean}>{
  const u=this.state.ultimate;return [{id:'first-win',label:'Primera victoria',progress:u?.won??0,target:1,reward:500},{id:'five-wins',label:'Cinco victorias',progress:u?.won??0,target:5,reward:1500},{id:'ten-goals',label:'Diez goles',progress:u?.goals??0,target:10,reward:1000}].map(c=>({...c,claimed:!!u?.claimed.includes(c.id)}));
 }
 claim(id:string):boolean{const u=this.state.ultimate,c=this.challenges().find(x=>x.id===id);if(!u||!c||c.claimed||c.progress<c.target)return false;u.claimed.push(id);u.coins+=c.reward;this.save();return true;}
 private simulate(f:Fixture,mode:LeagueMode):void{
  if(f.score)return;const strength=(c:string)=>{const a=this.clubPool(c,mode==='career');return a.length?a.reduce((s,p)=>s+ratingOf(p),0)/a.length:68;};
  const delta=Math.max(-1,Math.min(1,(strength(f.home)-strength(f.away))/18));const h=hash(f.id+f.home+f.away);
  const a=Math.max(0,Math.min(5,Math.round((h%100)/30+delta*.8-.4))),b=Math.max(0,Math.min(5,Math.round(((h>>>11)%100)/32-delta*.8-.5)));f.score=[a,b];
 }
 record(t:Ticket,ours:number,theirs:number,participants:string[]):boolean{
  const next=this.next(t.mode);if(!next||next.id!==t.id||next.team!==t.team||next.opponent!==t.opponent||!int(ours,0,1000)||!int(theirs,0,1000))return false;
  if(t.mode==='ultimate'){const u=this.state.ultimate!;u.played++;if(ours>theirs)u.won++;else if(ours===theirs)u.drawn++;else u.lost++;u.goals+=ours;u.coins+=100+Math.min(ours,10)*20+(ours>theirs?250:ours===theirs?100:0);u.history.unshift({opponent:t.opponent,score:[ours,theirs]});u.history=u.history.slice(0,20);this.save();return true;}
  const l=this.league(t.mode)!;const d=this.division(t.mode),round=next.round-1;const f=l.rounds[d][round].find(f=>f.id===t.id)!;
  f.score=next.home?[ours,theirs]:[theirs,ours];const total=l.rounds[d].length;const last=!this.next(t.mode);
  for(let i=0;i<l.rounds.length;i++){const limit=last?l.rounds[i].length:Math.floor((round+1)*l.rounds[i].length/total);for(let j=0;j<limit;j++)for(const other of l.rounds[i][j])this.simulate(other,t.mode);}
  if(t.mode==='career'){const c=this.state.career!;c.budget+=150+(ours>theirs?600:ours===theirs?250:0);const ids=new Set(this.squad('career').map(p=>p.id));for(const id of new Set(participants))if(ids.has(id))c.xp[id]=Math.min(10000,(c.xp[id]??0)+(ours>theirs?2:1));}
  this.save();return true;
 }
 advanceSeason(mode:LeagueMode):boolean{
  const l=this.league(mode);if(!l||this.next(mode))return false;
  const d=this.division(mode),tables=l.divisions.map((_,i)=>this.table(mode,i)),rank=tables[d].findIndex(x=>x.team===l.team)+1;
  let movement='Permanencia';if(l.divisions.length===2){const n=Math.min(2,l.divisions[1].length-1);const down=tables[0].slice(-n).map(x=>x.team),up=tables[1].slice(0,n).map(x=>x.team);l.divisions=[l.divisions[0].filter(c=>!down.includes(c)).concat(up),l.divisions[1].filter(c=>!up.includes(c)).concat(down)];if(up.includes(l.team))movement='Ascenso';if(down.includes(l.team))movement='Descenso';}
  l.history.unshift({season:l.season,division:d,position:rank,points:tables[d][rank-1].points,champion:tables[d][0].team,movement});l.history=l.history.slice(0,15);
  if(mode==='career'){const c=this.state.career!;c.budget+=3000+(rank<=Math.ceil(tables[d].length/2)?4000:0)+(rank===1?5000:0);}
  l.season++;l.rounds=l.divisions.map((teams,i)=>schedule(teams,l.season,i));this.save();return true;
 }
}
export function loadManagement():Management{return new Management(readJson(STORAGE_KEYS.management),state=>{writeJson(STORAGE_KEYS.management,state);});}
