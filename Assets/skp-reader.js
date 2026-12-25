// SPDX-License-Identifier: GPL-3.0-or-later
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cameraView } from './saved-views.js';
import { t } from './language.js';

function decode(buffer, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const worker = new Worker('./skp-worker.bundle.js', {type:'module'});
    const abort = () => finish(reject, signal.reason);
    function finish(callback, value) {
      signal.removeEventListener('abort', abort);
      worker.terminate();
      callback(value);
    }
    signal.addEventListener('abort', abort, {once:true});
    worker.onerror = worker.onmessageerror = () => finish(reject, new Error(t('decoderFailed')));
    worker.onmessage = ({data}) => data.error
      ? finish(reject, new Error(t('parseError') + ' ' + data.error))
      : finish(resolve, data);
    worker.postMessage(buffer, [buffer]);
  });
}

async function readTextures(images, warnings, signal) {
  const maps = [];
  for (const image of images) {
    if (signal.aborted) {
      for (const map of maps) map?.image.close();
      signal.throwIfAborted();
    }
    try {
      const bitmap = await createImageBitmap(new Blob([image.data], {type:image.mimeType}),
        {premultiplyAlpha:'none', colorSpaceConversion:'none'});
      const map = new THREE.Texture(bitmap);
      map.flipY = false;
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.needsUpdate = true;
      maps.push(map);
    } catch {
      maps.push(null);
      warnings.push('Unreadable embedded texture: ' + image.filename);
    }
  }
  return maps;
}

function makeMaterial(source, textures) {
  const pbr = source.pbrMetallicRoughness;
  const [r,g,b,opacity] = pbr.baseColorFactor;
  const map = textures[pbr.baseColorTexture?.index] || null;
  const transparent = opacity < 1;
  return new THREE.MeshStandardMaterial({
    name:source.name || '', map, opacity, transparent, depthWrite:!transparent,
    // Textured paints carry their average RGB as the fallback colour.
    color:map && !source.extras?.sketchup?.colorized ? new THREE.Color(0xffffff)
      : new THREE.Color().setRGB(r,g,b,THREE.SRGBColorSpace),
    alphaTest:map ? .02 : 0, roughness:pbr.roughnessFactor, metalness:pbr.metallicFactor,
    side:source.doubleSided ? THREE.DoubleSide : THREE.FrontSide
  });
}

// One selectable mesh per placement, even with several paints and back faces.
// Share its geometry between matching instances and preserve material groups.
function buildMesh(resource, materials) {
  const parts = [], paints = [];
  for (const p of resource.primitives) {
    if (!p.indices.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(p.positions,3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(p.normals,3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(p.uvs,2));
    geometry.setIndex(new THREE.BufferAttribute(p.indices,1));
    parts.push(geometry);
    paints.push(materials[p.materialIndex]);
  }
  if (!parts.length) return null;
  return parts.length === 1 ? new THREE.Mesh(parts[0],paints[0])
    : new THREE.Mesh(mergeGeometries(parts,true),paints);
}

export async function readSketchUp(buffer, signal) {
  const {result, warnings} = await decode(buffer, signal);
  const textures = await readTextures(result.textures, warnings, signal);
  const model = new THREE.Group();
  try {
    signal.throwIfAborted();
    const materials = result.gltfMaterials.map(source => makeMaterial(source, textures));
    const meshes = new Map(result.meshResources.map(r => [r.id, buildMesh(r, materials)]));
    const lines = new Map();
    const lineMaterial = new THREE.LineBasicMaterial({color:0x40515b, toneMapped:false});
    for (const resource of result.curveResources || []) {
      const byLayer = new Map();
      for (const curve of resource.curves) {
        const points = curve.pointsM;
        if (points.length < 2) continue;
        if (!byLayer.has(curve.layer)) byLayer.set(curve.layer,[]);
        const vertices = byLayer.get(curve.layer);
        for (let i=1;i<points.length;i++) vertices.push(...points[i-1], ...points[i]);
        if (curve.closed) vertices.push(...points.at(-1), ...points[0]);
      }
      lines.set(resource.id, Array.from(byLayer, ([layer,vertices]) => {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
        return {layer, line:new THREE.LineSegments(geometry,lineMaterial)};
      }));
    }

    const layers = [], ids = new Map();
    function tag(name) {
      name ||= 'Layer0';
      if (!ids.has(name)) {
        const id = layers.length;
        const [r,g,b] = result.layerColors?.[name] ?? [145,155,161];
        ids.set(name,id);
        layers.push({id, name, visible:result.layerHidden[name] !== true, color:{r,g,b}});
      }
      return ids.get(name);
    }
    for (const name of Object.keys(result.layerHidden)) tag(name);
    // Collapse the parent transforms, retaining the tag path of every instance.
    // Model coordinates use Z-up metres. OpenSKP mesh buffers use Y-up metres.
    const basis = new THREE.Matrix4().makeRotationX(Math.PI/2);
    function visit(node, parent, ancestors, parentHidden, path) {
      const placement = parent.clone().multiply(new THREE.Matrix4().fromArray(node.matrix));
      const hidden = parentHidden || !!node.hidden;
      const current = tag(node.layer);
      const isRoot = node === result.sceneHierarchy;
      const label = isRoot ? '' : node.name || node.definitionName;
      const name = [path,label].filter(Boolean).join(' / ');
      const chain = !isRoot && current !== tag('Layer0') && !ancestors.includes(current)
        ? ancestors.concat(current) : ancestors;
      function place(template, layerIndex, objectType) {
        const o = template.clone(false);
        o.matrixAutoUpdate = false;
        o.matrix.copy(placement);
        o.name = name || (o.isLine ? 'Edges' : 'Model geometry');
        const color = (Array.isArray(o.material) ? o.material[0] : o.material).color.getHex();
        const drawColor = {r:color >> 16, g:(color >> 8) & 255, b:color & 255};
        o.userData = {objectType, attributes:{
          id:node.guid || o.name, layerIndex, drawColor, visible:!hidden,
          tagPath:chain.includes(layerIndex) ? chain : chain.concat(layerIndex)
        }};
        model.add(o);
      }
      const mesh = meshes.get(node.meshResourceId);
      if (mesh) place(mesh,current,isRoot ? 'Mesh' : 'Component');
      for (const {layer,line} of lines.get(node.curveResourceId) || [])
        place(line,layer && layer !== 'Layer0' ? tag(layer) : current,'Edges');
      for (const child of node.children) visit(child,placement,chain,hidden,name);
    }
    visit(result.sceneHierarchy,basis,[],false,'');
    const pages = (result.pages || []).filter(page => page.useCamera !== false).map(cameraView).filter(Boolean);
    const saved = cameraView(result.camera);
    if (saved) {
      saved.name = t('modelView');
      saved.hiddenLayers = layers.filter(l => !l.visible).map(l => l.name);
    }
    model.userData = {layers, version:result.version?.replace(/[{}]/g,''), units:result.units, warnings, textures, namedViews:pages, views:saved ? [saved] : []};
    return model;
  } catch (error) {
    for (const map of textures) map?.image.close();
    throw error;
  }
}
