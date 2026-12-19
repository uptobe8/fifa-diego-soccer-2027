import { Frame, PF, P_STRIDE, FLAG_HUMAN } from '../game/frames';
import { Match, type MatchEvents } from '../sim/match';
import { emptyInput, type InputFrame, type ActionName } from '../sim/human';
import {TECHNIQUES} from '../sim/player';
import type { MatchFormat } from '../sim/config';

export interface OnlineConfig {format:MatchFormat;duration:number;seed:number;teams:[string,string]}
export const eventNames=['kick','touch','bounce','post','net','save','tackle','whistle','nearMiss','banner','cut','goal','phase','fullTime'] as const;
export type OnlineEventName=typeof eventNames[number];
export type OnlineEvent={name:OnlineEventName;payload:unknown};
export interface Snapshot {
 type:'snapshot';time:number;ball:number[];players:number[];humanIds:[number|null,number|null];controller:number|null;heldBy:number|null;
 phase:Match['phase'];phaseTime:number;clock:number;score:[number,number];restart:Match['restart'];lastScorer:number|null;lastGoalTeam?:0|1|null;
 stamina:number[];stats:Match['stats'];goals:Match['goalLog'];officials:[Match['officials']['referee'],...Match['officials']['assistants']];
 individual?:ReturnType<Match['individual']['rows']>;
 reviews?:Match['reviews'];
 events:OnlineEvent[];
}
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const bound=(x:unknown,min:number,max:number)=>finite(x)?Math.max(min,Math.min(max,x)):0;
export function safeInput(raw:unknown):InputFrame {
 const f=emptyInput();if(!raw||typeof raw!=='object')return f;
 const q=raw as Partial<InputFrame>;
 f.move={x:bound(q.move?.x,-1,1),z:bound(q.move?.z,-1,1)};
 const len=Math.hypot(f.move.x,f.move.z);if(len>1){f.move.x/=len;f.move.z/=len;}
 if(q.technique&&TECHNIQUES.includes(q.technique))f.technique=q.technique;
 f.sprint=q.sprint===true;f.passOnPress=q.passOnPress===true;f.shotOnPress=q.shotOnPress===true;
 f.defendScheme=q.defendScheme==='direct'||q.defendScheme==='keys'?q.defendScheme:'pad';
 if(q.aim&&finite(q.aim.x)&&finite(q.aim.z))f.aim={x:bound(q.aim.x,-60,60),z:bound(q.aim.z,-40,40)};
 for(const k of Object.keys(f.buttons) as ActionName[]){const b=q.buttons?.[k];if(b)f.buttons[k]={down:b.down===true,pressed:b.pressed===true,released:b.released===true,held:bound(b.held,0,2)};}
 return f;
}
export function mergeInput(previous:InputFrame,next:InputFrame):InputFrame{
 next.technique=next.technique??previous.technique;
 for(const k of Object.keys(next.buttons) as ActionName[]){next.buttons[k].pressed ||=previous.buttons[k].pressed;next.buttons[k].released ||=previous.buttons[k].released;}
 return next;
}
export function markLocal(frame:Frame,id:number|null):void {
 for(let i=0;i<frame.playerCount;i++){const o=i*P_STRIDE+PF.Flags;frame.players[o]=(frame.players[o]&~FLAG_HUMAN)|(i===id?FLAG_HUMAN:0);}
}
export function captureSnapshot(m:Match,frame:Frame,events:OnlineEvent[]):Snapshot{
 return {type:'snapshot',time:frame.time,ball:Array.from(frame.ball),players:Array.from(frame.players),humanIds:[m.humanId,m.awayHumanId],
 controller:m.world.controllerId,heldBy:m.world.ball.heldBy,phase:m.phase,phaseTime:m.phaseTime,clock:m.clock,
 score:[...m.score],restart:m.restart,lastScorer:m.lastScorer,lastGoalTeam:m.lastGoalTeam,stamina:m.world.players.map(p=>p.stamina),
 stats:m.stats,goals:m.goalLog,reviews:(m.phase==='fullTime'||frame.time%1<.08)?m.reviews.slice(-4):undefined,individual:(m.phase==='fullTime'||frame.time%1<.08)?m.individual.rows():undefined,officials:[m.officials.referee,...m.officials.assistants],events};
}
export function validSnapshot(s:Snapshot,n:number):boolean{
 return !!s&&s.type==='snapshot'&&finite(s.time)&&finite(s.clock)&&Array.isArray(s.ball)&&s.ball.length===11&&s.ball.every(finite)&&
 Array.isArray(s.players)&&s.players.length===n*P_STRIDE&&s.players.every(finite)&&Array.isArray(s.humanIds)&&s.humanIds.length===2&&
 s.humanIds.every(x=>x===null||(Number.isInteger(x)&&x>=0&&x<n))&&Array.isArray(s.score)&&s.score.length===2&&s.score.every(finite)&&
 Array.isArray(s.stamina)&&s.stamina.length===n&&Array.isArray(s.officials)&&s.officials.length===3&&Array.isArray(s.events)&&Array.isArray(s.stats)&&s.stats.length===2&&Array.isArray(s.goals);
}
export function applySnapshot(m:Match,frame:Frame,s:Snapshot,seat:0|1|null):void{
 frame.time=s.time;frame.ball.set(s.ball);frame.players.set(s.players);markLocal(frame,seat===null?null:s.humanIds[seat]);
 m.humanId=seat===null?null:s.humanIds[seat];m.phase=s.phase;m.phaseTime=s.phaseTime;m.clock=s.clock;m.score[0]=s.score[0];m.score[1]=s.score[1];m.restart=s.restart;m.lastScorer=s.lastScorer;m.lastGoalTeam=s.lastGoalTeam===0||s.lastGoalTeam===1?s.lastGoalTeam:null;
 m.world.time=s.time;m.world.controllerId=s.controller;m.world.ball.heldBy=s.heldBy;
 m.world.ball.pos.set(s.ball[0],s.ball[1],s.ball[2]);m.world.ball.vel.set(s.ball[8],s.ball[9],s.ball[10]);
 for(let i=0;i<m.world.players.length;i++){const p=m.world.players[i],o=i*P_STRIDE;p.pos.set(s.players[o+PF.X],s.players[o+PF.Z]);p.vel.set(s.players[o+PF.VelX],s.players[o+PF.VelZ]);p.facing=s.players[o+PF.Facing];p.humanControlled=i===m.humanId;p.stamina=bound(s.stamina[i],0,1);}
 if(Array.isArray(s.individual)&&s.individual.length<=40&&s.individual.every(r=>r&&typeof r.key==='string'&&typeof r.name==='string'&&(r.team===0||r.team===1)&&Number.isFinite(r.rating)))m.individual.replace(s.individual);
 if(Array.isArray(s.reviews)&&s.reviews.length<=4&&s.reviews.every(r=>r&&['offside','penalty','foul'].includes(r.kind)&&r.frame&&Array.isArray(r.frame.players)&&r.frame.players.length<=22))m.reviews.splice(0,m.reviews.length,...s.reviews);
 Object.assign(m.stats[0],s.stats[0]);Object.assign(m.stats[1],s.stats[1]);m.goalLog.splice(0,m.goalLog.length,...s.goals);
 Object.assign(m.officials.referee,s.officials[0]);Object.assign(m.officials.assistants[0],s.officials[1]);Object.assign(m.officials.assistants[1],s.officials[2]);
 for(const event of s.events){if(eventNames.includes(event.name))m.events.emit(event.name,event.payload as MatchEvents[OnlineEventName]);}
}
