import * as THREE from 'three';
import gsap from 'gsap';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { USE_REAL_MODEL, REAL_MODEL_URL, demoBuildings, realBuildings } from './config.js';
import { createDemoCampus } from './demoCampus.js';
import { createRealCampus } from './realCampus.js';
import { createPhotoPrototype } from './photoPrototype.js';
import { cadLayers } from './planData.js';
import './style.css';

const app = document.querySelector('#app');
app.innerHTML = `
  <aside class="sidebar">
    <div class="brand"><div class="brand-mark">U<span>3D</span></div><div><strong>UNIVO Campus</strong><small>Explorador tridimensional</small></div></div>
    <div class="sidebar-intro"><div class="eyebrow">PROTOTIPO ACADÉMICO</div><h1>Descubre el campus.</h1><p id="intro-copy">Explora los elementos del levantamiento topográfico real de la universidad.</p></div>
    <label class="search-wrap" for="search"><span aria-hidden="true">⌕</span><input id="search" type="search" placeholder="Buscar lugares..." autocomplete="off" /></label>
    <div class="list-heading"><span id="list-title">Lugares del plano</span><span id="count">—</span></div>
    <div class="building-list" id="building-list"></div>
    <div class="sidebar-bottom"><span class="dot"></span><span id="mode-label">Plano topográfico real · sin edificios modelados todavía</span></div>
  </aside>
  <main class="workspace">
    <div id="canvas-container" aria-label="Mapa 3D interactivo"></div>
    <div class="topbar"><div class="topbar-title"><div class="eyebrow">MAPA INTERACTIVO 3D</div><strong>Universidad de Oriente</strong><span>San Miguel · El Salvador</span></div><span class="demo-chip" id="demo-chip">PLANO DXF REAL</span></div>
    <div class="toolbar">
      <button id="mode-toggle" class="tool-button" title="Alternar entre plano real y demostración"><span>Ver demo 3D</span></button>
      <button id="prototype-toggle" class="tool-button prototype-button" title="Explorar un boceto tridimensional inspirado en tus fotografías"><span>Zona A 3D</span></button>
      <button id="layers-toggle" class="tool-button" aria-expanded="false" title="Mostrar u ocultar capas del plano"><span>☷ Capas</span></button>
      <button id="home" class="tool-button" title="Volver a la vista general">⌂ <span>Vista general</span></button>
      <button id="labels-toggle" class="tool-button" aria-pressed="true" title="Mostrar u ocultar etiquetas">♢ <span>Etiquetas</span></button>
    </div>
    <section class="layers-panel" id="layers-panel" hidden><h3>Capas del levantamiento</h3><div id="layers-list"></div><p>Geometría del DXF limpio; aún no son edificios en 3D.</p></section>
    <div class="hint" id="hint">Arrastra para girar · Rueda para zoom · Selecciona un marcador</div>
    <div class="info-panel" id="info-panel" hidden><div class="info-top"><span class="eyebrow" id="info-category">ELEMENTO DEL PLANO</span><button id="close-info" class="close-button" aria-label="Cerrar información">✕</button></div><div class="info-icon">⌂</div><h2 id="info-title"></h2><p id="info-description"></p><figure class="info-reference" id="info-reference" hidden><img src="/images/fachada-univo-1.webp" alt="Fotografía de referencia de la fachada" /><figcaption>Referencia visual compartida · no confirma la ubicación en el plano</figcaption></figure><button id="info-home" class="return-link">← Volver al mapa completo</button></div>
    <div class="toast" id="toast" role="status" hidden></div>
    <div class="footer-note">Versión 0.6 · Zona A, plano DXF y demo</div>
  </main>`;

const viewport = document.querySelector('#canvas-container');
const listContainer = document.querySelector('#building-list');
const searchInput = document.querySelector('#search');
const countEl = document.querySelector('#count');
const infoPanel = document.querySelector('#info-panel');
const infoTitle = document.querySelector('#info-title');
const infoDescription = document.querySelector('#info-description');
const toast = document.querySelector('#toast');
const layersPanel = document.querySelector('#layers-panel');
const modeToggle = document.querySelector('#mode-toggle');
const prototypeToggle = document.querySelector('#prototype-toggle');
const infoReference = document.querySelector('#info-reference');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#dcece9');
scene.fog = new THREE.Fog('#dcece9', 650, 1150);
const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 3000);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;
viewport.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.className = 'label-layer';
labelRenderer.domElement.style.pointerEvents = 'none';
viewport.appendChild(labelRenderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = Math.PI / 2.08;
controls.minDistance = 6;
controls.maxDistance = 900;
controls.screenSpacePanning = false;

scene.add(new THREE.HemisphereLight('#ffffff', '#a3b7a5', 2.1));
const sun = new THREE.DirectionalLight('#fff2d7', 2.25);
sun.position.set(-100, 240, 100);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -300;
sun.shadow.camera.right = 300;
sun.shadow.camera.top = 300;
sun.shadow.camera.bottom = -300;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 700;
sun.shadow.normalBias = 0.04;
scene.add(sun);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pickable = [];
let entries = new Map();
let buildingRecords = [];
let campusRoot = null;
let currentMode = 'real';
let labelsVisible = true;
let selectedId = null;
let originalOverview = null;
let layerObjects = new Map();
let switchInProgress = false;

function notice(message) { toast.textContent = message; toast.hidden = false; }
function removeNotice() { toast.hidden = true; }
function getBounds(object) { return new THREE.Box3().setFromObject(object); }
function flyTo(position, target) {
  gsap.killTweensOf(camera.position);
  gsap.killTweensOf(controls.target);
  controls.enabled = false;
  gsap.to(camera.position, { x: position.x, y: position.y, z: position.z, duration: 1.2, ease: 'power2.inOut' });
  gsap.to(controls.target, { x: target.x, y: target.y, z: target.z, duration: 1.2, ease: 'power2.inOut', onUpdate: () => controls.update(), onComplete: () => { controls.enabled = true; controls.update(); } });
}
function selectBuilding(id) {
  const entry = entries.get(id);
  if (!entry) return;
  selectedId = id;
  const bounds = getBounds(entry.object);
  const size = bounds.getSize(new THREE.Vector3());
  const target = bounds.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.z, size.y, 8);
  const distance = currentMode === 'real' ? 48 : radius * 1.8 + 7;
  const direction = new THREE.Vector3(0.80, 1.20, 1.15).normalize();
  flyTo(target.clone().addScaledVector(direction, distance), target);
  infoTitle.textContent = entry.data.name;
  infoDescription.textContent = entry.data.description || 'Información pendiente de confirmar.';
  document.querySelector('#info-category').textContent = entry.data.type.toUpperCase();
  infoPanel.hidden = false;
  infoReference.hidden = currentMode !== 'prototype' || id !== 'edificio';
  updateList();
  updateLabels();
}
function returnHome() {
  selectedId = null;
  infoPanel.hidden = true;
  if (originalOverview) flyTo(originalOverview.position, originalOverview.target);
  updateList();
  updateLabels();
}
function addLabel(object, name) {
  const node = document.createElement('div');
  node.className = 'building-label';
  node.textContent = name;
  const label = new CSS2DObject(node);
  const bounds = getBounds(object);
  const center = bounds.getCenter(new THREE.Vector3());
  center.set(center.x, bounds.max.y + (currentMode === 'real' ? 3.7 : 3), center.z);
  object.worldToLocal(center);
  label.position.copy(center);
  object.add(label);
  // Mantener el objeto y su DOM juntos para poder eliminarlos al salir del modo.
  return { node, label };
}
function disposeOldLabels() {
  for (const entry of entries.values()) {
    entry.label.label.removeFromParent();
    entry.label.node.remove();
  }
  // CSS2DRenderer mantiene nodos HTML independientes del canvas WebGL.
  // Limpiarlos impide etiquetas fantasmas después de alternar varias veces.
  labelRenderer.domElement.replaceChildren();
}
function updateLabels() {
  for (const entry of entries.values()) {
    const featured = currentMode === 'demo' || entry.data.featured || entry.data.id === selectedId;
    entry.label.node.style.display = labelsVisible && featured ? '' : 'none';
  }
}
// Recalcular la visibilidad, NO crear etiquetas nuevas por cada frame.
// La seleccionada tiene prioridad; las que se superponen se ocultan.
function layoutLabels() {
  if (!entries.size) return;
  scene.updateMatrixWorld(true);
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  if (!width || !height) return;
  const reserved = [];
  const sorted = [...entries.values()].sort((a, b) =>
    Number(b.data.id === selectedId) - Number(a.data.id === selectedId));
  const world = new THREE.Vector3();
  const screen = new THREE.Vector3();
  for (const entry of sorted) {
    const el = entry.label.node;
    const featured = currentMode === 'demo' || entry.data.featured || entry.data.id === selectedId;
    if (!labelsVisible || !featured || !entry.label.label.parent) {
      el.style.display = 'none';
      continue;
    }
    entry.label.label.getWorldPosition(world);
    screen.copy(world).project(camera);
    const x = (screen.x * 0.5 + 0.5) * width;
    const y = (1 - (screen.y * 0.5 + 0.5)) * height;
    const w = Math.max(98, el.offsetWidth || 98);
    const h = Math.max(33, el.offsetHeight || 33);
    const rect = { left: x - w / 2 - 8, right: x + w / 2 + 8,
      top: y - h / 2 - 9, bottom: y + h / 2 + 9 };
    const offscreen = screen.z < -1 || screen.z > 1 || rect.right < 5 ||
      rect.left > width - 5 || rect.bottom < 12 || rect.top > height - 12;
    const overlapping = reserved.some(r => rect.left < r.right && rect.right > r.left &&
      rect.top < r.bottom && rect.bottom > r.top);
    if (offscreen || overlapping) {
      el.style.display = 'none';
    } else {
      el.style.display = '';
      reserved.push(rect);
    }
  }
}
function registerBuildings(buildings, records) {
  buildingRecords = records.filter((r) => buildings.has(r.id));
  for (const data of buildingRecords) {
    const object = buildings.get(data.id);
    entries.set(data.id, { data, object, label: addLabel(object, data.name) });
    object.traverse((child) => { if (child.isMesh) { child.userData.buildingId = data.id; pickable.push(child); } });
  }
  updateList();
  updateLabels();
}
function updateList() {
  const query = searchInput.value.trim().toLocaleLowerCase('es');
  const filtered = buildingRecords.filter((item) => `${item.name} ${item.type}`.toLocaleLowerCase('es').includes(query));
  countEl.textContent = `${filtered.length}`;
  listContainer.replaceChildren();
  filtered.forEach((record, i) => {
    const button = document.createElement('button');
    button.className = `building-item${record.id === selectedId ? ' active' : ''}`;
    button.type = 'button';
    const number = document.createElement('span'); number.className = 'building-num'; number.textContent = String(i + 1).padStart(2, '0');
    const details = document.createElement('span'); details.className = 'building-details';
    const name = document.createElement('strong'); name.textContent = record.name;
    const type = document.createElement('small'); type.textContent = record.type;
    details.append(name, type);
    const arrow = document.createElement('span'); arrow.className = 'building-arrow'; arrow.textContent = '↗';
    button.append(number, details, arrow);
    button.addEventListener('click', () => selectBuilding(record.id));
    listContainer.appendChild(button);
  });
  if (!filtered.length) {
    const empty = document.createElement('p'); empty.className = 'empty-state';
    empty.textContent = 'No encontramos elementos con ese nombre.';
    listContainer.appendChild(empty);
  }
}
function configureLayers() {
  const list = document.querySelector('#layers-list');
  list.replaceChildren();
  for (const layer of cadLayers) {
    const obj = layerObjects.get(layer.id);
    if (!obj) continue;
    const label = document.createElement('label');
    label.className = 'layer-row';
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = true;
    checkbox.addEventListener('change', () => { obj.visible = checkbox.checked; });
    const dot = document.createElement('span'); dot.className = 'layer-dot'; dot.style.background = layer.color;
    const name = document.createElement('span'); name.textContent = layer.name;
    label.append(checkbox, dot, name);
    list.appendChild(label);
  }
}
async function activateMode(mode) {
  if (switchInProgress) return;
  switchInProgress = true;
  modeToggle.disabled = true;
  prototypeToggle.disabled = true;
  try {
    disposeOldLabels();
    if (campusRoot) { scene.remove(campusRoot); campusRoot = null; }
    entries.clear(); pickable = []; buildingRecords = []; layerObjects.clear();
    selectedId = null; infoPanel.hidden = true; infoReference.hidden = true; removeNotice();
    searchInput.value = '';
    currentMode = mode;
    if (mode === 'real') {
      const real = await createRealCampus();
      campusRoot = real.campus;
      layerObjects = real.layerObjects;
      scene.add(campusRoot);
      registerBuildings(real.buildings, real.records);
      configureLayers();
      document.querySelector('#demo-chip').textContent = 'PLANO DXF REAL';
      document.querySelector('#mode-label').textContent = 'Levantamiento topográfico · edificios 3D pendientes';
      document.querySelector('#list-title').textContent = 'Lugares del plano';
      document.querySelector('#intro-copy').textContent = 'Observa el trazado real y explora las ubicaciones marcadas en el levantamiento.';
      document.querySelector('#hint').textContent = 'Arrastra para girar · Rueda para zoom · Selecciona un marcador';
      modeToggle.querySelector('span').textContent = 'Ver demo 3D';
      document.querySelector('#layers-toggle').hidden = false;
      const target = new THREE.Vector3(-17, 0, -2);
      const pos = new THREE.Vector3(120, 191, 235);
      camera.position.copy(pos); controls.target.copy(target);
      originalOverview = { position: pos.clone(), target: target.clone() };
      controls.maxDistance = 1200;
      scene.fog = new THREE.Fog('#dcece9', 670, 1300);
    } else if (mode === 'prototype') {
      const model = await createPhotoPrototype();
      campusRoot = model.campus;
      scene.add(campusRoot);
      registerBuildings(model.buildings, model.records);
      const modelBounds = getBounds(campusRoot);
      const modelSize = modelBounds.getSize(new THREE.Vector3());
      const target = modelBounds.getCenter(new THREE.Vector3());
      const scale = Math.max(modelSize.x, modelSize.y, modelSize.z);
      const pos = target.clone().add(new THREE.Vector3(scale * .46, scale * .71, scale * .8));
      camera.position.copy(pos); controls.target.copy(target);
      originalOverview = { position: pos.clone(), target: target.clone() };
      controls.maxDistance = 650;
      scene.fog = new THREE.Fog('#dcece9', 350, 750);
      document.querySelector('#demo-chip').textContent = 'ZONA A v0.6';
      document.querySelector('#mode-label').textContent = 'Zona A estilizada · distribución y alturas aproximadas';
      document.querySelector('#list-title').textContent = 'Instalaciones de Zona A';
      document.querySelector('#intro-copy').textContent = 'Explora biblioteca, cafetín, piscina, fuente y accesos. Las posiciones siguen siendo aproximadas.';
      document.querySelector('#hint').textContent = 'Gira el campus y selecciona una zona para acercarte';
      modeToggle.querySelector('span').textContent = 'Ver plano real';
      document.querySelector('#layers-toggle').hidden = true;
      layersPanel.hidden = true;
      document.querySelector('#layers-toggle').setAttribute('aria-expanded', 'false');
    } else {
      let buildings, records;
      if (USE_REAL_MODEL) {
        try {
          const gltf = await new GLTFLoader().loadAsync(REAL_MODEL_URL);
          campusRoot = gltf.scene;
          buildings = new Map();
          for (const item of realBuildings) {
            const object = campusRoot.getObjectByName(item.objectName);
            if (object) buildings.set(item.id, object);
          }
          records = realBuildings;
        } catch (error) {
          console.warn('No se pudo cargar el GLB final; se mostrará la demo.', error);
        }
      }
      if (!campusRoot) {
        const demo = createDemoCampus();
        campusRoot = demo.campus; buildings = demo.buildings; records = demoBuildings;
      }
      scene.add(campusRoot);
      registerBuildings(buildings, records);
      const bounds = getBounds(campusRoot);
      const target = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const scale = Math.max(size.x, size.z, size.y);
      const pos = target.clone().add(new THREE.Vector3(scale * 0.70, scale * 0.89, scale * 0.89));
      camera.position.copy(pos); controls.target.copy(target);
      originalOverview = { position: pos.clone(), target: target.clone() };
      controls.maxDistance = Math.max(150, scale * 3.6);
      scene.fog = new THREE.Fog('#dcece9', 230, 450);
      document.querySelector('#demo-chip').textContent = USE_REAL_MODEL ? 'MODELO GLB' : 'MODO DEMO';
      document.querySelector('#mode-label').textContent = 'Maqueta ficticia · no representa el campus real';
      document.querySelector('#list-title').textContent = 'Edificios demo';
      document.querySelector('#intro-copy').textContent = 'Prueba los acercamientos y la selección de edificios antes de modelar el campus real.';
      document.querySelector('#hint').textContent = 'Arrastra para girar · Rueda para zoom · Clic para seleccionar';
      modeToggle.querySelector('span').textContent = 'Ver plano real';
      document.querySelector('#layers-toggle').hidden = true;
      layersPanel.hidden = true;
      document.querySelector('#layers-toggle').setAttribute('aria-expanded', 'false');
    }
    prototypeToggle.querySelector('span').textContent = mode === 'prototype' ? 'Volver al plano' : 'Zona A 3D';
    prototypeToggle.classList.toggle('is-active', mode === 'prototype');
    controls.enabled = true;
    controls.update();
  } catch (error) {
    console.error('Fallo al cargar el modo', mode, error);
    notice('No se pudo cargar el archivo GLB de referencia. Revisa public/models/campus_referencia.glb.');
  } finally {
    switchInProgress = false;
    modeToggle.disabled = false;
    prototypeToggle.disabled = false;
  }
}

let mouseDown = null;
renderer.domElement.addEventListener('pointerdown', (event) => { mouseDown = { x: event.clientX, y: event.clientY }; });
renderer.domElement.addEventListener('pointerup', (event) => {
  if (!mouseDown || Math.hypot(event.clientX - mouseDown.x, event.clientY - mouseDown.y) > 5) return;
  mouseDown = null;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(pickable, false)[0];
  if (hit?.object?.userData.buildingId) selectBuilding(hit.object.userData.buildingId);
});
renderer.domElement.addEventListener('pointerleave', () => { mouseDown = null; });
document.querySelector('#home').addEventListener('click', returnHome);
document.querySelector('#info-home').addEventListener('click', returnHome);
document.querySelector('#close-info').addEventListener('click', () => { infoPanel.hidden = true; selectedId = null; updateList(); updateLabels(); });
document.querySelector('#labels-toggle').addEventListener('click', (event) => {
  labelsVisible = !labelsVisible;
  updateLabels();
  event.currentTarget.setAttribute('aria-pressed', String(labelsVisible));
});
modeToggle.addEventListener('click', () => activateMode(currentMode === 'real' ? 'demo' : 'real'));
prototypeToggle.addEventListener('click', () => activateMode(currentMode === 'prototype' ? 'real' : 'prototype'));
document.querySelector('#layers-toggle').addEventListener('click', (event) => {
  layersPanel.hidden = !layersPanel.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!layersPanel.hidden));
});
searchInput.addEventListener('input', updateList);
window.addEventListener('keydown', (event) => { if (event.key === 'Escape') returnHome(); });
const resize = () => {
  const width = Math.max(1, viewport.clientWidth);
  const height = Math.max(1, viewport.clientHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  labelRenderer.setSize(width, height);
};
new ResizeObserver(resize).observe(viewport);
resize();
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  layoutLabels();
}
animate();
activateMode('prototype');
