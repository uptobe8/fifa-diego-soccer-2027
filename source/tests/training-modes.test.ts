import {describe,it,expect} from 'vitest';
import {Match} from '../src/sim/match';
import {Drill,drills,type DrillType} from '../src/sim/development';
import {emptyInput} from '../src/sim/human';
const start=(drill:DrillType)=>new Match({mode:'practice',format:'11v11',difficulty:'medium',duration:9999,replays:false,autoSwitch:false,seed:1,drill});
const dt=1/120;
describe('Entrenamientos individuales',()=>{
 it('offers the two new training exercises',()=>{
   expect(Object.keys(drills)).toContain('oneOnOne');
   expect(Object.keys(drills)).toContain('penaltyTraining');
 });
 it('faces the goal and stands behind the ball after a direct free-kick reset',()=>{
   const m=start('freeKick'),h=m.human!;
   expect(m.world.players.filter(p=>p.team===0)).toHaveLength(1);
   expect(m.world.players.filter(p=>p.team===1&&!p.isGK)).toHaveLength(3);
   m.drill!.shot(true);m.practiceReset();
   const b=m.world.ball.pos,g=m.pitch.length/2;
   expect(h.facing).toBeCloseTo(Math.atan2(-b.z,g-b.x),5);
   expect(Math.hypot(b.x-h.pos.x,b.z-h.pos.z)).toBeCloseTo(.8,5);
 });
 it('uses the selected height, power, direction and curl on a real kick',()=>{
   const m=start('freeKick');
   Object.assign(m.freeKickAim,{side:.55,height:1.9,curl:-.8,power:.86});
   const req=m.freeKickRequest();
   expect(req).toMatchObject({kind:'shot',height:1.9,curl:-.8,power:.86});
   expect(req.dir.z).toBeGreaterThan(0);
   const preview=m.trainingShotPreview();expect(preview.length).toBeGreaterThan(3);
   expect(m.requestFreeKick()).toBe(true);
   for(let i=0;i<180&&m.phase==='restart';i++)m.step(dt,emptyInput());
   expect(m.drill!.attempts).toBe(1);
   expect(m.world.lastKick?.kind).toBe('shot');
   expect(m.world.ball.spin.y).toBeLessThan(0);
 });
 it('has only an attacker and a keeper, and the keeper comes out to challenge',()=>{
   const m=start('oneOnOne'),h=m.human!,g=m.world.players.find(p=>p.isGK)!;
   expect(m.world.players).toHaveLength(2);
   expect(h.role).toBe('FWD');
   expect(g.team).toBe(1);
   const gx=m.pitch.length/2;
   h.place(gx-10,0,0);m.world.ball.reset(gx-9.4,0);m.world.controllerId=h.id;
   const before=g.pos.x;
   for(let i=0;i<120;i++)m.step(dt,emptyInput());
   expect(g.pos.x).toBeLessThan(before-.3);
 });
 it('counts ten completed penalty kicks, including saves and misses, only once each',()=>{
   const d=new Drill('penaltyTraining');
   for(let i=0;i<10;i++){
     d.shot(true);d.shot(true);
     d.finishPenalty(i%3===0?'goal':i%3===1?'saved':'miss');
     d.finishPenalty('goal');
     expect(d.results).toHaveLength(i+1);
     expect(d.done).toBe(i===9);
   }
   expect(d.attempts).toBe(10);expect(d.progress).toBe(4);
   d.shot(true);d.finishPenalty('goal');expect(d.results).toHaveLength(10);
 });
 it('starts on the regulation penalty spot, resets after a shot, and stops after ten',()=>{
   const m=start('penaltyTraining'),w=m.world,h=m.human!;
   expect(w.players).toHaveLength(2);expect(m.restart?.type).toBe('penalty');
   const spot=m.pitch.length/2-m.pitch.penaltySpot;
   expect(w.ball.pos.x).toBeCloseTo(spot);
   m.practiceReset();expect(m.drill!.attempts).toBe(0);
   for(let i=0;i<10;i++){
     w.applyKick(h,m.freeKickRequest(),false);
     expect(m.drill!.attempts).toBe(i+1);
     m.practiceReset();
     expect(m.drill!.results).toHaveLength(i+1);
     if(i<9)expect(w.ball.pos.x).toBeCloseTo(spot);
   }
   expect(m.drill!.done).toBe(true);
   expect(m.requestFreeKick()).toBe(false);
   const t=w.time;m.step(dt,emptyInput());expect(w.time).toBe(t);
 });
});
