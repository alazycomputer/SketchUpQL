// SPDX-License-Identifier: GPL-3.0-or-later
import * as THREE from 'three';

function drawColor(record) {
  const c = record.color;
  return c ? new THREE.Color().setRGB(c.r / 255, c.g / 255, c.b / 255, THREE.SRGBColorSpace)
    : new THREE.Color(0xb8baba);
}

export function displayMaterial(record, source, mode) {
  if (!record.object.isMesh) {
    if (!['byTag','normalDepth','hiddenLine'].includes(mode)) return source;
    const m = source.clone();
    if (mode === 'byTag') m.color.copy(record.tagColor);
    else m.color.set(mode === 'normalDepth' ? 0x000000 : 0x26313a);
    m.vertexColors = false;
    return m;
  }

  const fallback = source.name === THREE.Loader.DEFAULT_MATERIAL_NAME && !source.userData.id;
  const color = fallback && !source.vertexColors ? drawColor(record) : source.color;
  if (mode === 'original') {
    if (!fallback) return source;
    const m = source.clone();
    m.color.copy(color); m.metalness = .04; m.roughness = .65;
    return m;
  }
  const side = source.side;
  switch (mode) {
    case 'shaded':
      return new THREE.MeshLambertMaterial({ color, side });
    case 'byTag':
      return new THREE.MeshLambertMaterial({ color: record.tagColor, side });
    case 'hiddenLine':
      return new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, side });
    case 'mono':
      return new THREE.MeshLambertMaterial({ color: 0xfffcf4, side });
    case 'normalDepth':
      return new THREE.MeshNormalMaterial({ side });
    case 'ghosted':
      return new THREE.MeshPhongMaterial({ color: 0xc5d4db, opacity: .32, transparent: true,
        depthWrite: false, shininess: 24, side });
    case 'wire':
      return new THREE.MeshBasicMaterial({ color: 0x364954, wireframe: true, side });
    default:
      throw new Error('Unsupported face style: ' + mode);
  }
}
