// SPDX-License-Identifier: GPL-3.0-or-later
import { MOUSE, Plane, Vector3, MathUtils } from 'three';

const vertical = new Vector3(0, 0, 1);
const pole = Math.PI / 2 - 1e-5;

// Reject sky and grazing rays. A pivot kilometres away can fling the model
// out of frame with a movement of just a few pixels.
export function groundPivot(camera, target, ray, groundZ) {
  const hit = ray.intersectPlane(new Plane(vertical, -groundZ), new Vector3());
  if (!hit) return null;
  const span = camera.isOrthographicCamera
    ? (camera.top - camera.bottom) / camera.zoom
    : 2 * camera.position.distanceTo(target) * Math.tan(MathUtils.degToRad(camera.getEffectiveFOV() / 2));
  return hit.distanceTo(target) <= span * 1.5 ? hit : null;
}

// The optical target stays on the viewing axis. It is generally NOT the
// point picked on the model. Rotate the entire camera frame about that point
// to keep its screen projection fixed, including in parallel projection.
export function orbitAround(camera, target, pivot, dx, dy, height) {
  const offset = camera.position.clone().sub(target);
  const radians = Math.PI / Math.max(1, height);
  const azimuth = Math.atan2(offset.x, -offset.y) - dx * radians;
  const elevation = MathUtils.clamp(
    Math.atan2(offset.z, Math.hypot(offset.x, offset.y)) + dy * radians, -pole, pole);
  const distance = offset.length();
  offset.set(Math.sin(azimuth) * Math.cos(elevation), -Math.cos(azimuth) * Math.cos(elevation),
    Math.sin(elevation)).multiplyScalar(distance);

  // A saved scene's image-up vector may be tilted. Level it on first
  // rotation, but keep the authored framing intact until the user drags.
  const before = camera.quaternion.clone().invert();
  const eye = camera.position.clone().sub(pivot);
  camera.up.copy(vertical);
  camera.position.copy(target).add(offset);
  camera.lookAt(target);
  camera.position.copy(eye.applyQuaternion(before).applyQuaternion(camera.quaternion)).add(pivot);
  target.copy(camera.position).sub(offset);
  camera.updateMatrixWorld();
}

// Keep OrbitControls for zoom, pan and multitouch. Override its rotation
// gesture so one raycast at press time supplies a fixed pivot for the drag.
export function bindSketchUpOrbit(canvas, { getControls, pickPivot, onStart }) {
  let drag;
  function down(event) {
    const controls = getControls();
    const touch = event.pointerType === 'touch';
    if (touch && !event.isPrimary) { drag = null; return; }
    const button = ['LEFT', 'MIDDLE', 'RIGHT'][event.button];
    if (!controls.enabled || (!touch && controls.mouseButtons[button] !== MOUSE.ROTATE)) return;
    if (!touch) {
      event.preventDefault();
      event.stopImmediatePropagation();
      canvas.setPointerCapture(event.pointerId);
    } else {
      // Keep both touch positions tracked for a subsequent pinch.
      controls.touches.ONE = null;
    }
    onStart?.();
    controls.dispatchEvent({ type: 'start' });
    controls.object.updateMatrixWorld();
    drag = { controls, id: event.pointerId, x: event.clientX, y: event.clientY,
      pivot: pickPivot(event) ?? controls.target.clone() };
  }
  function move(event) {
    if (!drag || event.pointerId !== drag.id || drag.controls !== getControls()) return;
    const { controls, pivot, x, y } = drag;
    const dx = event.clientX - x, dy = event.clientY - y;
    if (!dx && !dy) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (event.shiftKey || (event.buttons & 5) === 5) {
      controls.pan(dx, dy);
    } else {
      orbitAround(controls.object, controls.target, pivot, dx, dy, canvas.clientHeight);
      controls.update();
    }
  }
  function end(event) {
    if (!drag || event.pointerId !== drag.id) return;
    drag.controls.dispatchEvent({ type: 'end' });
    drag = null;
  }
  const listeners = { pointerdown: down, pointermove: move, pointerup: end, pointercancel: end, lostpointercapture: end };
  for (const [name, fn] of Object.entries(listeners)) canvas.addEventListener(name, fn, true);
  return () => {
    for (const [name, fn] of Object.entries(listeners)) canvas.removeEventListener(name, fn, true);
    drag = null;
  };
}
