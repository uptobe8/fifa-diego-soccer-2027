import {describe,it,expect} from 'vitest';
import {Match} from '../src/sim/match';
import {passRequest,emptyInput} from '../src/sim/human';
import {emptyCommand} from '../src/sim/player';
const setup=()=>{const m=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300,replays:false,seed:7}),w=m.world,h=m.human!;m.phase='playing';w.restrictTouchTo=null;w.secondTouchBan=null;for(const p of w.players)p.place(p.team===h.team?-42:45,p.index*2-12,0);h.place(0,0,0);w.ball.reset(.55,0);w.clearPossession();w.controllerId=h.id;w.possessionTeam=h.team;const allies=w.players.filter(p=>p.team===h.team&&p.id!==h.id&&!p.isGK);return {m,w,h,allies};};
describe('assisted passes',()=>{
 it('passes to an available nearby teammate even if the joystick points between players',()=>{const {w,h,allies}=setup();allies[0].place(0,8,0);const k=passRequest(w,h,'pass',.12,1,0);expect(k.receiver).toBe(allies[0].id);expect(k.target!.z).toBeCloseTo(8);});
 it('selects a teammate behind the passer when there is no directional input',()=>{const {w,h,allies}=setup();allies[0].place(-6,0,0);allies[1].place(17,0,0);const k=passRequest(w,h,'pass',.12,1,0,true);expect(k.receiver).toBe(allies[0].id);});
 it('updates the target at foot contact after the receiver changes position',()=>{const {w,h,allies}=setup();const a=allies[0];a.place(12,0,0);const k=passRequest(w,h,'pass',.12,1,0);expect(k.receiver).toBe(a.id);a.place(12,5,0);w.applyKick(h,k,false);expect(w.ball.vel.z/w.ball.vel.x).toBeGreaterThan(.30);});
 it('completes a normal grounded pass to a stationary teammate in open space',()=>{const {w,h,allies}=setup();const a=allies[0];a.place(14,0,Math.PI);w.applyKick(h,passRequest(w,h,'pass',.12,1,0),false);let received=false;for(let i=0;i<360;i++){w.step(1/120,w.players.map(()=>emptyCommand()));if(w.controllerId===a.id){received=true;break;}}expect(received).toBe(true);});
 it('does not select a sent-off teammate',()=>{const {w,h,allies}=setup();allies[0].place(5,0,0);allies[0].sentOff=true;allies[1].place(10,2,0);expect(passRequest(w,h,'pass',.12,1,0).receiver).toBe(allies[1].id);});
});
