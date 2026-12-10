import { describe,it,expect } from 'vitest';
import { Match } from '../src/sim/match';
import { emptyInput } from '../src/sim/human';
import { Frame,PF,P_STRIDE,FLAG_HUMAN } from '../src/game/frames';
import { captureSnapshot,applySnapshot,safeInput,mergeInput,markLocal } from '../src/online/protocol';
describe('private two-human match',()=>{
 it('gives both teams distinct human control and respects away commands',()=>{
  const m=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300,twoHumans:true,replays:false,autoSwitch:false});
  expect(m.humanId).not.toBeNull();expect(m.awayHumanId).not.toBeNull();
  const a=m.world.players[m.awayHumanId!];expect(a.team).toBe(1);expect(a.humanControlled).toBe(true);
  m.phase='playing';m.restart=null;m.world.restrictTouchTo=null;
  const x=a.pos.x,z=a.pos.z;const f=emptyInput();f.move.z=1;
  for(let i=0;i<60;i++)m.step(1/120,emptyInput(),f);
  expect(Math.hypot(a.pos.x-x,a.pos.z-z)).toBeGreaterThan(.6);
 });
 it('keeps individual mode single-human',()=>{const m=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300});expect(m.awayHumanId).toBeNull();expect(m.world.players.filter(p=>p.humanControlled)).toHaveLength(1);});
 it('copies authoritative frames and selects only the guest marker',()=>{
  const host=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300,twoHumans:true});host.score[1]=2;
  const guest=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300});
  const f=new Frame(22),out=new Frame(22);f.capture(host);markLocal(f,host.humanId);
  applySnapshot(guest,out,captureSnapshot(host,f,[]),1);
  expect(guest.score).toEqual([0,2]);expect(guest.humanId).toBe(host.awayHumanId);
  expect(Array.from({length:22},(_,i)=>out.players[i*P_STRIDE+PF.Flags]&FLAG_HUMAN).filter(Boolean)).toHaveLength(1);
  expect(out.players[host.awayHumanId!*P_STRIDE+PF.Flags]&FLAG_HUMAN).toBeTruthy();
 });
 it('bounds remote input and retains short press/release edges',()=>{const a=emptyInput(),b=emptyInput();a.buttons.pass.pressed=true;b.buttons.pass.released=true;const c=mergeInput(a,b);expect(c.buttons.pass.pressed&&c.buttons.pass.released).toBe(true);expect(Math.hypot(safeInput({move:{x:50,z:-50}}).move.x,safeInput({move:{x:50,z:-50}}).move.z)).toBeCloseTo(1);});
});
