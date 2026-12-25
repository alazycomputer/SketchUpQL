/*! SketchUpQL | GPL-3.0-or-later | Adapted from Rhino3DQL | Third-party notices in ../LICENSES */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { readSketchUp } from '../Assets/skp-reader.js';
import { displayMaterial } from '../Assets/display-materials.js';
import { PenPass } from '../Assets/pen-pass.js';

const byId = id => document.getElementById(id);

function assignObjectColors(records) {
  // SketchUp IDs and occurrence order are stable when reopening the same document.
  // Include an occurrence suffix so copies of a block can receive separate colors.
  const occurrences = new Map();
  const ordered = records.map((record, index) => {
    const id = record.object.userData.attributes?.id || `${record.type}:${record.name}:${index}`;
    const occurrence = occurrences.get(id) || 0;
    occurrences.set(id, occurrence + 1);
    return { record, key: `${id}:${occurrence}` };
  }).sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  ordered.forEach(({ record }, index) => {
    // Golden-angle hue spacing spreads consecutive objects across the color wheel.
    const hue = (0.57 + index * 0.618033988749895) % 1;
    const lightness = [0.53, 0.61, 0.47][Math.floor(index / 12) % 3];
    record.autoColor = new THREE.Color().setHSL(hue, 0.62, lightness, THREE.SRGBColorSpace);
  });
}

// Transform the SKP cameras with the same normalization as the scene.
function savedCamera(model, name, ratio) {
  const view = model.userData.namedViews.find(v => v.name === name);
  if (!view) throw new Error('Missing scene ' + name);
  const target = new THREE.Vector3(...view.target).applyMatrix4(model.matrixWorld);
  const height = (view.frustum.top - view.frustum.bottom) * model.scale.x;
  return {target:target.toArray(), offset:view.direction.map(x=>-x), width:height*ratio, height};
}

async function loadModel() {
  const status = byId('demo-status');
  const response = await fetch(new URL('../Samples/Japanese-Village.skp', import.meta.url));
  if (!response.ok) throw new Error('SKP request failed ' + response.status);
  const bytes = await response.arrayBuffer();
  status.textContent = 'Reading the SketchUp model…';
  const model = await readSketchUp(bytes,new AbortController().signal);
  const bounds = new THREE.Box3().setFromObject(model);
  const dimensions = bounds.getSize(new THREE.Vector3());
  const scale = 8 / Math.max(dimensions.x,dimensions.y,dimensions.z);
  model.scale.setScalar(scale);
  model.position.copy(bounds.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
  model.updateMatrixWorld(true);
  return model;
}

export async function startDemo() {
  const frame = byId('village-frame');
  const stage = byId('village-stage');
  const mode = byId('demo-mode');
  const weight = byId('demo-weight');
  const stroke = weight.querySelector('input');
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Japanese Village, interactive 3D view');
  canvas.setAttribute('aria-describedby', 'demo-help');
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!context) throw new DOMException('WebGL 2 unavailable', 'WebGLUnavailable');

  const model = await loadModel();
  const village = savedCamera(model,'Village',1.4);
  const aerial = savedCamera(model,'River valley',1.44);
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, .04).texture;
  pmrem.dispose();
  room.dispose();
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-8, -10, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: .1, far: 80 });
  sun.shadow.normalBias = .025;
  sun.shadow.bias = -.0002;
  const fill = new THREE.DirectionalLight(0xffffff, .33);
  fill.position.set(10, 6, 8);
  scene.add(model, sun, fill, new THREE.HemisphereLight(0xffffff, 0xafb4ba, .66));

  const records = [];
  const outlines = new Map();
  const edgeMaterial = new THREE.LineBasicMaterial({color:0x26313a,toneMapped:false,transparent:true,opacity:.81});
  model.traverse(object => {
    if (!object.isMesh) return;
    const attributes = object.userData.attributes;
    object.visible = attributes.visible && attributes.tagPath.every(i => model.userData.layers[i].visible);
    const c=model.userData.layers[attributes.layerIndex].color;
    const tagColor=new THREE.Color().setRGB(c.r/255,c.g/255,c.b/255,THREE.SRGBColorSpace);
    const geometry=object.geometry;
    if (!outlines.has(geometry)) outlines.set(geometry,new THREE.EdgesGeometry(geometry,32));
    const edges=new THREE.LineSegments(outlines.get(geometry),edgeMaterial);
    object.add(edges);
    records.push({object,edges,tagColor,original:object.material,color:attributes.drawColor});
  });
  assignObjectColors(records);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .02, 50);
  camera.up.set(0, 0, 1);
  const controls = new OrbitControls(camera, canvas);
  controls.minZoom = .2;
  controls.maxZoom = 60;
  controls.zoomToCursor = true;
  controls.enableDamping = false;
  let preset = village;
  let pen;
  let queued = false;

  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (mode.value === 'pen') {
        pen ??= new PenPass();
        pen.render(renderer, scene, camera, stroke.valueAsNumber);
      } else {
        renderer.render(scene, camera);
      }
    });
  }

  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    if (!width || !height) return;
    const aspect = width / height;
    const half = Math.max(preset.height, preset.width / aspect) / 2;
    camera.top = half;
    camera.bottom = -half;
    camera.right = half * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2600000 / (width * height))));
    renderer.setSize(width, height, false);
    draw();
  }

  function restore(view) {
    preset = view;
    byId('home-view').setAttribute('aria-pressed', String(view === village));
    byId('aerial-view').setAttribute('aria-pressed', String(view === aerial));
    controls.target.fromArray(view.target);
    camera.position.fromArray(view.offset).setLength(14).add(controls.target);
    camera.zoom = 1;
    controls.update();
    resize();
  }

  function zoom(factor) {
    camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom);
    camera.updateProjectionMatrix();
    draw();
  }

  function changeMode() {
    const rendered = mode.value === 'original';
    const shadows = !['flat','wire','hiddenLine','pen'].includes(mode.value);
    renderer.toneMapping = rendered ? THREE.LinearToneMapping : THREE.NeutralToneMapping;
    renderer.toneMappingExposure = rendered ? 1.45 : 1;
    scene.environmentIntensity = rendered ? .48 : .28;
    sun.castShadow = shadows;
    renderer.shadowMap.needsUpdate = shadows;
    for (const record of records) {
      const { object, original, edges } = record;
      edges.visible=!['pen','wire'].includes(mode.value);
      const list = value => Array.isArray(value) ? value : [value];
      if (object.material !== original) {
        for (const m of list(object.material)) if (!list(original).includes(m)) m.dispose();
      }
      const convert = source => displayMaterial(record,source,mode.value);
      object.material = rendered ? original : Array.isArray(original) ? original.map(convert) : convert(original);
      object.castShadow = object.receiveShadow = shadows;
    }
    weight.hidden = mode.value !== 'pen';
    draw();
  }

  // Page scrolling stays available until the visitor interacts with the viewport.
  canvas.addEventListener('wheel', event => {
    if (!frame.contains(document.activeElement) && !document.fullscreenElement) event.stopImmediatePropagation();
  }, {capture:true, passive:true});
  canvas.addEventListener('pointerdown', () => canvas.focus({preventScroll:true}));
  canvas.addEventListener('keydown', event => {
    switch (event.key) {
      case '+': case '=': zoom(1.25); break;
      case '-': zoom(.8); break;
      case 'Home': restore(village); break;
      case 'ArrowLeft': controls.rotateLeft(.12); break;
      case 'ArrowRight': controls.rotateLeft(-.12); break;
      case 'ArrowUp': controls.rotateUp(.12); break;
      case 'ArrowDown': controls.rotateUp(-.12); break;
      default: return;
    }
    event.preventDefault();
    controls.update();
  });
  controls.addEventListener('change', draw);
  canvas.addEventListener('webglcontextrestored', changeMode);
  mode.addEventListener('change', changeMode);
  stroke.addEventListener('input', () => {
    weight.querySelector('output').value = stroke.valueAsNumber.toFixed(2) + ' px';
    draw();
  });
  byId('home-view').onclick = () => restore(village);
  byId('aerial-view').onclick = () => restore(aerial);
  byId('reset-view').onclick = () => restore(preset);
  byId('zoom-in').onclick = () => zoom(1.25);
  byId('zoom-out').onclick = () => zoom(.8);

  const expand = byId('expand-view');
  expand.hidden = !document.fullscreenEnabled;
  expand.onclick = async () => {
    if (document.fullscreenElement === frame) await document.exitFullscreen();
    else await frame.requestFullscreen();
  };
  document.addEventListener('fullscreenchange', () => {
    const active = document.fullscreenElement === frame;
    expand.setAttribute('aria-pressed', String(active));
    expand.title = active ? 'Exit full screen' : 'Full screen';
    expand.setAttribute('aria-label', expand.title);
  });

  stage.replaceChildren(canvas);
  for (const tools of frame.querySelectorAll('.demo-tools, .zoom-tools')) tools.hidden = false;
  if (location.hash === '#demo' && document.activeElement.closest('a[href="#demo"]') ||
      document.activeElement === document.body && frame.matches(':hover')) {
    canvas.focus({ preventScroll: true });
  }
  changeMode();
  restore(village);
  new ResizeObserver(resize).observe(stage);
}
