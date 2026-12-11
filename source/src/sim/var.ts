import type {TeamId} from './config';
import {offsideLine,inOffsidePosition,type RulesPlayer} from './rules';
export interface ReviewPlayer {id:number;team:TeamId;x:number;z:number}
export interface ReviewFrame {players:ReviewPlayer[];ballX:number;ballZ:number;length:number;width:number}
export interface Review {kind:'offside'|'penalty'|'foul';minute:number;name:string;team:TeamId;frame:ReviewFrame;playerX?:number;lineX?:number;margin?:number;dir?:1|-1;decision:string;players:ReviewPlayer[];point?:{x:number;z:number}}
export interface OffsideEvidence {frame:ReviewFrame;team:TeamId;dir:1|-1;lineX:number;candidateIds:number[]}
export function freezeFrame(players:readonly RulesPlayer[],ball:{x:number;z:number},length:number,width:number):ReviewFrame{return {players:players.filter(p=>!p.sentOff).map(p=>({id:p.id,team:p.team,x:p.pos.x,z:p.pos.z})),ballX:ball.x,ballZ:ball.z,length,width};}
export function freezeOffside(players:readonly RulesPlayer[],toucher:RulesPlayer,ball:{x:number;z:number},dir:1|-1,length:number,width:number):OffsideEvidence{
 const frame=freezeFrame(players,ball,length,width);const line=Math.max(0,ball.x*dir,offsideLine(players,toucher.team,dir));return {frame,team:toucher.team,dir,lineX:line*dir,candidateIds:players.filter(p=>!p.sentOff&&p.team===toucher.team&&p.id!==toucher.id&&inOffsidePosition(p,players,ball.x,dir)).map(p=>p.id)};
}
export function offsideReview(e:OffsideEvidence,id:number,name:string,minute:number):Review|null{const player=e.frame.players.find(p=>p.id===id);if(!player||!e.candidateIds.includes(id))return null;return {kind:'offside',minute,name,team:e.team,frame:e.frame,players:e.frame.players,playerX:player.x,lineX:e.lineX,margin:(player.x-e.lineX)*e.dir,dir:e.dir,decision:'Fuera de juego confirmado'};}
