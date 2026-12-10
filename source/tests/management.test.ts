import {describe,it,expect} from 'vitest';
import { CLUBS } from '../src/sim/nations';
const modules=import.meta.glob('../src/game/management.ts',{eager:true}) as Record<string,any>;
const api=()=>{const m=modules['../src/game/management.ts'];expect(typeof m?.Management,'Management modes must be available').toBe('function');return m;};
describe('persistent Diego competitions',()=>{
 it('runs a full double round robin and promotes or relegates across seasons',()=>{
  const {Management}=api();const m=new Management();m.createLeague('CATM');
  const first=m.state.league;expect(first.divisions.flat().length).toBe(26);
  expect(first.rounds[0].length).toBe(38);const pairs=new Set(first.rounds[0].flat().map((f:any)=>f.home+'-'+f.away));expect(pairs.size).toBe(380);
  const old=first.divisions.map((x:string[])=>[...x]);let n=0;
  while(m.next('league')){const f=m.next('league');expect(m.record(f,0,5,[])).toBe(true);expect(m.record(f,0,5,[])).toBe(false);n++;}
  expect(n).toBe(38);expect(m.table('league',0).every((x:any)=>x.played===38)).toBe(true);
  expect(m.advanceSeason('league')).toBe(true);expect(m.state.league.season).toBe(2);expect(m.state.league.divisions[1]).toContain('CATM');expect(m.state.league.divisions.flat().length).toBe(old.flat().length);
 });
 it('supports transfers, actual roster changes, match earnings and player evolution in career',()=>{
  const {Management}=api();const m=new Management();m.createCareer('CATM');
  const before=m.state.career.budget;const player=m.market('career','',0).find((x:any)=>x.team!=='CATM'&&x.price<=before);
  expect(player).toBeTruthy();expect(m.buy('career',player.key)).toBe(true);expect(m.state.career.budget).toBe(before-player.price);expect(m.squad('career').some((x:any)=>x.id===player.player.id)).toBe(true);expect(m.buy('career',player.key)).toBe(false);
  const f=m.next('career');const id=m.squad('career')[0].id;expect(m.record(f,3,0,[id])).toBe(true);expect(m.state.career.xp[id]).toBeGreaterThan(0);expect(m.state.career.budget).toBeGreaterThan(before-player.price);
  const saved=m.state;const restored=new Management(JSON.parse(JSON.stringify(saved)));expect(restored.state.career.budget).toBe(saved.career.budget);expect(restored.next('career').id).not.toBe(f.id);
 });
 it('earns spendable virtual coins and builds a cross-club team without duplicate purchases',()=>{
  const {Management}=api();const m=new Management();m.createUltimate('CATM');const before=m.state.ultimate.coins;
  const f=m.next('ultimate');expect(m.record(f,2,1,[])).toBe(true);expect(m.state.ultimate.coins).toBeGreaterThan(before);
  const p=m.market('ultimate','',0).find((x:any)=>x.team!=='CATM'&&x.price<=m.state.ultimate.coins);expect(p).toBeTruthy();expect(m.buy('ultimate',p.key)).toBe(true);expect(m.buy('ultimate',p.key)).toBe(false);expect(m.squad('ultimate').some((x:any)=>x.id===p.player.id)).toBe(true);
  expect(m.record(f,2,1,[])).toBe(false);expect(m.state.ultimate.played).toBe(1);expect(m.setUltimateName('Diego FC')).toBe(true);expect(m.setUltimateName('<script>')).toBe(false);expect(new Management(m.state).state.ultimate.teamName).toBe('Diego FC');expect(m.squad('ultimate').length).toBeGreaterThanOrEqual(11);
 });
 it('keeps all 78 clubs in one regional competition each',()=>{const {regions}=api();expect(regions().flatMap((x:any)=>x.teams).sort()).toEqual(CLUBS.map(x=>x.short).sort());});
});