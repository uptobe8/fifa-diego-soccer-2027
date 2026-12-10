import { afterEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine } from '../src/audio/audio';
function context(initial='suspended') {
  const param=()=>({value:0,setTargetAtTime:vi.fn()});
  const node=()=>({gain:param(),threshold:param(),ratio:param(),connect:vi.fn(function(this:unknown){return this;})});
  const ctx={
    state:initial, currentTime:0, sampleRate:8, destination:{},
    resume:vi.fn(async()=>{ctx.state='running';}),
    createGain:node, createDynamicsCompressor:node,
    createBuffer:()=>({getChannelData:()=>new Float32Array(32)}),
    createBufferSource:()=>({...node(),buffer:null,start:vi.fn()}),
  };
  vi.stubGlobal('window',{AudioContext:class {constructor(){return ctx;}}});
  return ctx;
}
afterEach(()=>vi.unstubAllGlobals());
describe('mobile audio activation',()=>{
  it('resumes a newly created suspended context within the first gesture',()=>{
    const ctx=context(), engine=new AudioEngine();
    engine.unlock();
    expect(ctx.resume).toHaveBeenCalledTimes(1);
    expect(ctx.state).toBe('running');
  });
  it('retries an interrupted iOS context on a later gesture',()=>{
    const ctx=context('running'),engine=new AudioEngine();
    engine.unlock();ctx.state='interrupted';
    engine.unlock();
    expect(ctx.resume).toHaveBeenCalledTimes(1);
    expect(ctx.state).toBe('running');
  });
  it('keeps already running audio uninterrupted',()=>{
    const ctx=context('running'),engine=new AudioEngine();
    engine.unlock();engine.unlock();
    expect(ctx.resume).not.toHaveBeenCalled();
  });
});
