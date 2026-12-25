// SPDX-License-Identifier: GPL-3.0-or-later
import * as THREE from 'three';

function drawColor(record) {
  const c = record.color;
  return c ? new THREE.Color().setRGB(c.r / 255, c.g / 255, c.b / 255, THREE.SRGBColorSpace)
    : new THREE.Color(0xb8baba);
}

export function displayMaterial(record, source, mode) {
  if (!record.object.isMesh) {
    if (!['color','arctic','pen'].includes(mode)) return source;
    const m = source.clone();
    m.color.copy(mode === 'color' ? record.autoColor : new THREE.Color(0x53616a));
    if (mode === 'pen') m.color.set(0x000000);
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
  if (mode === 'flat') {
    return new THREE.MeshBasicMaterial({
      color, map: source.map, vertexColors: source.vertexColors, toneMapped: false,
      side: source.side, opacity: source.opacity, transparent: source.transparent,
      alphaMap: source.alphaMap, alphaTest: source.alphaTest, depthWrite: source.depthWrite
    });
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
    case 'pen':
      return new THREE.MeshNormalMaterial({ side });
    case 'ghosted':
      return new THREE.MeshPhongMaterial({ color: 0xc5d4db, opacity: .32, transparent: true,
        depthWrite: false, shininess: 24, side });
    case 'arctic':
      return new THREE.MeshStandardMaterial({ color: 0xf2f2ef, roughness: 1, side });
    case 'wire':
      return new THREE.MeshBasicMaterial({ color: 0x364954, wireframe: true, side });
    case 'color':
      return new THREE.MeshStandardMaterial({ color: record.autoColor, roughness: .48, side });
    default:
      return new THREE.MeshStandardMaterial({ color: 0xc8d2db, metalness: .08, roughness: .42, side });
  }
}
