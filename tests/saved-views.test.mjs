import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraView, usableView } from '../Assets/saved-views.js';

test('scene camera uses metres, vertical FOV, parallel height and visibility', () => {
  const page = {eye:[100,0,0],target:[0,0,0],up:[0,0,1],fov:60,hiddenLayers:['Roof']};
  const view = cameraView(page);
  assert.deepEqual(view.location,[2.54,0,0]);
  assert.deepEqual(view.hiddenLayers,['Roof']);
  assert.ok(Math.abs(view.frustum.top/view.frustum.near-Math.tan(Math.PI/6)) < 1e-10);
  const plan = cameraView({...page,parallel:true,orthoHeight:200,useHiddenLayers:false});
  assert.equal(plan.frustum.top,2.54);
  assert.equal(plan.hiddenLayers,null);
  assert.equal(cameraView({...page,eye:page.target}),null);
  assert.equal(cameraView(null),null);
});

test('rejects missing, degenerate and non-finite camera frames', () => {
  const view = {location:[5,0,0], direction:[-1,0,0], up:[0,0,1],
    frustum:{left:-2,right:1,bottom:-1,top:1,near:1,far:20}};
  assert.ok(usableView(view));
  for (const invalid of [null, {}, {...view, up:view.direction}, {...view, location:[Infinity,0,0]},
    {...view, frustum:{...view.frustum, near:0}}]) assert.ok(!usableView(invalid));
});
