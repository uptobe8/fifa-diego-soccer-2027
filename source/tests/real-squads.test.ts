import { describe,it,expect } from 'vitest';
import { Match, type MatchOptions } from '../src/sim/match';
import { ALL_TEAMS } from '../src/sim/nations';
import data from '../src/data/real-squads/rosters.json';
const rosters=data as Record<string,{players:Array<{id:string;name:string;role:string;number:number|null;rating:number|null}>}>;
const home=rosters.CATM.players, away=rosters.CRMA.players;
const options={mode:'match',format:'11v11',difficulty:'medium',duration:300,replays:false,rosters:[home,away]} as unknown as MatchOptions;
describe('real squad integration',()=>{
 it('has a distinct sourced squad for every selectable team',()=>{
  expect(new Set(ALL_TEAMS.map(t=>t.short)).size).toBe(132);
  expect(Object.keys(rosters)).toHaveLength(132);
  for(const t of ALL_TEAMS){const r=rosters[t.short];expect(r.players.length).toBeGreaterThanOrEqual(11);expect(new Set(r.players.map(p=>p.id)).size).toBe(r.players.length);}
 });
 it('uses the selected named starter rather than a fictional identity',()=>{
  const keeper=home.filter(p=>p.role==='GK')[1];
  const m=new Match({...options,lineupIds:[[keeper.id],[]]} as unknown as MatchOptions);
  expect(m.world.players[0].name).toBe(keeper.name);
  expect(m.world.players[0].number).toBe(keeper.number);
  expect(m.world.players).toHaveLength(22);
  expect(m.world.players.every(p=>rosters[p.team===0?'CATM':'CRMA'].players.some(q=>q.name===p.name))).toBe(true);
 });
 it('keeps 22 slots, applies a replacement only during a stoppage, and excludes the outgoing player',()=>{
  const m=new Match(options);
  const x=m.world.players.find(p=>p.team===0&&p.role==='DEF')!;
  const active=new Set(m.world.players.filter(p=>p.team===0).map(p=>p.name));
  const next=home.find(p=>p.role==='DEF'&&!active.has(p.name))!;
  const old=x.name;
  const api=m as unknown as {requestSubstitution:(team:0|1,id:number,incoming:string)=>boolean; applyQueuedSubstitutions:()=>void; substitutions:[number,number]};
  expect(typeof api.requestSubstitution).toBe('function');
  m.phase='playing';expect(api.requestSubstitution(0,x.id,next.id)).toBe(true);api.applyQueuedSubstitutions();
  expect(m.world.players[x.id].name).toBe(old);
  m.phase='stoppage';api.applyQueuedSubstitutions();
  expect(m.world.players[x.id].name).toBe(next.name);expect(m.world.players[x.id].stamina).toBe(1);
  expect(m.world.players).toHaveLength(22);expect(api.substitutions[0]).toBe(1);
  expect(api.requestSubstitution(0,x.id,home.find(p=>p.name===old)!.id)).toBe(false);
 });
 it('preserves fallback identities for the original engine without squads',()=>{
  const m=new Match({mode:'match',format:'11v11',difficulty:'medium',duration:300});
  expect(m.world.players).toHaveLength(22);expect(m.world.players[0].name).toBe('L. Moreau');
 });
});
