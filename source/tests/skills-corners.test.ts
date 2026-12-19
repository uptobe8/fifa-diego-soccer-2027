import {describe,it,expect} from 'vitest';
import {Match} from '../src/sim/match';
import {emptyInput,humanCommand} from '../src/sim/human';
import {Anim,emptyCommand} from '../src/sim/player';
import {drills} from '../src/sim/development';
const make=()=>new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300,replays:false,seed:7});
const dt=1/120;
function setup(){const m=make(),w=m.world,h=m.human!,o=w.players.find(p=>p.team!==h.team&&!p.isGK)!;m.phase='playing';w.restrictTouchTo=null;w.secondTouchBan=null;for(const p of w.players)p.place(p.team===0?-25:25,p.index*2-12,0);h.place(20,0,0);o.place(22,0,Math.PI);w.ball.reset(20.55,0);w.clearPossession();w.controllerId=h.id;w.possessionTeam=h.team;return {m,w,h,o};}
function action(s:ReturnType<typeof setup>,technique:string,x=1,z=0){const f=emptyInput();f.technique=technique as NonNullable<typeof f.technique>;f.move={x,z};const commands=s.w.players.map(()=>emptyCommand());humanCommand(s.w,s.h,f,commands[s.h.id]);s.w.step(dt,commands);return commands;}
describe('football techniques and corner practice',()=>{
 it('exposes and executes a sideways feint without kicking the ball forward blindly',()=>{const s=setup();action(s,'feint',0,1);expect(s.h.anim).toBe(Anim.Skill);expect(s.w.ball.vel.z).toBeGreaterThan(1);expect(s.h.burst).toBeGreaterThan(0);});
 it('plays a nutmeg through a nearby facing opponent and briefly wrong-foots them',()=>{const s=setup();action(s,'nutmeg');expect(s.h.anim).toBe(Anim.Nutmeg);expect(s.w.ball.vel.x).toBeGreaterThan(4);expect(s.o.fooled).toBeGreaterThan(0);});
 it('lifts the ball and jumps when evading a sliding tackle',()=>{const s=setup();s.o.setAnim(Anim.Slide,1);s.o.animTime=.12;action(s,'flick');expect(s.h.anim).toBe(Anim.Flick);expect(s.w.ball.vel.y).toBeGreaterThan(3);expect(s.h.vy).toBeGreaterThan(0);});
 it('chips over the goalkeeper using actual ball physics',()=>{const s=setup();s.h.place(42,0,0);s.w.ball.reset(42.55,0);const c=action(s,'chip');expect(c[s.h.id].kick?.kind).toBe('chip');for(let i=0;i<70;i++)s.w.step(dt,s.w.players.map(()=>emptyCommand()));expect(s.w.lastKick?.kind).toBe('chip');expect(s.w.ball.pos.y).toBeGreaterThan(1);});
 for(const [name,anim,height] of [['bicycle',Anim.Bicycle,1.8],['scissors',Anim.Scissors,1.3],['header',Anim.Header,1.7]] as const)it('executes '+name+' as a directed aerial strike',()=>{const s=setup();s.w.controllerId=null;s.w.ball.reset(20.45,0,height);s.w.ball.vel.set(0,.1,0);action(s,name,1,.6);expect(s.h.anim).toBe(anim);for(let i=0;i<36;i++)s.w.step(dt,s.w.players.map(()=>emptyCommand()));expect(s.w.lastKick?.playerId).toBe(s.h.id);expect(s.w.ball.vel.x).toBeGreaterThan(5);expect(s.w.ball.vel.z).toBeGreaterThan(0);});
 it('does not execute an aerial bicycle kick on a ground ball',()=>{const s=setup();action(s,'bicycle');expect(s.h.anim).not.toBe(Anim.Bicycle);});
 it('sets up an actual corner with attacking teammates, crosses and automatically repeats',()=>{expect(drills).toHaveProperty('corner');const m=new Match({mode:'practice',format:'11v11',difficulty:'medium',duration:9999,drill:'corner',seed:1});expect(m.restart?.type).toBe('corner');expect(Math.abs(m.world.ball.pos.z)).toBeCloseTo(m.pitch.width/2-.4);expect(m.world.players.filter(p=>p.team===0)).toHaveLength(3);expect(m.requestCornerCross()).toBe(true);for(let i=0;i<180&&m.phase==='restart';i++)m.step(dt,emptyInput());expect(m.phase).toBe('playing');expect(m.world.lastKick?.kind).toBe('lob');expect(m.drill?.attempts).toBe(1);m.practiceReset();expect(m.restart?.type).toBe('corner');expect(m.human?.id).toBe(m.restart?.takerId);});
});
