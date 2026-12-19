/** Nominal shot preview using the existing ball physics; excludes player collisions and execution error. */
import { BALL,type PitchConfig } from './config';
import { Ball } from './ball';
import { attributeFactor } from './attributes';
import { clamp,lerp,hyp } from '../core/math';
import type { KickRequest } from './player';
export function previewTrainingShot(pitch:PitchConfig,origin:{x:number;y:number;z:number},k:KickRequest,shooting:number):Array<{x:number;y:number;z:number}>{
 const a=Math.atan2(k.dir.z,k.dir.x),D=Math.max(2,Math.abs(pitch.length/2-origin.x)/Math.max(.2,Math.abs(Math.cos(a))));
 const vh=lerp(14,31.5,k.power)*attributeFactor(shooting,.08)*.98;
 const t=D/(vh*(1-BALL.airDrag*vh*.3*Math.min(1,D/30)));
 const vy=clamp(((k.height??1)-origin.y+.5*BALL.gravity*t*t)/t,0,12);
 const curl=k.curl??0,angle=a+curl*.09*clamp(D/20,.4,1.4);
 const vx=Math.cos(angle)*vh,vz=Math.sin(angle)*vh,hs=hyp(vx,vz)||1,top=k.power>.75?8:0;
 const ball=new Ball(pitch);ball.reset(origin.x,origin.z,Math.max(origin.y,BALL.radius+.005));
 ball.vel.set(vx,vy,vz);ball.spin.set(vz/hs*top,curl*34,-vx/hs*top);ball.grounded=vy<=.05;
 const points=[{...origin}];
 for(let i=1;i<=360;i++){ball.step(1/120);if(i%6===0||ball.pos.x>=pitch.length/2){points.push({x:ball.pos.x,y:ball.pos.y,z:ball.pos.z});}if(ball.pos.x>=pitch.length/2||Math.abs(ball.pos.z)>pitch.width/2||ball.speed<.4)break;}
 return points;
}
