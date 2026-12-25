import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solarDirection } from '../Assets/solar.js';

test('solar preview uses east, north, up and solar noon', () => {
  const morning=solarDirection(81,360,0);
  const noon=solarDirection(81,720,0);
  const evening=solarDirection(81,1080,0);
  assert.ok(morning[0]>.999 && evening[0]<-.999);
  assert.ok(noon[2]>.999);
  assert.ok(solarDirection(81,720,Math.PI/4)[1]<0);
  assert.ok(solarDirection(81,720,-Math.PI/4)[1]>0);
});

test('sun path is normalized and changes with season', () => {
  for (const latitude of [-90,-45,0,35,90]) {
    for (const day of [1,81,172,355]) {
      for (const min of [0,360,721,1439])
        assert.ok(Math.abs(Math.hypot(...solarDirection(day,min,latitude*Math.PI/180))-1)<1e-8);
    }
  }
  assert.ok(solarDirection(172,0,Math.PI/2)[2]>0);
  assert.ok(solarDirection(355,720,Math.PI/2)[2]<0);
});
