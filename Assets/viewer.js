// SPDX-License-Identifier: GPL-3.0-or-later
import { paintIcon } from './icons.js';
import { solarDirection } from './solar.js';
import { initializeLanguagePicker, locale, t } from './language.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { bindSketchUpOrbit, groundPivot } from './sketchup-orbit.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { readSketchUp } from './skp-reader.js';
import { usableView } from './saved-views.js';
import { HiddenLinePass } from './hidden-line-pass.js';
import { wireSnippetExport } from './snippet-export.js';
import { displayMaterial } from './display-materials.js';
import { readHostModel, acceptHostTransfer } from './host-transfer.js';

const $ = id => document.getElementById(id);
const post = data => window.chrome?.webview?.postMessage(data);
const state = { records: [], layers: [], selected: null, mode: 'original', tab: 'layers', isolated: false,
  section: false, sectionAxis: 'X', scale: 1, unit: '', unitsPerMetre: 1, loading: false, loaded: false, warnings: [],
  filename: '', bytes: 0, disposed: false, grid: false, xray: false, colorByTag: false, savedViewIndex: -1, ortho: false, view: 'iso' };
let savedViews = [], hiddenLinePass, unbindOrbit;
let sunLight;
const defaultSun = new THREE.Vector3(-8,-10,16);
let renderer, scene, camera, controls, model, normalizer, ground, grid, selectionBox;
let treeObserver, resizeObserver, pendingFrame = false, loadSequence = 0, lastLoad = null, loadAbort = null, loadTimer;
const viewport = $('viewport');
const raycaster = new THREE.Raycaster();
raycaster.params.Line.threshold = 0.035;
raycaster.params.Points.threshold = 0.05;
const pointer = new THREE.Vector2();
const clipPlane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
const temporaryMaterials = new Set();

let hemi, axes, tape, firstPoint, materialFilter, playTimer;
let tool = 'select';
const edgeMaterial = new THREE.LineBasicMaterial({color:0x26313a, toneMapped:false, transparent:true, opacity:.81});
function setupAxes() {
  axes = new THREE.Group();
  for (const [i,color] of [0xd1342a,0x18803a,0x135dc4].entries()) {
    for (const side of [1,-1]) {
      const end = new THREE.Vector3().setComponent(i,side * 200);
      const mat = side>0 ? new THREE.LineBasicMaterial({color,toneMapped:false})
        : new THREE.LineDashedMaterial({color,toneMapped:false,dashSize:.075,gapSize:.045});
      const axis = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), end]),mat);
      axis.computeLineDistances(); axes.add(axis);
    }
  }
  scene.add(axes);
}
function buildEdges() {
  const outlines = new Map();
  let budget = 350000;
  state.edgeLimit=false;
  for (const r of state.records) {
    if (!r.object.isMesh) continue;
    const g = r.object.geometry;
    if (!outlines.has(g)) {
      const triangles = (g.index?.count ?? g.attributes.position.count)/3;
      if (triangles > budget) {state.edgeLimit=true;continue;}
      budget -= triangles;
      outlines.set(g,new THREE.EdgesGeometry(g,32));
    }
    r.edges = new THREE.LineSegments(outlines.get(g),edgeMaterial);
    r.object.add(r.edges);
  }
}
function syncEdges() {
  const forced = state.mode === 'hiddenLine' || state.mode === 'wire';
  const show = forced ? !state.edgeLimit : $('edges').checked;
  $('edges').disabled = forced;
  $('edgesToggle').disabled = $('edges').disabled;
  $('edgesToggle').setAttribute('aria-pressed',show);
  for (const r of state.records) if (r.edges) r.edges.visible = show;
  edgeMaterial.clippingPlanes = state.section ? [clipPlane] : [];
  invalidate();
}
function setTool(next) {
  if (tool==='measure' && next!=='measure') clearTape();
  tool = next;
  for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-pressed',b.id===tool);
  controls.enableRotate = true;
  controls.mouseButtons.LEFT = tool==='zoom' ? THREE.MOUSE.DOLLY :
    tool==='pan' || (tool==='select' && !['iso','saved'].includes(state.view)) ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
  controls.mouseButtons.MIDDLE = THREE.MOUSE.ROTATE;
  renderer.domElement.style.cursor = ({measure:'crosshair',pan:'grab',orbit:'move',zoom:'zoom-in'})[tool] || 'default';
  $('hint').textContent = t(tool==='measure' ? firstPoint?'measureSecond':'measureFirst' : tool+'Help');
}
function clearTape() {
  firstPoint = null;
  if (tape) {scene.remove(tape); tape.geometry.dispose(); tape.material.dispose(); tape=null;}
  $('measurement').textContent='';
  $('measurementLabel').textContent=t('measurements');
  $('tapeClear').disabled=true;
  invalidate();
}
function measure(point) {
  if (!firstPoint) {
    clearTape();
    firstPoint = point.clone();
    $('measurementLabel').textContent=t('length');
    $('measurement').textContent='0 '+state.unit;
    $('tapeClear').disabled=false;
    $('hint').textContent=t('measureSecond');
    tape=new THREE.Line(new THREE.BufferGeometry().setFromPoints([firstPoint,point]),
      new THREE.LineBasicMaterial({color:0xe62314,depthTest:false,transparent:true,toneMapped:false}));
    tape.renderOrder=100;
    scene.add(tape);
  } else {
    moveTape(point);
    firstPoint=null;
    $('hint').textContent=t('measureFirst');
  }
  invalidate();
}
function moveTape(point) {
  tape.geometry.attributes.position.setXYZ(1,point.x,point.y,point.z);
  tape.geometry.attributes.position.needsUpdate=true;
  tape.geometry.computeBoundingSphere();
  $('measurement').textContent=format(firstPoint.distanceTo(point)*state.unitsPerMetre/state.scale)+' '+state.unit;
  invalidate();
}
function buildPalette() {
  const palette=$('palette');
  palette.replaceChildren();
  const materials = new Set();
  for (const r of state.records) {
    const c=state.layers[r.layerIndex]?.color;
    r.tagColor=c ? new THREE.Color().setRGB(c.r/255,c.g/255,c.b/255,THREE.SRGBColorSpace) : new THREE.Color(0x859db1);
    if (r.object.isMesh) for (const m of materialList(r.originalMaterial)) materials.add(m);
  }
  function filter(m,selected) {
    materialFilter=m;
    $('materialName').textContent=selected?.title || '';
    for (const b of palette.children) b.setAttribute('aria-pressed',b===selected);
    updateVisibility();
  }
  $('allMaterials').onclick=()=>filter(null);
  for (const m of materials) {
    const b=document.createElement('button');
    b.style.backgroundColor='#'+m.color.getHexString();
    b.title=m.name || b.style.backgroundColor;
    b.setAttribute('aria-label',b.title);
    b.onclick=()=>materialFilter===m ? filter(null) : filter(m,b);
    palette.append(b);
  }
}
function syncShadows() {
  const solar=$('sunMode').value==='solar';
  $('manualSettings').hidden=solar;
  $('solarSettings').hidden=!solar;
  const value=id=>$(id).valueAsNumber;
  const deg=THREE.MathUtils.degToRad;
  const minutes=value('time'),day=value('date'),lat=deg(value('latitude'));
  const date=new Date(Date.UTC(2025,0,day));
  $('dateValue').textContent=date.toLocaleDateString(locale,{month:'short',day:'numeric',timeZone:'UTC'});
  $('timeValue').textContent=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  for (const key of ['azimuth','altitude','latitude','lightLevel','darkLevel']) {
    $(key+'Value').textContent=value(key)+(key.endsWith('Level')?'':'°');
  }
  if (solar) {
    sunLight.position.fromArray(solarDirection(day,minutes,lat));
  } else {
    const a=deg(value('azimuth')),h=deg(value('altitude'));
    sunLight.position.set(Math.sin(a)*Math.cos(h),Math.cos(a)*Math.cos(h),Math.sin(h));
  }
  sunLight.position.setLength(defaultSun.length());
  const daylight=sunLight.position.z>0;
  $('night').hidden=daylight;
  const lit=!['wire','hiddenLine'].includes(state.mode);
  const shadows=$('shadows').checked && daylight && lit;
  $('shadowToggle').setAttribute('aria-pressed',$('shadows').checked);
  $('unlitSun').hidden=lit;
  sunLight.castShadow=shadows;
  sunLight.intensity=daylight && (shadows || $('useSun').checked) ? value('lightLevel')/50 : 0;
  hemi.intensity=value('darkLevel')/68;
  scene.environmentIntensity=(state.mode==='original'?.48:.28)*value('darkLevel')/45;
  ground.visible=shadows && $('onGround').checked;
  for (const r of state.records) {
    r.object.receiveShadow=shadows && $('onFaces').checked && r.object.isMesh && r.object.userData.attributes?.receivesShadows!==false;
  }
  invalidate();
}
function stopPlaying() {
  clearInterval(playTimer); playTimer=null;
  $('scenePlay').title=t('scenePlay'); paintIcon($('scenePlay'),'scenePlay');
}
function bindWorkspace() {
  for (const b of document.querySelectorAll('[data-icon]')) paintIcon(b,b.dataset.icon);
  for (const b of document.querySelectorAll('[data-tool]')) b.onclick=()=>setTool(b.id);
  for (const b of document.querySelectorAll('[data-mode-button]')) b.onclick=()=>applyMode(b.dataset.modeButton);
  $('xrayToggle').onclick=()=>$('xray').click();
  $('xray').onchange=()=>{
    state.xray=$('xray').checked;
    applyMode(state.mode);
  };
  $('colorByTag').onchange=()=>{
    state.colorByTag=$('colorByTag').checked;
    applyMode(state.colorByTag && !['shaded','original'].includes(state.mode) ? 'original' : state.mode);
  };
  $('edgesToggle').onclick=()=>$('edges').click();
  $('edges').onchange=syncEdges;
  $('shadowToggle').onclick=()=>$('shadows').click();
  $('axisToggle').setAttribute('aria-pressed',true);
  $('axisToggle').onclick=()=>{
    axes.visible=!axes.visible;
    $('axisToggle').setAttribute('aria-pressed',axes.visible);
    invalidate();
  };
  $('projection').onclick=toggleProjection;
  $('tapeClear').onclick=()=>{ clearTape();setTool(tool); };
  $('backdrop').onchange=()=>viewport.dataset.backdrop=$('backdrop').value;
  for (const el of $('sunPanel').querySelectorAll('input,select')) el.oninput=syncShadows;
  $('resetSun').onclick=()=>{
    $('sunMode').value='manual';
    for (const el of $('sunPanel').querySelectorAll('input')) {
      if (el.type==='checkbox') el.checked=el.defaultChecked;
      else el.value=el.defaultValue;
    }
    syncShadows();
  };
  function fog() {
    const amount=$('fogAmount').valueAsNumber;
    $('fogAmountValue').value=amount+'%';
    scene.fog=$('fogEnable').checked ? new THREE.FogExp2(0xe6eff4,amount*.0015) : null;
    invalidate();
  }
  $('fogAmount').oninput=()=>{ $('fogEnable').checked=true;fog(); };
  $('fogEnable').onchange=fog;
  fog();
  $('sortObjects').onchange=()=>{treeScroll.scrollTop=0;renderTree();};
  $('scenePlay').onclick=()=>{
    if (playTimer) return stopPlaying();
    const list=Array.from($('sceneTabs').children);
    if (!list.length) return;
    let i=list.findIndex(b=>b.getAttribute('aria-pressed')==='true');
    function step() { i=(i+1)%list.length; restoreView(Number(list[i].dataset.savedView)); }
    step(); playTimer=setInterval(step,3600);
    $('scenePlay').title=t('stop');paintIcon($('scenePlay'),'stop');
  };
  $('filterScenes').oninput=()=>{
    const q=$('filterScenes').value.trim().toLowerCase();
    for (const b of $('sceneTabs').children) b.hidden=!b.textContent.toLowerCase().includes(q);
  };
  $('sceneSearch').onclick=()=>{
    const field=$('filterScenes');
    field.hidden=!field.hidden;
    field.value='';field.oninput();
    if (!field.hidden) field.focus();
  };
  $('sceneTabs').onwheel=e=>{if(e.deltaY){e.preventDefault(); $('sceneTabs').scrollLeft+=e.deltaY;}};
  renderer.domElement.addEventListener('pointermove',e=>{
    if (!firstPoint || e.buttons) return;
    const hit=pick(e); if (hit) moveTape(hit.point);
  });
  renderer.domElement.addEventListener('pointerdown',stopPlaying);
}

function setProgress(title, detail, fraction) {
  const loading = $('loading');
  loading.title = title;
  $('loadingDetail').textContent = title + ' · ' + detail;
  loading.classList.toggle('transferring', fraction !== undefined);
  if (fraction !== undefined) loading.style.setProperty('--received', (100 * fraction) + '%');
}
function errorMessage(message) {
  if (typeof message === 'string') return message;
  return message?.error?.message || message?.message || t('parseError');
}
function setImmersive(active) {
  document.body.classList.toggle('immersive', active);
  if (grid) grid.visible = !active && state.grid;
  if (selectionBox) selectionBox.visible = !active && visibleInHierarchy(state.selected.object);
  (active ? $('exitImmersive') : $('enterImmersive')).focus();
  resize();
}
function requestImmersive(active) {
  if (active && !state.loaded) return;
  if (window.chrome?.webview) post({ type: active ? 'enterImmersive' : 'exitImmersive' });
  else if (active) document.documentElement.requestFullscreen().catch(console.warn);
  else if (document.fullscreenElement) document.exitFullscreen().catch(console.warn);
}
function showError(message) {
  if (document.body.classList.contains('immersive')) requestImmersive(false);
  $('enterImmersive').disabled = true; $('openSnippet').disabled = true;
  $('loading').hidden = true; $('error').hidden = false;
  $('errorDetail').textContent = errorMessage(message);
  state.loading = false; state.loaded = false;
  $('status').textContent = t('previewFailed');
  post({ type: 'error', message: errorMessage(message) });
}
function warn(messages, diagnostics = []) {
  const groups = new Map();
  for (const entry of diagnostics) {
    const label = typeof entry === 'string' ? entry : [entry?.type, entry?.message].filter(Boolean).join(' — ');
    if (label) groups.set(label, (groups.get(label) || 0) + 1);
  }
  const list = $('decoderMessages');
  list.replaceChildren();
  for (const [label, count] of groups) {
    const item = document.createElement('li');
    item.textContent = count === 1 ? label : label + ' (×' + format(count) + ')';
    list.append(item);
  }
  $('decoderDetails').open = false;
  $('decoderDetails').hidden = groups.size === 0;
  state.warnings = [...new Set(messages.filter(Boolean))];
  $('warnings').hidden = state.warnings.length === 0 && groups.size === 0;
  $('warningText').textContent = state.warnings.join('  ·  ');
}
function renderScene() {
  // The horizon follows the view direction. Share its position with image export.
  const forward = camera.getWorldDirection(new THREE.Vector3());
  const pitch = Math.asin(THREE.MathUtils.clamp(forward.z,-1,1));
  const horizon = camera.isPerspectiveCamera
    ? .5 + .5 * Math.tan(pitch)/Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()/2))
    : pitch < -.001 ? 0 : pitch > .001 ? 1 : .5;
  viewport.style.setProperty('--horizon',THREE.MathUtils.clamp(horizon,0,1)*100+'%');
  if (state.mode==='hiddenLine' && state.edgeLimit) {
    hiddenLinePass ??= new HiddenLinePass();
    hiddenLinePass.render(renderer, scene, camera);
  } else renderer.render(scene, camera);
}
function invalidate() {
  if (pendingFrame || state.disposed || !renderer) return;
  pendingFrame = true;
  requestAnimationFrame(() => {
    pendingFrame = false;
    if (state.disposed) return;
    controls.update();
    renderScene();

  });
}
function createCamera() {
  const aspect = Math.max(1, viewport.clientWidth) / Math.max(1, viewport.clientHeight);
  const c = state.ortho ? new THREE.OrthographicCamera(-6 * aspect, 6 * aspect, 6, -6, .01, 20000)
    : new THREE.PerspectiveCamera(38, aspect, .01, 20000);
  c.up.set(0, 0, 1); return c;
}
function initRenderer() {
  THREE.Object3D.DEFAULT_UP.set(0, 0, 1);
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  viewport.insertBefore(renderer.domElement, viewport.firstChild);
  renderer.domElement.tabIndex = -1;
  scene = new THREE.Scene();
  camera = createCamera(); camera.position.set(13, -17, 12);
  bindControls();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, .04).texture;
  room.dispose(); pmrem.dispose();
  scene.environmentIntensity = .28;
  hemi=new THREE.HemisphereLight(0xffffff,0xafb4ba,.66);scene.add(hemi);
  setupAxes();
  sunLight = new THREE.DirectionalLight(0xffffff, 1.6);
  sunLight.position.copy(defaultSun); sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: .1, far: 80 });
  sunLight.shadow.normalBias = .025; sunLight.shadow.bias = -.0002;
  scene.add(sunLight);
  const fill = new THREE.DirectionalLight(0xffffff, .33); fill.position.set(10, 6, 8); scene.add(fill);
  normalizer = new THREE.Group(); scene.add(normalizer);
  ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.ShadowMaterial({ opacity: .16 }));
  ground.receiveShadow = true; scene.add(ground);
  grid = new THREE.GridHelper(20, 20, 0x788897, 0x627485);
  grid.rotation.x = Math.PI / 2;
  grid.material.transparent = true; grid.material.opacity = .19; grid.material.depthWrite = false;
  grid.visible=state.grid; scene.add(grid);
  resizeObserver = new ResizeObserver(resize); resizeObserver.observe(viewport);
  renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); showError(t('contextLost')); });
  let down = null;
  renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, button: e.button }; }, true);
  unbindOrbit = bindSketchUpOrbit(renderer.domElement, {
    getControls: () => controls,
    onStart: stopPlaying,
    pickPivot: e => state.loaded
      ? pick(e)?.point ?? groundPivot(camera, controls.target, raycaster.ray, ground.position.z)
      : null
  });
  renderer.domElement.addEventListener('pointerup', e => {
    if (document.body.classList.contains('immersive') || !down || down.button !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
    if (tool!=='measure' && tool!=='select') return;
    const hit = pick(e);
    if (tool==='measure') {if (hit) measure(hit.point);return;}
    if (tool!=='select') return;
    selectRecord(hit ? state.records.find(r => r.object === hit.object) : null);
  });
  renderer.domElement.addEventListener('dblclick', e => { if(tool!=='select')return;const hit = pick(e); if (hit) fitBox(new THREE.Box3().setFromObject(hit.object)); });
  resize();
}
function resize() {
  if (!renderer) return;
  const w = Math.max(1, viewport.clientWidth), h = Math.max(1, viewport.clientHeight);
  renderer.setSize(w, h);
  if (camera.view?.enabled) camera.view.fullWidth = camera.view.width = w / h;
  if (camera.isPerspectiveCamera) camera.aspect = w / h;
  else { const height = camera.top - camera.bottom; camera.left = -height * w / h / 2; camera.right = -camera.left; }
  camera.updateProjectionMatrix(); invalidate();
}
function visibleInHierarchy(object) {
  for (let o = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}
function bounds(onlyVisible = true) {
  const box = new THREE.Box3(), objectBox = new THREE.Box3();
  for (const r of state.records) {
    if (onlyVisible && !visibleInHierarchy(r.object)) continue;
    if (!r.object.geometry.boundingBox) r.object.geometry.computeBoundingBox();
    if (r.object.geometry.boundingBox) box.union(objectBox.copy(r.object.geometry.boundingBox).applyMatrix4(r.object.matrixWorld));
  }
  return box;
}
function fitBox(box, view) {
  if (!box || box.isEmpty()) return;
  camera.clearViewOffset();
  const center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
  const radius = Math.max(size.length() / 2, .01);
  const vectors = { iso: [1, -1.3, .9], front: [0, -1, .0001], right: [1, 0, .0001], top: [0, -.0001, 1], left:[-1,0,.0001],back:[0,1,.0001],bottom:[0,-.0001,-1] };
  const direction = view ? new THREE.Vector3(...vectors[view]).normalize()
    : camera.position.clone().sub(controls.target).normalize();
  const aspect = viewport.clientWidth / Math.max(1, viewport.clientHeight);
  const right = new THREE.Vector3().crossVectors(camera.up, direction).normalize();
  const up = new THREE.Vector3().crossVectors(direction, right);
  const corner = new THREE.Vector3();
  const slope = Math.tan(THREE.MathUtils.degToRad((camera.fov || 38) / 2));
  let distance = .01, halfHeight = .01;
  // Fit all eight corners using the viewport aspect and each corner's camera depth.
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
    corner.set(x,y,z).sub(center);
    const height = Math.max(Math.abs(corner.dot(up)), Math.abs(corner.dot(right)) / aspect);
    halfHeight = Math.max(halfHeight, height);
    distance = Math.max(distance, corner.dot(direction) + height / slope);
  }
  if (camera.isPerspectiveCamera) {
    distance *= 1.09;
    camera.position.copy(center).addScaledVector(direction, distance);
    camera.near = Math.max(.00001, distance / 2000); camera.far = Math.max(200, distance * 100);
  } else {
    camera.zoom = 1; camera.top = halfHeight * 1.09; camera.bottom = -camera.top;
    camera.right = camera.top * aspect; camera.left = -camera.right;
    camera.position.copy(center).addScaledVector(direction, radius * 4 + 10);
    camera.near = .00001; camera.far = Math.max(200, radius * 100);
  }
  controls.target.copy(center); camera.lookAt(center); camera.updateProjectionMatrix();
  controls.update(); invalidate();
}
function fitAll(view) { if (model) { model.updateWorldMatrix(true, true); fitBox(bounds(), view); } }
function pick(event) {
  if (!state.loaded || !renderer) return null;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(state.records.filter(r => visibleInHierarchy(r.object)).map(r => r.object), false)
    .find(h => !state.section || clipPlane.distanceToPoint(h.point) >= 0) || null;
}
function refreshVisibleBounds() {
  const label = $('liveBounds');
  if (!label) return;
  const box = bounds();
  label.textContent = t('bounds', box.isEmpty() ? t('noVisible') : dimensions(box.getSize(new THREE.Vector3()).divideScalar(state.scale)));
}
function updateVisibility() {
  for (const r of state.records) {
    r.object.visible = (!materialFilter || materialList(r.originalMaterial).includes(materialFilter)) && r.on && r.tagPath.every(i => state.layers[i].on) && (!state.isolated || r === state.selected);
  }
  refreshVisibleBounds();
  if (selectionBox && state.selected) selectionBox.visible = !document.body.classList.contains('immersive') && visibleInHierarchy(state.selected.object);
  renderTree(); invalidate();
}
function resetVisibility() {
  if (materialFilter) $('allMaterials').click();
  state.layers.forEach(l => l.on = l.initial);
  state.records.forEach(r => r.on = r.initial);
  state.isolated = false; $('isolate').classList.remove('active'); updateVisibility();
}
function showAll() {
  if (materialFilter) $('allMaterials').click();
  state.layers.forEach(l => l.on = true); state.records.forEach(r => r.on = true);
  state.isolated = false; $('isolate').classList.remove('active'); updateVisibility(); fitAll();
}
function selectRecord(record) {
  state.selected = record;
  if (selectionBox) { scene.remove(selectionBox); selectionBox.geometry.dispose(); selectionBox.material.dispose(); selectionBox = null; }
  $('selection').hidden = !record; $('isolate').disabled = !record;
  if (record) {
    const box = new THREE.Box3().setFromObject(record.object);
    selectionBox = new THREE.Box3Helper(box, 0x005bff); scene.add(selectionBox);
    selectionBox.visible = visibleInHierarchy(record.object);
    const size = box.getSize(new THREE.Vector3()).divideScalar(state.scale);
    $('selection').textContent = t('selection', record.name, record.type, dimensions(size));
  }
  $('entityData').textContent=record ? [$('selection').textContent,t('tag')+' · '+state.layers[record.layerIndex]?.name,
    ...new Set(materialList(record.originalMaterial).map(m=>m.name).filter(Boolean))].join('\n') : t('noSelection');
  if (state.isolated) {
    if (!record) { state.isolated = false; $('isolate').classList.remove('active'); }
    updateVisibility();
    return;
  }
  renderTree(); invalidate();
}
function materialList(material) { return Array.isArray(material) ? material : [material]; }
function applyMode(mode) {
  if (!['original','shaded','hiddenLine','mono','wire'].includes(mode)) return;
  state.mode = mode;
  $('displayMode').value = mode;
  viewport.dataset.mode = mode;
  for (const b of document.querySelectorAll('[data-mode-button]')) b.setAttribute('aria-pressed',b.dataset.modeButton===mode);

  const depthPass = mode==='hiddenLine' && state.edgeLimit;
  const xrayAvailable = mode!=='wire' && !depthPass;
  const xray = xrayAvailable && state.xray;
  $('xray').disabled = $('xrayToggle').disabled = !xrayAvailable;
  $('xrayToggle').setAttribute('aria-pressed',xray);
  const byTag = state.colorByTag && ['shaded','original'].includes(mode);
  const surface = depthPass ? 'normalDepth' : byTag ? 'byTag' : mode;
  const key = xray ? surface+'-xray' : surface;
  const rendered = surface === 'original';
  renderer.toneMapping = rendered ? THREE.LinearToneMapping : THREE.NeutralToneMapping;
  renderer.toneMappingExposure = rendered ? 1.45 : 1;
  for (const r of state.records) {
    if (!r.modes[key]) {
      const mats = materialList(r.originalMaterial).map(source => {
        let material = displayMaterial(r, source, surface);
        if (xray && r.object.isMesh) {
          if (material === source) material = source.clone();
          material.opacity *= .32;
          material.transparent = true;
          material.depthWrite = false;
        }
        // Prefer the extracted edges to the triangle diagonals of a mesh.
        if (mode==='wire' && !state.edgeLimit && r.edges) material.visible=false;
        if (material !== source) temporaryMaterials.add(material);
        return material;
      });
      r.modes[key] = Array.isArray(r.originalMaterial) ? mats : mats[0];
    }
    r.object.material = r.modes[key];
    materialList(r.object.material).forEach(m => { m.clippingPlanes = state.section ? [clipPlane] : []; });
  }
  syncEdges();syncShadows();renderTree();invalidate();
}
function updateSection() {
  const axis = $('sectionAxis').value;
  clipPlane.normal.set(axis === 'X' ? 1 : 0, axis === 'Y' ? 1 : 0, axis === 'Z' ? 1 : 0);
  const box = bounds(false);
  if (!box.isEmpty()) {
    const min = box.min[axis.toLowerCase()], max = box.max[axis.toLowerCase()];
    const t = (Number($('sectionSlider').value) + 100) / 200;
    clipPlane.constant = -(min + (max - min) * t);
  }
  for (const r of state.records) {
    materialList(r.object.material).forEach(m => { if (m) { m.clippingPlanes = state.section ? [clipPlane] : []; m.needsUpdate = true; } });
  }
  syncEdges();
  $('sectionPanel').hidden = !state.section; $('sectionToggle').classList.toggle('active', state.section);
  invalidate();
}
function toggleSection() { state.section = !state.section; updateSection(); }
function setProjection(ortho) {
  if (state.ortho === ortho) return;
  const target = controls.target.clone(), offset = camera.position.clone().sub(target);
  const halfFov = THREE.MathUtils.degToRad(camera.fov || 38) / 2;
  const halfHeight = state.ortho ? (camera.top - camera.bottom) / (2 * camera.zoom) : offset.length() * Math.tan(halfFov);
  const { near, far } = camera;
  resetCamera(ortho, camera.up);
  camera.near = near; camera.far = far;
  if (ortho) {
    camera.top = halfHeight; camera.bottom = -halfHeight;
    camera.right = halfHeight * viewport.clientWidth / Math.max(1, viewport.clientHeight); camera.left = -camera.right;
  } else offset.setLength(halfHeight / Math.tan(THREE.MathUtils.degToRad(camera.fov)/2));
  camera.position.copy(target).add(offset); camera.updateProjectionMatrix();
  controls.target.copy(target); controls.update();
}
function bindControls() {
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.zoomToCursor = true;
  controls.minDistance = .02; controls.maxDistance = 10000;
  controls.addEventListener('change', invalidate);
  controls.addEventListener('start', () => {
    if (state.view !== 'saved') return;
    // A file's near plane fits its original framing. Allow dollying closer.
    camera.near = Math.min(camera.near, Math.max(.00001, controls.target.distanceTo(camera.position) / 5000));
    camera.updateProjectionMatrix();
  });
}
function resetCamera(ortho, up) {
  controls.dispose();
  state.ortho = ortho;
  camera = createCamera();
  // OrbitControls caches its rotation axis at construction. Always use
  // model Z for that axis, even when restoring an inclined scene camera.
  bindControls();
  camera.up.copy(up).normalize();
}
function restoreView(index) {
  const v = savedViews[index], f = v.frustum, scale = state.scale;
  if (v.hiddenLayers) {
    const hidden = new Set(v.hiddenLayers);
    for (const layer of state.layers) layer.on = !hidden.has(layer.name);
    updateVisibility();
  }
  const direction = new THREE.Vector3(...v.direction).normalize();
  // Preserve the heading of a saved plan view at the spherical pole.
  if (Math.hypot(direction.x, direction.y) < 1e-6) {
    const north = new THREE.Vector3(v.up[0], v.up[1], 0).normalize();
    direction.addScaledVector(north, -direction.z * 1e-5).normalize();
  }
  resetCamera(v.parallel, new THREE.Vector3(...v.up));
  camera.position.fromArray(v.location).multiplyScalar(scale).add(normalizer.position);
  const target = new THREE.Vector3();
  if (v.target?.every(n => Number.isFinite(n) && Math.abs(n) < 1e30))
    target.fromArray(v.target).multiplyScalar(scale).add(normalizer.position);
  const depth = target.sub(camera.position).dot(direction);
  controls.target.copy(camera.position).addScaledVector(direction, depth > 0 ? depth : scale * (f.near + f.far) / 2);
  const aspect = viewport.clientWidth / Math.max(1, viewport.clientHeight);
  const height = Math.max(f.top - f.bottom, (f.right - f.left) / aspect);
  // Orthographic depth precision depends on the entire near/far span. Size
  // that span in normalized coordinates so miniature scenes keep fine edges.
  camera.near = scale * f.near;
  const sphere = bounds(false).getBoundingSphere(new THREE.Sphere());
  camera.far = v.parallel ? Math.max(32, camera.near + 1, camera.position.distanceTo(sphere.center) + 2 * sphere.radius + 1) : scale * f.far;
  if (v.parallel) {
    camera.top = height * scale / 2; camera.bottom = -camera.top;
    camera.right = camera.top * aspect; camera.left = -camera.right;
  } else camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / (2 * f.near)));
  camera.setViewOffset(aspect, 1, (f.right + f.left) / (2*height), -(f.top + f.bottom) / (2*height), aspect, 1);
  camera.updateProjectionMatrix();
  controls.maxDistance = Math.max(controls.maxDistance, controls.target.distanceTo(camera.position) * 2);
  controls.update();
  state.savedViewIndex = index;
  state.view = 'saved'; syncViewControls();
}
function loadSavedViews() {
  const layouts = (model.userData.views || []).filter(usableView);
  const named = (model.userData.namedViews || []).filter(usableView);
  savedViews = layouts.concat(named);
  const picker = $('savedViews');
  picker.replaceChildren(); $('sceneTabs').replaceChildren(); $('sceneBar').hidden=!named.length;
  $('filterScenes').value='';
  state.savedViewIndex = -1;
  for (const [views, offset, label] of [[named, layouts.length, 'namedViews'], [layouts, 0, 'viewports']]) {
    if (!views.length) continue;
    const heading = document.createElement('h3');
    heading.textContent = t(label);
    picker.append(heading);
    views.forEach((view, i) => {
      const button = document.createElement('button');
      button.dataset.savedView = offset + i;
      button.title = button.textContent = view.name || t('savedViews');
      button.onclick = () => {stopPlaying();restoreView(offset+i);};
      if (views===named) {
        const tab=button.cloneNode(true);
        tab.onclick=button.onclick; $('sceneTabs').append(tab);
      }
      picker.append(button);
    });
  }
  if (!savedViews.length) picker.textContent = t('noViews');
}
function syncViewControls() {
  const saved = state.view === 'saved';
  const title = saved ? savedViews[state.savedViewIndex].name || t('savedViews')
    : t(state.view === 'iso' ? (state.ortho ? 'parallel' : 'perspective') : state.view);
  $('viewTitle').textContent = title;
  for (const button of document.querySelectorAll('[data-saved-view]')) {
    button.setAttribute('aria-pressed', saved && Number(button.dataset.savedView) === state.savedViewIndex);
  }
  for (const b of document.querySelectorAll('[data-view]')) {
    b.classList.toggle('active', b.dataset.view === state.view);
    b.setAttribute('aria-pressed', b.dataset.view === state.view);
  }
  for (const b of document.querySelectorAll('[data-projection]'))
    b.setAttribute('aria-pressed', (b.dataset.projection === 'parallel') === state.ortho);
  const active=$('sceneTabs').querySelector('[aria-pressed=true]');
  active?.scrollIntoView({block:'nearest',inline:'nearest'});
  $('projection').setAttribute('aria-pressed',state.ortho);
  setTool(tool);
  invalidate();
}
function chooseView(view) {
  stopPlaying();
  if (state.view === 'saved') {
    resetCamera(view !== 'iso', new THREE.Vector3(0,0,1));
  }
  state.view = view; setProjection(view !== 'iso'); fitAll(view); syncViewControls();
}
function toggleProjection() {
  setProjection(!state.ortho);
  if (!state.ortho || state.view === 'saved') state.view = 'iso';
  syncViewControls();
}
function dimensions(size) {
  const v = size.clone().multiplyScalar(state.unitsPerMetre);
  return `${format(v.x)} × ${format(v.y)} × ${format(v.z)}${state.unit ? ' ' + state.unit : t('modelUnits')}`; }
function format(n) { return n.toLocaleString(locale, { maximumFractionDigits: Math.abs(n) < 1 ? 3 : 2 }); }
const rowHeight = 25; // Matches .tree-row in viewer.css.
const treeScroll = $('tree').parentElement;
let treeItems = [], windowStart = -1, windowEnd = -1;
const layerCounts = new Map();
function renderTree() {
  $('countHeading').textContent = t(state.tab === 'layers' ? 'countHeading' : $('sortObjects').value==='tag'?'tag':'typeHeading');
  const query = $('search').value.trim().toLocaleLowerCase();
  let items = state.tab === 'layers' ? state.layers : state.records;
  if(state.tab==='objects' && $('sortObjects').value==='tag'){
    items=items.slice().sort((a,b)=>state.layers[a.layerIndex].name.localeCompare(state.layers[b.layerIndex].name));
  } else if (state.tab==='objects' && $('sortObjects').value==='name') {
    items=items.slice().sort((a,b)=>a.name.localeCompare(b.name));
  }
  treeItems = query ? items.filter(item => item.name.toLocaleLowerCase().includes(query)) : items;
  $('tree').style.height = treeItems.length ? (treeItems.length * rowHeight) + 'px' : '';
  $('treeNote').textContent = t(state.tab === 'layers' ? 'layerCount' : 'objectCount', format(treeItems.length));
  renderTreeWindow(true);
}
function renderTreeWindow(force = false) {
  const tree = $('tree');
  const first = Math.min(treeItems.length, Math.floor(treeScroll.scrollTop / rowHeight));
  const start = Math.max(0, first - 6);
  const end = Math.min(treeItems.length, first + Math.ceil(treeScroll.clientHeight / rowHeight) + 6);
  if (!force && start === windowStart && end === windowEnd) return;
  windowStart = start; windowEnd = end;
  const focused = tree.contains(document.activeElement) ? document.activeElement : null;
  const focusIndex = focused?.closest('[data-index]')?.dataset.index;
  const segment = document.createElement('div');
  segment.className = 'tree-window';
  segment.style.top = (start * rowHeight) + 'px';
  tree.replaceChildren(segment);
  for (let i = start; i < end; i++) {
    const item = treeItems[i];
    const row = document.createElement('div'); row.className = 'tree-row'; row.setAttribute('role', 'treeitem');
    row.dataset.index = i;
    row.setAttribute('aria-setsize', treeItems.length);
    row.setAttribute('aria-posinset', i + 1);
    row.classList.toggle('off', !item.on); row.classList.toggle('selected', state.tab === 'objects' && item === state.selected);
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = item.on;
    checkbox.setAttribute('aria-label', t('showObject') + item.name);
    checkbox.addEventListener('change', () => { item.on = checkbox.checked; updateVisibility(); });
    const swatch = document.createElement('span'); swatch.className = 'swatch';
    const color = item.color;
    swatch.style.background = state.colorByTag && state.tab === 'objects' && item.tagColor
      ? '#' + item.tagColor.getHexString()
      : color ? `rgb(${color.r},${color.g},${color.b})` : '#8e9bad';
    const name = document.createElement('button'); name.className = 'tree-name'; name.textContent = item.name;
    name.title = item.name;
    name.addEventListener('click', () => {
      if (state.tab === 'objects') selectRecord(item);
      else {
        const box = new THREE.Box3(); state.records.filter(r => r.tagPath.includes(item.index)).forEach(r => box.union(new THREE.Box3().setFromObject(r.object)));
        fitBox(box);
      }
    });

    const count = document.createElement('span'); count.className = 'tree-count';
    count.textContent = state.tab === 'layers' ? String(layerCounts.get(item.index) || 0) : item.type;
    if(state.tab==='objects' && $('sortObjects').value==='tag') count.textContent=state.layers[item.layerIndex]?.name;
    count.title=count.textContent;
    row.append(checkbox, name, swatch, count); segment.append(row);
    if (String(i) === focusIndex) (focused.tagName === 'INPUT' ? checkbox : name).focus({ preventScroll: true });
  }
  if (!treeItems.length) { const empty = document.createElement('p'); empty.className = 'tree-empty'; empty.textContent = state.loaded ? t('noMatches') : t('treeWaiting'); tree.append(empty); }

}
function clearModel() {
  stopPlaying();clearTape();materialFilter=null;
  $('materialName').textContent='';
  $('palette').replaceChildren();
  $('metadata').textContent = t('waiting'); $('enterImmersive').disabled = true; $('openSnippet').disabled = true;
  if (document.body.classList.contains('immersive')) requestImmersive(false);
  selectRecord(null); state.isolated = false;
  const geometries = new Set(), materials = new Set(temporaryMaterials), textures = new Set();
  if (model) model.traverse(o => {
    if (o.geometry) geometries.add(o.geometry);
    if (o.material && o.material!==edgeMaterial) materialList(o.material).forEach(m => materials.add(m));
  });
  state.records.forEach(r => materialList(r.originalMaterial).forEach(m => materials.add(m)));
  for (const m of materials) { for (const v of Object.values(m || {})) if (v?.isTexture) textures.add(v); m?.dispose(); }
  for (const map of model?.userData.textures || []) if (map) textures.add(map);
  textures.forEach(t => { t.image?.close?.(); t.dispose(); }); geometries.forEach(g => g.dispose()); temporaryMaterials.clear();
  if (model) normalizer.remove(model);
  model = null; state.records = []; state.layers = []; state.selected = null; state.loaded = false;
  layerCounts.clear(); treeScroll.scrollTop = 0; renderTree(); warn([]);
  normalizer.position.set(0, 0, 0); normalizer.scale.setScalar(1);
}

async function loadModel(message) {
  const sequence = ++loadSequence;
  loadAbort?.abort(); loadAbort = new AbortController();
  clearTimeout(loadTimer); clearModel();
  lastLoad = message; state.filename = message.filename || t('fallbackName'); state.bytes = message.bytes || 0;
  state.loading = true; $('loading').hidden = false; $('error').hidden = true; $('warnings').hidden = true;
  document.title = state.filename;
  $('modelName').textContent=state.filename;
  $('status').textContent = t('reading');
  setProgress(t('readFile'), t('localOnly'));
  loadTimer = setTimeout(() => {
    if (sequence === loadSequence && state.loading) setProgress(t('stillLoading'), t('largeModels'));
  }, 25000);
  let loadingStage = 'model';
  try {
    let data;
    if (message.transport === 'host-chunks') {
      data = await readHostModel(message, {
        signal: loadAbort.signal,
        progress: (received, total) => setProgress(t('readHost'), t('transferProgress', format(received / 1048576), format(total / 1048576)), received / total)
      });
    } else {
      // Browser-only development/tests. Installed QuickLook uses host-chunks exclusively.
      const response = await fetch(message.url, { signal: loadAbort.signal, cache: 'no-store' });
      if (!response.ok) throw new Error(t('readFailed', response.status));
      data = await response.arrayBuffer();
    }
    if (sequence !== loadSequence) return;
    state.bytes = data.byteLength;
    setProgress(t('parseMeshes'), t('parseProgress', format(data.byteLength / 1048576)));
    loadingStage = 'decoder';
    const object = await readSketchUp(data, loadAbort.signal);
    if (sequence !== loadSequence || state.disposed) return;
    model = object; normalizer.add(model);
    const version = model.userData.version;
    const units = {inch:['in',1/.0254],inches:['in',1/.0254],feet:['ft',1/.3048],foot:['ft',1/.3048],
      millimeter:['mm',1000],millimeters:['mm',1000],centimeter:['cm',100],centimeters:['cm',100]};
    [state.unit,state.unitsPerMetre] = units[String(model.userData.units).toLowerCase()] || ['m',1];
    state.layers = (model.userData.layers || []).map((l, index) => ({ ...l, index, name: l.name || t('layerName', index + 1), on: l.visible !== false, initial: l.visible !== false }));
    model.traverse(o => {
      if (o.isLight) { o.visible = false; return; }
      if (!o.geometry || !(o.isMesh || o.isLine || o.isPoints || o.isSprite)) return;
      const a = o.userData.attributes || {};
      const initial = a.visible !== false;
      const type = o.userData.objectType || (o.isMesh ? 'Mesh' : o.isLine ? 'Curve' : 'Point');
      const record = { object: o, name: o.name || `${type} ${state.records.length + 1}`, type, layerIndex: a.layerIndex ?? 0, tagPath: a.tagPath,
        initial, on: initial, color: a.drawColor, originalMaterial: o.material, modes: {} };
      o.castShadow = o.isMesh && a.castsShadows !== false; o.receiveShadow = false;
      state.records.push(record);
      for (const i of record.tagPath) layerCounts.set(i, (layerCounts.get(i) || 0) + 1);
    });
    buildPalette();
    const diagnostics = model.userData.warnings || [];
    const warnings = diagnostics.length ? [t('meshWarning')] : [];
    if (!state.records.length) {
      warn(warnings, diagnostics);
      throw new Error(t('noGeometry'));
    }
    model.updateWorldMatrix(true, true); updateVisibility();
    let box = bounds();
    if (box.isEmpty()) { box = bounds(false); warnings.push(t('allHidden')); }
    const rawSize = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
    state.scale = 8 / Math.max(rawSize.x, rawSize.y, rawSize.z, .000001);
    normalizer.scale.setScalar(state.scale); normalizer.position.copy(center).multiplyScalar(-state.scale);
    model.updateWorldMatrix(true, true);
    const normalizedBox = bounds(false); ground.position.z = normalizedBox.min.z - .015; grid.position.z = ground.position.z + .005;
    let triangles = 0;
    state.records.forEach(r => { if (r.object.isMesh) triangles += (r.object.geometry.index?.count || r.object.geometry.attributes.position?.count || 0) / 3; });
    axes.position.copy(normalizer.position);
    buildEdges();
    if (triangles > 1500000) warnings.push(t('denseMesh'));
    $('metadata').replaceChildren();
    for (const text of [t('summary', format(state.records.length), format(state.layers.length)), t('triangles', format(Math.round(triangles))), null, `${format(state.bytes / 1048576)} MiB · SKP ${version || ''}`]) {
      const row = document.createElement('div');
      if (text === null) row.id = 'liveBounds';
      else row.textContent = text;
      $('metadata').append(row);
    }
    refreshVisibleBounds(); $('enterImmersive').disabled = false; $('openSnippet').disabled = !window.chrome?.webview;
    state.loaded = true; state.loading = false;
    applyMode(state.mode); updateSection();
    loadSavedViews();
    if (savedViews.length && model.userData.views?.some(usableView)) restoreView(0);
    else chooseView('iso');
    if (bounds().isEmpty()) fitBox(bounds(false), 'iso');
    $('loading').hidden = true;
    $('status').textContent = t('status', format(state.records.length), format(Math.round(triangles)));
    warn(warnings, diagnostics); renderTree(); post({ type: 'modelLoaded', count: state.records.length });
  } catch (error) {
    if (sequence === loadSequence && error.name !== 'AbortError') {
      if (/failed to fetch/i.test(errorMessage(error))) {
        showError(loadingStage === 'decoder'
          ? t('decoderFailed')
          : t('transferFailed'));
      } else showError(error);
    }
  } finally {
    if (sequence === loadSequence) clearTimeout(loadTimer);
  }
}

function wireEvents() {
  wireSnippetExport(renderer, viewport, state, renderScene);
  bindWorkspace();
  $('displayMode').onchange = event => applyMode(event.target.value);
  for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => chooseView(b.dataset.view);
  const menu = $('viewMenu');
  const menus=document.querySelectorAll('.menubar details');
  for (const b of menu.querySelectorAll('[data-projection]')) b.onclick = () => {
    if ((b.dataset.projection === 'parallel') !== state.ortho) toggleProjection();
  };
  function expand(tab,open,focus=false) {
    const heading=$(tab+'Tab'),panel=$(tab+'Panel');
    const tree=tab==='layers'||tab==='objects';
    if (tree && open) {
      const other=tab==='layers'?'objects':'layers';
      if (!$(other+'Panel').hidden) expand(other,false);
      panel.append($('treePanel'));
      $('sortObjects').hidden=tab==='layers';
      if (state.tab!==tab) {
        state.tab=tab; $('search').value=''; treeScroll.scrollTop=0;
      }
    }
    heading.setAttribute('aria-expanded',open);
    panel.hidden=!open;
    if (tree && open) renderTree();
    if (open && focus) {
      const scroller=heading.parentElement;
      const rect=heading.getBoundingClientRect(),area=scroller.getBoundingClientRect();
      if (rect.top<area.top || panel.getBoundingClientRect().bottom>area.bottom)
        scroller.scrollTop+=rect.top-area.top;
    }
  }
  for (const b of document.querySelectorAll('[data-panel]')) {
    b.onclick=()=>expand(b.dataset.panel,b.getAttribute('aria-expanded')!=='true',true);
  }
  for (const b of document.querySelectorAll('[data-open]')) {
    b.onclick=()=>{setPanel(true);expand(b.dataset.open,true,true);};
  }
  $('collapse').onclick=()=>document.querySelectorAll('[data-panel]').forEach(b=>expand(b.dataset.panel,false));
  for (const b of document.querySelectorAll('[data-link]')) {
    const target=$(b.dataset.link);
    if (b.dataset.link==='openSnippet' && !window.chrome?.webview) b.hidden=true;
    b.onclick=()=>target.click();
  }
  document.addEventListener('pointerdown',e=>{
    for (const m of menus) if (!m.contains(e.target)) m.open=false;
    if (narrow.matches && viewport.contains(e.target)) setPanel(false);
  });
  for (const m of menus) {
    m.addEventListener('click',e=>{if(e.target.closest('button'))m.open=false;});
    m.addEventListener('toggle',()=>{
      if (!m.open) return;
      for (const el of menus) if (el!==m) el.open=false;
      for (const b of m.querySelectorAll('[data-link]')) {
        const target=$(b.dataset.link);
        b.disabled=target.disabled;
        b.setAttribute('aria-pressed',target.getAttribute('aria-pressed')==='true'||target.classList.contains('active'));
      }
    });
  }
  syncViewControls();
  $('fit').onclick = () => {stopPlaying();fitAll();}; $('resetVisibility').onclick = resetVisibility; $('showAll').onclick = showAll;
  $('sectionToggle').onclick = toggleSection; $('sectionAxis').onchange = updateSection; $('sectionSlider').oninput = updateSection;
  $('search').oninput = () => { treeScroll.scrollTop = 0; renderTree(); };
  treeScroll.addEventListener('scroll', () => renderTreeWindow(), { passive: true });
  treeObserver = new ResizeObserver(() => renderTreeWindow()); treeObserver.observe(treeScroll);
  $('tree').addEventListener('keydown', e => {
    const row = e.target.closest('[data-index]');
    if (!row) return;
    const index = Number(row.dataset.index);
    const next = {ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: treeItems.length - 1}[e.key];
    if (next === undefined || next < 0 || next >= treeItems.length) return;
    e.preventDefault();
    treeScroll.scrollTop = Math.max(0, next * rowHeight - treeScroll.clientHeight / 2);
    renderTreeWindow();
    $('tree').querySelector('[data-index="' + next + '"] ' + (e.target.tagName === 'INPUT' ? 'input' : 'button'))?.focus({preventScroll:true});
  });
  $('enterImmersive').onclick = () => requestImmersive(true);
  $('exitImmersive').onclick = () => requestImmersive(false);
  document.addEventListener('fullscreenchange', () => setImmersive(Boolean(document.fullscreenElement)));
  function setPanel(open) {
    document.body.classList.toggle('sidebar-hidden', !open);
    $('toggleSidebar').setAttribute('aria-expanded', open); resize();
  }
  const narrow = matchMedia('(max-width:620px)');
  setPanel(!narrow.matches);
  narrow.addEventListener('change', () => setPanel(!narrow.matches));
  $('toggleSidebar').onclick = () => setPanel(document.body.classList.contains('sidebar-hidden'));
  function setLight(light) {
    document.body.classList.toggle('light', light);
    $('theme').title = light ? t('dark') : t('light');
  }
  let theme;
  try { theme = localStorage.getItem('SketchUpQL.theme'); } catch {}
  setLight(theme !== 'dark');
  $('theme').onclick = () => {
    const light = !document.body.classList.contains('light');
    theme = light ? 'light' : 'dark'; setLight(light);
    try { localStorage.setItem('SketchUpQL.theme', theme); } catch {}
  };
  $('grid').onclick = () => { state.grid = !state.grid; grid.visible = state.grid; $('grid').classList.toggle('active', state.grid); invalidate(); };
  $('isolate').onclick = () => { if (state.selected) { state.isolated = !state.isolated; $('isolate').classList.toggle('active', state.isolated); updateVisibility(); } };
  $('closeWarnings').onclick = () => $('warnings').hidden = true;
  $('retry').onclick = () => { if (lastLoad) loadModel(lastLoad); };
  document.addEventListener('keydown', e => {
    if ($('snippetDialog').open) return;
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 's') {
      e.preventDefault(); $('openSnippet').click(); return;
    }
    if (document.body.classList.contains('immersive')) {
      if (e.key === 'Escape') { e.preventDefault(); requestImmersive(false); }
      return;
    }
    if (e.key==='Escape') {
      const active=document.querySelector('.menubar details[open]');
      if(active){active.open=false;e.preventDefault();return;}
      if(playTimer){stopPlaying();e.preventDefault();return;}
      if(tool!=='select'){setTool('select');e.preventDefault();return;}
    }
    if (e.key === ' ' && e.target.closest('button,summary')) return;
    const editing = e.target.closest('input,textarea,select,[contenteditable=true]');
    if (editing) { if (e.key === 'Escape') { e.target.blur(); e.preventDefault(); } return; }
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    switch (e.key.toLowerCase()) {
      case ' ': case 'escape': e.preventDefault(); post({ type: 'close' }); break;
      case 'f11': e.preventDefault(); post({ type: 'fullscreen' }); break;
      case 'f': fitAll(); break;
      case 'm': setTool('measure');break;
      case 'h': setTool('pan');break;
      case 'z': setTool('zoom');break;
      case '5': chooseView('back');break;
      case '6': chooseView('left');break;
      case '7': chooseView('bottom');break;
      case 's': toggleSection(); break;
      case 'o': setTool('orbit'); break;
      case 'p': toggleProjection(); break;
      case 't': $('toggleSidebar').click(); break;
      case 'w': applyMode(state.mode === 'wire' ? 'original' : 'wire'); break;
      case 'c': $('colorByTag').click(); break;
      case 'i': $('isolate').click(); break;
      case '1': case '2': case '3': case '4': chooseView(['iso','front','right','top'][Number(e.key) - 1]); break;
    }
  });
  window.addEventListener('beforeunload', dispose);
}
function dispose() {
  if (state.disposed) return;
  state.disposed = true; loadSequence++; loadAbort?.abort(); clearTimeout(loadTimer);
  clearModel(); hiddenLinePass?.dispose(); treeObserver?.disconnect(); unbindOrbit?.(); controls?.dispose(); resizeObserver?.disconnect();
  scene?.environment?.dispose(); ground?.geometry.dispose(); ground?.material.dispose();
  edgeMaterial.dispose();
  for (const axis of axes.children){axis.geometry.dispose();axis.material.dispose();}
  grid?.geometry.dispose(); grid?.material.dispose(); renderer?.dispose();
}

try {
  initializeLanguagePicker();
  initRenderer(); wireEvents(); renderTree();
  if (window.chrome?.webview) {
    const update = $('pluginUpdate');
    update.onclick = () => post({ type: 'openUpdate' });
    window.chrome.webview.addEventListener('message', e => {
      if (e.data?.type === 'load') {
        $('pluginInfo').hidden = !e.data.pluginVersion;
        $('pluginVersion').textContent = 'v' + e.data.pluginVersion;
        loadModel(e.data);
      } else if (e.data?.type === 'pluginUpdate') {
        update.hidden = !e.data.version;
        update.title = e.data.version ? t('updateTip', e.data.version) : '';
      }
      else if (e.data?.type === 'immersiveChanged') setImmersive(e.data.active);
      else acceptHostTransfer(e.data);
    });
    post({ type: 'ready' });
  } else {
    // Local development/test route. Production QuickLook never navigates to file URLs.
    const testModel = new URLSearchParams(location.search).get('model');
    if (testModel) loadModel({ url: testModel, filename: decodeURIComponent(testModel.split('/').pop()), bytes: 0 });
    else setProgress(t('waitForHost'), t('openInExplorer'));
  }
  window.__sketchupViewer = { state, loadModel, dispose, fitAll, get scene() { return scene; }, get camera() { return camera; } };
} catch (error) {
  showError(t('graphicsError', error.message));
}
