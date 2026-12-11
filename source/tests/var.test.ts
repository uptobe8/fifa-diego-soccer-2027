import {describe,it,expect} from 'vitest';
import {Match} from '../src/sim/match';
describe('VAR evidence',()=>{
 it('freezes positions when the pass is made, not when the receiver touches it',()=>{
 const m=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300});
 const a=m.world.players.find(p=>p.team===0&&!p.isGK)!,b=m.world.players.find(p=>p.team===0&&!p.isGK&&p!==a)!;const dir=m.world.attackDir(0);
 for(const p of m.world.players) p.pos.set(p.team===1?10*dir:-10*dir,0);
 b.pos.set(20*dir,4);m.world.ball.pos.x=0;
 (m as any).snapshotOffside(a);b.pos.set(-4*dir,4);(m as any).offsideOffence(b);
 const review=(m as any).reviews?.at(-1);expect(review,'Missing VAR review of the offside').toBeDefined();expect(review.kind).toBe('offside');expect(review.playerX).toBe(20*dir);expect(review.lineX).toBe(10*dir);expect(review.margin).toBeCloseTo(10);expect(review.players.find((p:any)=>p.id===b.id).x).toBe(20*dir);
 });
});
