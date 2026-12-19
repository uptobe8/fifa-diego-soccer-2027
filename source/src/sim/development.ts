import {FORMATIONS,type MatchFormat,type Formation,type FormationSlot,type AIProfile,type Role,type TeamId} from './config';

export interface Identity {id:number;team:TeamId;rosterId:string|null;name:string;number:number;role:Role}
export interface IndividualRow {key:string;team:TeamId;name:string;number:number;role:Role;goals:number;assists:number;passes:number;completed:number;shots:number;onTarget:number;saves:number;tackles:number;fouls:number;ownGoals:number;rating:number}
const key=(p:Identity)=>p.team+':'+(p.rosterId??p.id);
export class IndividualStats {
 private entries=new Map<string,IndividualRow>();
 private pending:{key:string;team:TeamId}|null=null;
 private assist:{from:string;to:string;team:TeamId}|null=null;
 private revision=0;
 private cached:IndividualRow[]=[];
 private cachedRevision=-1;
 register(p:Identity):IndividualRow{
  const k=key(p);let r=this.entries.get(k);
  if(!r){r={key:k,team:p.team,name:p.name,number:p.number,role:p.role,goals:0,assists:0,passes:0,completed:0,shots:0,onTarget:0,saves:0,tackles:0,fouls:0,ownGoals:0,rating:6};this.entries.set(k,r);this.revision++;}
  return r;
 }
 pass(p:Identity){const r=this.register(p);r.passes++;this.pending={key:r.key,team:p.team};this.assist=null;this.revision++;}
 control(p:Identity):boolean{const r=this.register(p);const pending=this.pending;this.pending=null;if(this.assist&&this.assist.to!==r.key)this.assist=null;if(pending&&pending.team===p.team&&pending.key!==r.key){this.entries.get(pending.key)!.completed++;this.assist={from:pending.key,to:r.key,team:p.team};this.revision++;return true;}return false;}
 shot(p:Identity,onTarget:boolean){const r=this.register(p);r.shots++;if(onTarget)r.onTarget++;this.pending=null;if(this.assist?.to!==r.key)this.assist=null;this.revision++;}
 goal(p:Identity,own:boolean){const r=this.register(p);if(own)r.ownGoals++;else{r.goals++;if(this.assist?.to===r.key){const a=this.entries.get(this.assist.from);if(a)a.assists++;}}this.interrupt();this.revision++;}
 save(p:Identity){this.register(p).saves++;this.revision++;}
 tackle(p:Identity){this.register(p).tackles++;this.revision++;}
 foul(p:Identity){this.register(p).fouls++;this.revision++;}
 interrupt(){this.pending=null;this.assist=null;}
 rows():IndividualRow[]{if(this.cachedRevision!==this.revision){this.cached=[...this.entries.values()].map(r=>({...r,rating:Math.round(Math.max(1,Math.min(10,6+r.goals*1.1+r.assists*.7+r.completed*.035-(r.passes-r.completed)*.06+r.onTarget*.15+r.saves*.28+r.tackles*.18-r.fouls*.12-r.ownGoals*1.3))*10)/10}));this.cachedRevision=this.revision;}return this.cached;}
 replace(rows:IndividualRow[]):void{this.entries.clear();for(const r of rows)this.entries.set(r.key,{...r});this.cached=rows.map(r=>({...r}));this.revision++;this.cachedRevision=this.revision;}
}
export type TacticalPlan={formation:string;press:'balanced'|'low'|'high';marking:'balanced'|'tight'|'loose';attack:'balanced'|'possession'|'direct'|'wide'};
export const defaultTactics: TacticalPlan={formation:'default',press:'balanced',marking:'balanced',attack:'balanced'};
export function sanitizeTactics(raw:unknown):TacticalPlan{
 const r=(raw&&typeof raw==='object'?raw:{}) as Partial<TacticalPlan>;
 return {formation:typeof r.formation==='string'&&/^(default|[1-5](-[1-5]){1,3})$/.test(r.formation)?r.formation:'default',
 press:r.press==='low'||r.press==='high'?r.press:'balanced',marking:r.marking==='tight'||r.marking==='loose'?r.marking:'balanced',
 attack:r.attack==='possession'||r.attack==='direct'||r.attack==='wide'?r.attack:'balanced'};
}
function shape(name:string,lines:Array<[Role,number,number]>):Formation{
 const slots:FormationSlot[]=[{role:'GK',fx:-.95,fz:0}];for(const [role,count,fx] of lines)for(let i=0;i<count;i++)slots.push({role,fx,fz:count===1?0:-.7+1.4*i/(count-1)});
 return {name,slots};
}
const extra=[shape('3-5-2',[['DEF',3,-.65],['MID',5,-.3],['FWD',2,.16]]),shape('5-3-2',[['DEF',5,-.65],['MID',3,-.32],['FWD',2,.16]]),shape('4-2-3-1',[['DEF',4,-.65],['MID',2,-.4],['MID',3,-.08],['FWD',1,.2]])];
export function tacticalChoices(format:MatchFormat):Formation[]{return format==='11v11'?[...FORMATIONS[format],...extra]:FORMATIONS[format];}
export function tacticalFormation(format:MatchFormat,name:string):Formation{const list=FORMATIONS[format];return tacticalChoices(format).find(f=>f.name===name)??list[list.length>1?1:0];}
export function tacticalProfile<T extends Pick<AIProfile,'press'|'markDistance'|'runs'|'vision'|'shotThreshold'>>(base:T,plan:TacticalPlan):T{
 const t={...base};if(plan.press==='high')t.press=Math.max(.85,base.press);else if(plan.press==='low')t.press=Math.min(.18,base.press);
 if(plan.marking==='tight')t.markDistance=Math.min(1.35,base.markDistance);else if(plan.marking==='loose')t.markDistance=Math.max(3.8,base.markDistance);
 if(plan.attack==='direct'){t.runs=Math.max(.9,base.runs);t.vision=Math.max(.85,base.vision);t.shotThreshold=Math.min(.1,base.shotThreshold);}
 if(plan.attack==='possession'){t.runs=Math.min(.32,base.runs);t.vision=Math.min(.4,base.vision);t.shotThreshold=Math.max(.24,base.shotThreshold);}
 if(plan.attack==='wide'){t.runs=Math.max(.7,base.runs);t.vision=Math.max(.7,base.vision);}
 return t;
}
export type DrillType='shooting'|'freeKick'|'oneOnOne'|'dribbling'|'passing'|'combination'|'penaltyTraining'|'corner';
export type PenaltyTrainingResult='goal'|'saved'|'miss';
export const drills:Record<DrillType,{name:string;description:string;target:number}>={
 shooting:{name:'Disparos',description:'Consigue 5 tiros a puerta contra el portero.',target:5},
 freeKick:{name:'Faltas directas',description:'Apunta con la flecha, elige elevación, efecto y potencia. Marca 3 goles con barrera.',target:3},
 oneOnOne:{name:'Uno contra uno',description:'Conduce, regatea o dispara ante un portero que sale y se lanza. Marca 5 goles.',target:5},
 penaltyTraining:{name:'Entrenamiento de penaltis',description:'Lanza una ronda de 10 penaltis: goles, paradas y fallos.',target:10},
 corner:{name:'Saques de córner',description:'Centra al primer o segundo palo y remata con tus compañeros. Marca 5 goles.',target:5},
 dribbling:{name:'Circuito de regate',description:'Conduce el balón por los 5 círculos amarillos, en orden.',target:5},
 passing:{name:'Pases',description:'Completa 10 pases entre compañeros.',target:10},
 combination:{name:'Jugadas de ataque',description:'Marca 3 goles después de encadenar 2 pases completados en la misma posesión.',target:3}
};
export class Drill{
 progress=0;attempts=0;private chain=0;readonly target:number;
 readonly results:PenaltyTrainingResult[]=[];private penaltyPending=false;
 constructor(readonly type:DrillType){this.target=drills[type].target;}
 get done(){return this.type==='penaltyTraining'?this.results.length>=this.target:this.progress>=this.target;}
 private add(){this.progress=Math.min(this.target,this.progress+1);}
 shot(onTarget:boolean){if(this.type==='shooting'){this.attempts++;if(onTarget)this.add();}if(this.type==='freeKick'||this.type==='oneOnOne')this.attempts++;if(this.type==='penaltyTraining'&&!this.done&&!this.penaltyPending){this.attempts++;this.penaltyPending=true;}}
 cornerCross():void{if(this.type==='corner')this.attempts++;}
 finishPenalty(result:PenaltyTrainingResult):void{if(this.type!=='penaltyTraining'||!this.penaltyPending||this.done)return;this.penaltyPending=false;this.results.push(result);if(result==='goal')this.add();}
 pass(){if(this.type==='passing')this.add();if(this.type==='combination')this.chain++;}
 goal(){if(this.type==='penaltyTraining')this.finishPenalty('goal');else if(this.type==='freeKick'||this.type==='oneOnOne'||this.type==='corner'||this.type==='combination'&&this.chain>=2)this.add();this.chain=0;}
 gate(){if(this.type==='dribbling')this.add();}
 interrupt(){this.chain=0;}
 get gatePosition():{x:number;z:number}|null{if(this.type!=='dribbling'||this.done)return null;return [{x:-9,z:-5},{x:-3,z:5},{x:3,z:-5},{x:9,z:5},{x:15,z:0}][this.progress];}
}
