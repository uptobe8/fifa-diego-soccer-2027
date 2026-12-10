import { describe,it,expect } from 'vitest';
import { Player,emptyCommand } from '../src/sim/player';
import { Match } from '../src/sim/match';
import { REAL_ROSTERS } from '../src/sim/rosters';
import { DEFAULT_SETTINGS,sanitizeSettings } from '../src/game/settings';
import { Frame } from '../src/game/frames';
import { ReplayDirector } from '../src/game/replay';
import { summariseMatch,recordMatch,emptyProgress } from '../src/game/progress';
describe('Diego Cup additions',()=>{
 it('exposes stable differentiated attributes for real roster players',()=>{
  const m=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300,rosters:[REAL_ROSTERS.CATM.players,REAL_ROSTERS.CRMA.players]});
  const p=m.world.players.filter(x=>x.rosterId);
  expect(p.length).toBe(22);
  const a=p.map(x=>(x as any).attributes);
  expect(a.every(x=>x&&['pace','dribbling','shooting','defending','stamina'].every(k=>x[k]>=0&&x[k]<=99))).toBe(true);
  expect(new Set(a.map(x=>JSON.stringify(x))).size).toBeGreaterThan(1);
 });
 it('applies different sprint pace and preserves neutral fictional physics',()=>{
  const a=new Player(0,0,'FWD',9,'Fast',0),b=new Player(1,0,'GK',1,'Keeper',1);a.rosterId='fast';b.rosterId='keeper';a.rating=90;b.rating=60;
  const cmd=emptyCommand();cmd.move.set(1,0);cmd.sprint=true;
  for(let i=0;i<240;i++){a.move(cmd,1/120,false);b.move(cmd,1/120,false);}
  expect(a.speed).toBeGreaterThan(b.speed);
 });
 it('keeps fictional players neutral',()=>{
  const p=new Player(0,0,'FWD',9,'Test',0);
  expect((p as any).attributes.pace).toBe(75);
 });
 it('allows explicit celebration only for the scoring side',()=>{
  const m=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300});m.phase='goal';m.lastGoalTeam=0;m.lastScorer=1;
  m.celebration={style:'armsUp',intensity:'normal',duration:2};
  expect((m as any).selectCelebration?.(1,'fistPump')).toBe(false);
  expect((m as any).selectCelebration?.(0,'fistPump')).toBe(true);
  expect(m.celebration.style).toBe('fistPump');
 });
 it('accepts weather and narration settings while keeping clear default',()=>{
  expect((DEFAULT_SETTINGS as any).weather).toBe('clear');
  expect((sanitizeSettings({weather:'snow',narrator:true}) as any).weather).toBe('snow');
  expect((sanitizeSettings({weather:'invalid'}) as any).weather).toBeUndefined();
 });
 it('allows half-speed playback without changing live simulation',()=>{
  const frames=Array.from({length:120},(_,i)=>{const f=new Frame(2);f.time=i/60;return f;});
  const a=new ReplayDirector(frames),b=new ReplayDirector(frames);
  (b as any).playbackRate=.5;
  const x=a.update(.2,false)!,y=b.update(.2,false)!;
  expect(y.index).toBeLessThan(x.index);
 });
 it('records an online visitor victory from their own perspective',()=>{
  const m=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300});m.score[0]=1;m.score[1]=3;
  const s=summariseMatch(m,{id:'online-test',team:'CRMA',opponent:'CATM',finishedAt:new Date(0),seat:1,online:true} as any);
  expect([s.goalsFor,s.goalsAgainst,s.winner]).toEqual([3,1,0]);
  const r=recordMatch(emptyProgress(),s);expect(r.progress.stats.won).toBe(1);expect(r.progress.history[0].team).toBe('CRMA');
 });
});
