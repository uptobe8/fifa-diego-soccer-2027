import {describe,it,expect} from 'vitest';
import {Match} from '../src/sim/match';
import {emptyInput,humanCommand} from '../src/sim/human';
import {Anim,emptyCommand} from '../src/sim/player';
function attempt(seed:number,near:boolean){const m=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300,replays:false,seed});const w=m.world,h=m.human!;m.phase='playing';w.restrictTouchTo=null;w.secondTouchBan=null;for(const p of w.players)p.place(p.team===h.team?-40:40,p.index*2-12,0);h.place(20,0,0);const o=w.players.find(p=>p.team!==h.team&&!p.isGK)!;if(near)o.place(22,0,Math.PI);w.ball.reset(20.55,0);w.clearPossession();w.controllerId=h.id;w.possessionTeam=h.team;const f=emptyInput();f.buttons.skill.pressed=true;f.move={x:1,z:0};const cs=w.players.map(()=>emptyCommand());humanCommand(w,h,f,cs[h.id]);w.step(1/120,cs);return {h,w,o};}
describe('single regate control',()=>{
 it('randomly uses all three configured dribbles against a suitable defender',()=>{const kinds=new Set<Anim>();for(let i=1;i<=80;i++){const {h}=attempt(i,true);kinds.add(h.anim);}expect(kinds).toContain(Anim.Skill);expect(kinds).toContain(Anim.Nutmeg);expect(kinds).toContain(Anim.Flick);});
 it('never attempts a caño into empty space and always moves the ball',()=>{for(let i=1;i<=30;i++){const {h,w}=attempt(i,false);expect([Anim.Skill,Anim.Flick]).toContain(h.anim);expect(w.ball.speed).toBeGreaterThan(1);}});
});