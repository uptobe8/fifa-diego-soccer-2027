import {describe,it,expect} from 'vitest';
import {Match} from '../src/sim/match';
import {emptyInput} from '../src/sim/human';
import {Anim} from '../src/sim/player';
const make=(drill:'freeKick'|'oneOnOne')=>new Match({mode:'practice',format:'11v11',difficulty:'medium',duration:9999,drill,seed:1});
describe('dedicated training',()=>{
 it('starts a direct free kick with one attacker facing the goal and a three-player wall',()=>{
  const m=make('freeKick');expect(m.world.players.filter(p=>p.team===0)).toHaveLength(1);
  expect(m.human!.facing).toBe(0);expect(m.world.ball.pos.z).toBe(0);
  expect(m.world.players.filter(p=>p.team===1&&!p.isGK)).toHaveLength(3);expect(m.aimingFreeKick).toBe(true);
 });
 it('applies aim, elevation, curl and power to the actual strike',()=>{
  const m=make('freeKick');m.setFreeKickAim('side',.8);m.setFreeKickAim('height',2.2);m.setFreeKickAim('curl',-.8);m.setFreeKickAim('power',.8);
  expect(m.freeKickRequest()).toMatchObject({kind:'shot',height:2.2,curl:-.8,power:.8});expect(m.freeKickRequest().dir.z).toBeGreaterThan(0);
  m.requestFreeKick();for(let i=0;i<120&&m.phase==='restart';i++)m.step(1/120,emptyInput());
  expect(m.phase).toBe('playing');expect(m.world.ball.spin.y).toBeLessThan(0);expect(m.world.ball.vel.y).toBeGreaterThan(0);
 });
 it('limits aim values and does not rotate or walk the striker away from the ball',()=>{
  const m=make('freeKick');m.setFreeKickAim('power',4);m.setFreeKickAim('height',-5);expect(m.freeKickAim.power).toBe(.95);expect(m.freeKickAim.height).toBe(.15);
  const x=m.human!.pos.x,z=m.human!.pos.z;const f=emptyInput();f.move.z=1;
  for(let i=0;i<30;i++)m.step(1/120,f);
  expect(m.human!.pos.x).toBeCloseTo(x,1);expect(m.human!.pos.z).toBeCloseTo(z,1);expect(m.freeKickAim.side).toBeGreaterThan(0);
 });
 it('creates exactly one controlled attacker and one opposing goalkeeper; resets the duel',()=>{
  const m=make('oneOnOne');expect(m.world.players).toHaveLength(2);const h=m.human!,g=m.world.players.find(p=>p.isGK)!;
  expect(h.team).toBe(0);expect(g.team).toBe(1);expect(m.world.controllerId).toBe(h.id);
  h.place(m.pitch.length/2-9,0,0);m.world.ball.reset(h.footX(.7),h.footZ(.7));m.world.controllerId=h.id;m.world.possessionTeam=0;
  const before=g.pos.x;for(let i=0;i<180;i++)m.step(1/120,emptyInput());expect(g.pos.x<before-.5||g.anim===Anim.Dive||m.world.ball.heldBy===g.id).toBe(true);
  m.practiceReset();expect(m.human!.pos.x).toBeCloseTo(m.pitch.length/2-23);expect(m.world.controllerId).toBe(h.id);
 });
});