import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CameraRig } from '../src/render/camera';
import { PITCHES, type MatchFormat } from '../src/sim/config';
const v=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z);
function frame(format:MatchFormat, x=0,z=0, aspect=16/9, mobile=false){
 const rig=new CameraRig(PITCHES[format],aspect);
 rig.mobileBroadcast=mobile; rig.mode='broadcast'; rig.cut();
 const ball=v(x,0.11,z);
 for(let i=0;i<240;i++)rig.update(1/60,{ball,ballVel:v(0,0,0),focus:ball,attackDir:1,players:[v(x-2,0,z),v(x+2,0,z)]});
 rig.camera.updateMatrixWorld();
 const foot=v(x,0,z).project(rig.camera), head=v(x,1.82,z).project(rig.camera);
 return {height:Math.abs(head.y-foot.y),ball:ball.clone().project(rig.camera),pos:rig.camera.position.clone(),fov:rig.camera.fov};
}
describe('11v11 broadcast zoom regression',()=>{
 it('full-size players should remain readable compared with 5v5',()=>{
  const five=frame('5v5'), eleven=frame('11v11');
  console.log('PLAYER_SCREEN_HEIGHT_RATIO',eleven.height/five.height);
  expect(eleven.height/five.height,'full-size players should remain readable').toBeGreaterThanOrEqual(0.82);
  expect(eleven.height/five.height).toBeLessThan(1.25);
 });
 it('11v11 uses an elevated sideline broadcast rather than a low end-on view',()=>{
  const rig=new CameraRig(PITCHES['11v11'],844/280);rig.mode='broadcast';rig.cut();
  const ball=v(0,0.11,0);
  for(let i=0;i<240;i++)rig.update(1/60,{ball,ballVel:v(0,0,0),focus:ball,attackDir:1});
  rig.camera.updateMatrixWorld();
  const dir=rig.camera.getWorldDirection(v(0,0,0));
  const l=v(-20,0,0).project(rig.camera),r=v(20,0,0).project(rig.camera);
  expect(rig.camera.position.y).toBeGreaterThanOrEqual(21);
  expect(Math.abs(dir.x)).toBeLessThan(0.01);
  expect(dir.y).toBeLessThan(-0.4);
  expect(Math.abs(l.y-r.y)).toBeLessThan(0.001);
  expect(Math.abs(r.x-l.x)).toBeGreaterThan(0.65);
 });
 it('mobile broadcast enlarges 11v11 players without changing the elevated angle or desktop geometry',()=>{
  const desk=frame('11v11',0,0,844/280),phone=frame('11v11',0,0,844/280,true);
  console.log('MOBILE_ZOOM_RATIO',phone.height/desk.height);
  const extra=phone.height/desk.height/1.1392282426253726;
  console.log('ADDITIONAL_MOBILE_ZOOM_RATIO',extra);
  expect(extra).toBeGreaterThanOrEqual(1.095);
  expect(extra).toBeLessThanOrEqual(1.105);
  expect(phone.height/desk.height).toBeGreaterThanOrEqual(1.12);
  expect(phone.height/desk.height).toBeLessThan(1.35);
  expect(phone.pos.y).toBeCloseTo(desk.pos.y,5);
  for(const f of ['3v3','5v5'] as const) {
    expect(frame(f,0,0,844/280,true).pos.toArray()).toEqual(frame(f,0,0,844/280).pos.toArray());
    expect(frame(f,0,0,844/280,true).fov).toEqual(frame(f,0,0,844/280).fov);
  }
  for(const aspect of [844/280,844/390])for(const x of [-51,0,51])for(const z of [-33,0,33]){
    const f=frame('11v11',x,z,aspect,true);
    expect(Math.abs(f.ball.x)).toBeLessThan(0.85);
    expect(Math.abs(f.ball.y)).toBeLessThan(0.85);
  }
 });
 it('keeps 3v3 and 5v5 camera geometry unchanged',()=>{
  const three=frame('3v3'),five=frame('5v5');
  expect(three.pos.z).toBeCloseTo((16+17)*(50/66)*0.95,6);
  expect(three.pos.y).toBeCloseTo(15*(50/66),6);
  expect(five.pos.z).toBeCloseTo(36.1,6);
  expect(five.pos.y).toBeCloseTo(15,6);
  expect(five.fov).toBeCloseTo(31.2,1);
 });
 it('keeps the ball visible at both touchlines and goal lines, including mobile landscape',()=>{
  for(const a of [16/9,844/390])for(const x of [-51,0,51])for(const z of [-33,0,33]){
   const f=frame('11v11',x,z,a);
   expect(Math.abs(f.ball.x)).toBeLessThan(0.85);
   expect(Math.abs(f.ball.y)).toBeLessThan(0.85);
  }
 });
});
