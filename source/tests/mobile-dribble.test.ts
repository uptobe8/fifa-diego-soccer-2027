import { describe, expect, it } from 'vitest';
import { makeMatch } from './helpers';
import { SIM_DT } from '../src/sim/config';
import { consumeEdges, emptyInput, humanCommand } from '../src/sim/human';
import { emptyCommand } from '../src/sim/player';
describe('mobile close-control in full-size matches',()=>{
  it('does not turn a full mobile joystick into a heavy sprint touch while carrying',()=>{
    const m=makeMatch({format:'11v11'}),w=m.world,p=w.players.find(x=>x.team===0&&!x.isGK)!;
    m.setHuman(p.id);w.controllerId=p.id;
    const f=emptyInput();f.defendScheme='direct';f.move={x:1,z:0};f.sprint=true;
    const cmd=emptyCommand();humanCommand(w,p,f,cmd);
    expect(cmd.sprint).toBe(false);expect(cmd.move.x).toBe(1);
    w.controllerId=null;humanCommand(w,p,f,cmd);expect(cmd.sprint).toBe(true);
    w.controllerId=p.id;f.defendScheme='pad';humanCommand(w,p,f,cmd);expect(cmd.sprint).toBe(true);
  });
  it('runs continuously with the ball in 11v11 open space',()=>{
    const m=makeMatch({format:'11v11',seed:42,difficulty:'easy'}),w=m.world;
    (m as unknown as {phase:string}).phase='playing';w.restrictTouchTo=null;
    const p=w.players.find(x=>x.team===0&&!x.isGK)!;m.setHuman(p.id);
    for(const q of w.players)if(q!==p)q.place(q.team===0?-47:47,q.id%2?31:-31,0);
    p.place(-20,0,0);w.ball.reset(p.footX(0.5),0);
    const input=emptyInput();input.defendScheme='direct';input.move={x:1,z:0};input.sprint=true;
    let maxGap=0;
    for(let i=0;i<Math.round(4/SIM_DT);i++){
      m.step(SIM_DT,input);consumeEdges(input);
      maxGap=Math.max(maxGap,Math.hypot(w.ball.pos.x-p.pos.x,w.ball.pos.z-p.pos.z));
    }
    console.log('MOBILE_DRIBBLE_11V11',JSON.stringify({distance:p.pos.x+20,gap:maxGap,carrier:w.controllerId,player:p.id}));
    expect(p.pos.x).toBeGreaterThan(-2);
    expect(w.controllerId).toBe(p.id);expect(maxGap).toBeLessThan(2.2);
  });
});
