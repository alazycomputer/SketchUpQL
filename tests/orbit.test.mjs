import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OrthographicCamera, PerspectiveCamera, Ray, Vector3 } from 'three';
import { groundPivot, orbitAround } from '../Assets/sketchup-orbit.js';

function upright(camera) {
  camera.updateMatrixWorld();
  const right = new Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  assert.ok(Math.abs(right.z) < 1e-9, 'horizon rolled');
  assert.ok(up.z > 0, 'camera flipped');
}

for (const projection of ['perspective', 'parallel']) {
  test(projection + ' orbit keeps the picked point fixed, including after a saved scene', () => {
    const camera = projection === 'perspective'
      ? new PerspectiveCamera(45, 1.5, 0.01, 1000)
      : new OrthographicCamera(-9, 9, 6, -6, 0.01, 1000);
    const target = new Vector3(1, 2, 0);
    const pivot = new Vector3(4, 1, 1.5);
    camera.position.set(1, -10, 5);
    // Saved scenes supply a camera-local up vector instead of the blue world axis.
    camera.up.set(0, 5, 12).normalize();
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const start = pivot.clone().project(camera);
    const distance = camera.position.distanceTo(pivot);
    const z = camera.position.z;
    assert.ok(Math.abs(start.x) > .2);
    for (const [dx, dy] of [[72, 0], [0, 36], [-53, -27], [120, 10]]) {
      const previous = camera.quaternion.clone();
      orbitAround(camera, target, pivot, dx, dy, 720);
      upright(camera);
      assert.ok(previous.angleTo(camera.quaternion) > .01);
      if (!dy) assert.ok(Math.abs(camera.position.z - z) < 1e-9);
      assert.ok(Math.abs(camera.position.distanceTo(pivot) - distance) < 1e-9);
      assert.ok(pivot.clone().project(camera).distanceTo(start) < 1e-9);
      const direction = target.clone().sub(camera.position).normalize();
      assert.ok(direction.distanceTo(camera.getWorldDirection(new Vector3())) < 1e-9);
    }
  });
}

test('extreme vertical drags never invert the ground or introduce roll', () => {
  const camera = new PerspectiveCamera();
  const target = new Vector3();
  camera.position.set(0, -10, 2);
  camera.up.set(0, 0, 1);
  camera.lookAt(target);
  for (const dy of [5000, -10000, 10000, -15]) {
    orbitAround(camera, target, target.clone(), 37, dy, 720);
    upright(camera);
  }
});

test('empty-space orbit uses nearby ground and rejects sky or grazing rays', () => {
  for (const camera of [new PerspectiveCamera(45), new OrthographicCamera(-9, 9, 6, -6)]) {
    camera.position.set(0, -10, 5);
    const target = new Vector3();
    const ground = new Vector3(-2, 1, -1);
    const ray = new Ray(camera.position, ground.clone().sub(camera.position).normalize());
    assert.ok(groundPivot(camera, target, ray, ground.z).distanceTo(ground) < 1e-9);
    for (const z of [1, 0, -1e-6]) {
      ray.direction.set(0, 1, z).normalize();
      assert.equal(groundPivot(camera, target, ray, ground.z), null);
    }
  }
});
