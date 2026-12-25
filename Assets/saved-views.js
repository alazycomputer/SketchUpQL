// SPDX-License-Identifier: GPL-3.0-or-later
// SketchUp cameras use inches and Z-up even when geometry is in glTF units.
export function cameraView(page) {
  if (!page?.eye || !page.target || !page.up) return null;
  const metres = x => x * .0254;
  const location = page.eye.map(metres), target = page.target.map(metres);
  const direction = target.map((x,i) => x - location[i]);
  const distance = Math.hypot(...direction);
  const near = Math.max(.00001, distance / 5000);
  const far = Math.max(1000, distance * 1000);
  const fov = page.fov > 0 && page.fov < 179 ? page.fov : 35;
  const half = page.parallel ? metres(page.orthoHeight)/2 : near * Math.tan(fov*Math.PI/360);
  const view = {name:page.name, location, target, direction, up:page.up, parallel:!!page.parallel,
    selected:page.selected, hiddenLayers:page.useHiddenLayers === false ? null : page.hiddenLayers,
    frustum:{near,far,left:-half,right:half,bottom:-half,top:half}};
  return usableView(view) ? view : null;
}

export function usableView(view) {
  const vector = v => Array.isArray(v) && v.length === 3 && v.every(n => Number.isFinite(n) && Math.abs(n) < 1e30);
  if (!view || !vector(view.location) || !vector(view.direction) || !vector(view.up)) return false;
  const [x,y,z] = view.direction, [a,b,c] = view.up;
  if (Math.hypot(y*c-z*b,z*a-x*c,x*b-y*a) < 1e-10) return false;
  const f = view.frustum;
  return f && ['left','right','top','bottom','near','far'].every(k => Number.isFinite(f[k]))
    && f.right > f.left && f.top > f.bottom && f.near > 0 && f.far > f.near;
}
