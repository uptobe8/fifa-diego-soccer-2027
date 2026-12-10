import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine } from '../src/audio/audio';
afterEach(()=>vi.unstubAllGlobals());
describe('native mobile sound path',()=>{
 it('starts a real media element in the activating call, sets playback session and respects mute',()=>{
  const media={loop:false,preload:'',paused:true,ended:false,readyState:4,error:null,muted:false,volume:0,play:vi.fn(async()=>{media.paused=false;}),pause:vi.fn(()=>{media.paused=true;}),setAttribute:vi.fn(),addEventListener:vi.fn()};
  const session={type:'auto'};
  vi.stubGlobal('navigator',{audioSession:session});vi.stubGlobal('Audio',class{constructor(){return media;}});
  const engine=new AudioEngine();engine.enableMobilePlayback('/assets/audio/');
  expect(session.type).toBe('playback');expect(media.play).toHaveBeenCalledOnce();expect(engine.nativeCrowdPlaying).toBe(true);
  engine.setVolumes(0,1,1);expect(media.muted).toBe(true);
  engine.suspend();expect(media.pause).toHaveBeenCalledOnce();
 });
});
