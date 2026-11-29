import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// --- ESTADO GLOBAL ---
let scene, camera, renderer, controls;
let campusModel = null;
let sunLight = null;

// Ajustes sencillos de rendimiento. Se pueden cambiar más adelante.
const ENABLE_SHADOWS = false;
const MAX_PIXEL_RATIO = 1.5;
let locationsData = [];
let currentLocation = null;
let initialView = {
  position: new THREE.Vector3(150, 120, 160),
  target: new THREE.Vector3(0, 0, 0)
};

// Marcador visual de resaltado
let highlightMarker = null;

// Animación de cámara
let isTransitioning = false;
let transitionStartTime = 0;
let transitionDuration = 1600; // se ajusta según la distancia
let startCamPos = new THREE.Vector3();
let targetCamPos = new THREE.Vector3();
let startControlsTarget = new THREE.Vector3();
let endControlsTarget = new THREE.Vector3();

function startCameraTransition() {
  const distance = startCamPos.distanceTo(targetCamPos);
  transitionDuration = THREE.MathUtils.clamp(distance * 7, 1250, 2400);
  transitionStartTime = performance.now();
  isTransitioning = true;
  controls.enabled = false;
}

// Modo Calibrador / Editor
let isEditorOpen = false;
let raycaster = new THREE.Raycaster();
let mouse = new THREE.Vector2();
let lastRaycastPoint = null;

// Elementos del DOM
const container = document.getElementById('canvas-container');
const loaderOverlay = document.getElementById('loader');
const loaderProgress = document.getElementById('loader-progress');
const loaderStatus = document.getElementById('loader-status');
const locationSelect = document.getElementById('location-select');
const locationSearch = document.getElementById('location-search');
const btnResetView = document.getElementById('btn-reset-view');
const btnEditorToggle = document.getElementById('btn-editor-toggle');

// Modal Info Card
const infoModal = document.getElementById('info-modal');
const modalTitle = document.getElementById('modal-title');
const modalPhoto = document.getElementById('modal-photo');
const modalNoPhoto = document.getElementById('modal-no-photo');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnPhotoZoom = document.getElementById('btn-photo-zoom');
const photoNote = document.getElementById('photo-note');
const photoDialog = document.getElementById('photo-dialog');
const photoDialogImage = document.getElementById('photo-dialog-image');
const photoDialogTitle = document.getElementById('photo-dialog-title');
const btnClosePhoto = document.getElementById('btn-close-photo');

// Editor Elements
const editorPanel = document.getElementById('editor-panel');
const editorLocSelect = document.getElementById('editor-loc-select');
const btnCloseEditor = document.getElementById('btn-close-editor');
const camCoordsInfo = document.getElementById('cam-coords-info');
const targetCoordsInfo = document.getElementById('target-coords-info');
const markerCoordsInfo = document.getElementById('marker-coords-info');
const btnSaveCurrentLoc = document.getElementById('btn-save-current-loc');
const btnExportJson = document.getElementById('btn-export-json');

// --- INICIALIZACIÓN ---
async function init() {
  locationSelect.disabled = true;
  initScene();
  initLights();
  initHighlightMarker();
  initEventListeners();
  
  // Cargar datos de ubicaciones
  await loadLocationsData();

  // Cargar modelo 3D
  loadCampusModel();

  // Loop de render
  animate(0);
}

// 1. Escena, Cámara y Renderer
function initScene() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9eef0);
  scene.fog = new THREE.FogExp2(0xe9eef0, 0.00045);

  const aspect = window.innerWidth / window.innerHeight;
  camera = new THREE.PerspectiveCamera(45, aspect, 0.2, 5000);
  camera.position.copy(initialView.position);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.shadowMap.enabled = ENABLE_SHADOWS;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  // Controles de órbita
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI / 2 - 0.02; // No bajar bajo el suelo
  controls.minDistance = 4;
  controls.maxDistance = 2000;
  controls.target.copy(initialView.target);
}

// 2. Iluminación natural de exterior
function initLights() {
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x889bb0, 0.5);
  hemiLight.position.set(0, 300, 0);
  scene.add(hemiLight);

  sunLight = new THREE.DirectionalLight(0xfff5e4, 1.4);
  sunLight.position.set(200, 350, 180);
  sunLight.castShadow = ENABLE_SHADOWS;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
}

// 3. Marcador ligero: aro rojo y una guía vertical translúcida.
function initHighlightMarker() {
  highlightMarker = new THREE.Group();

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.25, 1.75, 32),
    new THREE.MeshBasicMaterial({
      color: 0xf04747, transparent: true, opacity: 0.85,
      depthWrite: false, side: THREE.DoubleSide
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  ring.name = 'aro';
  highlightMarker.add(ring);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.24, 5, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xff4c50, transparent: true, opacity: 0.18,
      depthWrite: false, side: THREE.DoubleSide
    })
  );
  beam.position.y = 2.5;
  highlightMarker.add(beam);
  highlightMarker.userData.ring = ring;
  highlightMarker.visible = false;
  scene.add(highlightMarker);
}

// 4. Carga del modelo GLB limpio
function loadCampusModel() {
  const loader = new GLTFLoader();

  loader.load(
    '/models/campus.glb',
    (gltf) => {
      campusModel = gltf.scene;

      campusModel.traverse((child) => {
        if (child.isMesh) {
          // Las copias de vegetación necesitan límites correctos para el recorte de cámara.
          if (child.isInstancedMesh) child.computeBoundingSphere();
          child.castShadow = ENABLE_SHADOWS;
          child.receiveShadow = ENABLE_SHADOWS;
          if (child.material && typeof child.material.roughness === 'number') {
            child.material.roughness = Math.max(child.material.roughness, 0.35);
          }
        }
      });

      // El modelo de Blender mide ~0.93 unidades (donde 1 unidad = 500m)
      // Escalamos por 500 para que 1 unidad Three.js = 1 metro real
      campusModel.scale.set(500, 500, 500);
      scene.add(campusModel);

      // Calcular centro y tamaño del campus real
      campusModel.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(campusModel);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);

      // Ajustar vista general inicial sobre el centro del campus
      initialView.target.copy(center);
      initialView.position.set(
        center.x + maxDim * 0.6,
        center.y + maxDim * 0.45,
        center.z + maxDim * 0.65
      );

      controls.target.copy(initialView.target);
      camera.position.copy(initialView.position);
      controls.minDistance = 3;
      controls.maxDistance = maxDim * 3.5;
      camera.far = Math.max(1500, maxDim * 6);
      camera.updateProjectionMatrix();
      controls.update();

      // Ajustar sombras según la escala real del campus
      if (sunLight) {
        sunLight.position.set(center.x + maxDim * 0.6, center.y + maxDim * 0.9, center.z + maxDim * 0.5);
        sunLight.target.position.copy(center);
        sunLight.shadow.camera.left = -maxDim * 0.65;
        sunLight.shadow.camera.right = maxDim * 0.65;
        sunLight.shadow.camera.top = maxDim * 0.65;
        sunLight.shadow.camera.bottom = -maxDim * 0.65;
        sunLight.shadow.camera.near = 10;
        sunLight.shadow.camera.far = maxDim * 2.5;
        sunLight.shadow.camera.updateProjectionMatrix();
        scene.add(sunLight.target);
      }

      // Habilitar el buscador solo cuando el modelo ya está listo
      locationSelect.disabled = false;

      // Ocultar pantalla de carga
      loaderStatus.textContent = '¡Campus listo!';
      loaderProgress.style.width = '100%';
      setTimeout(() => {
        loaderOverlay.classList.add('hidden');
      }, 350);
    },
    (xhr) => {
      if (xhr.lengthComputable) {
        const percent = (xhr.loaded / xhr.total) * 100;
        loaderProgress.style.width = percent.toFixed(0) + '%';
        loaderStatus.textContent = `Cargando campus 3D (${percent.toFixed(0)}%)...`;
      }
    },
    (error) => {
      console.error('Error al cargar el campus:', error);
      loaderStatus.textContent = 'Error al cargar el modelo 3D. Verifica campus.glb';
    }
  );
}

// 5. Carga de JSON de ubicaciones
async function loadLocationsData() {
  try {
    const res = await fetch('/data/ubicaciones.json');
    const data = await res.json();
    locationsData = data.locations || [];

    populateDropdowns();
  } catch (err) {
    console.error('No se pudo cargar ubicaciones.json:', err);
  }
}

// 6. Búsqueda y menú: reutilizamos las 84 ubicaciones del JSON.
function normalizeText(value) {
  return value.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function populateDropdowns() {
  editorLocSelect.innerHTML = '<option value="">Selecciona aula para calibrar...</option>';
  locationsData.forEach((loc) => {
    const option = new Option(loc.name, loc.id);
    editorLocSelect.add(option);
  });
  filterLocations();
}

function filterLocations() {
  const query = normalizeText(locationSearch.value.trim());
  const selected = locationSelect.value;
  const matches = locationsData.filter((loc) => normalizeText(loc.name).includes(query));

  locationSelect.replaceChildren(new Option(
    query ? `${matches.length} resultado(s) · Elige un lugar` : 'Seleccionar aula o zona...',
    ''
  ));
  matches.forEach((loc) => locationSelect.add(new Option(loc.name, loc.id)));
  locationSelect.value = matches.some((loc) => loc.id === selected) ? selected : '';
}

// 7. Usar los puntos ya calibrados sin apuntar por debajo del suelo.
function validPoint(point) {
  return Array.isArray(point) && point.length === 3 && point.every(Number.isFinite);
}

function flyToLocation(loc) {
  currentLocation = loc;
  lastRaycastPoint = null;
  markerCoordsInfo.textContent = 'Haz clic sobre el modelo';

  const rawMarker = loc.highlight?.position;
  const marker = validPoint(rawMarker) && rawMarker.some((number) => number !== 0)
    ? new THREE.Vector3(...rawMarker) : null;
  const savedPosition = validPoint(loc.camera?.position);
  const savedTarget = validPoint(loc.camera?.target);

  if (savedPosition) targetCamPos.set(...loc.camera.position);
  else targetCamPos.copy(initialView.position);

  if (savedTarget) endControlsTarget.set(...loc.camera.target);
  else endControlsTarget.copy(initialView.target);

  if (marker) {
    // Algunos objetivos antiguos miran decenas de metros debajo de la puerta.
    if (!savedTarget || endControlsTarget.distanceTo(marker) > 18 || endControlsTarget.y < marker.y - 5) {
      endControlsTarget.copy(marker);
      endControlsTarget.y += 1.2;
    }

    const offset = targetCamPos.clone().sub(marker);
    const horizontal = Math.hypot(offset.x, offset.z);

    // Respetar la dirección original, pero evitar vistas demasiado distantes.
    if (!savedPosition || horizontal < 5 || horizontal > 55) {
      const direction = new THREE.Vector3(offset.x, 0, offset.z);
      if (direction.lengthSq() < 0.001) direction.set(1, 0, 1);
      direction.normalize().multiplyScalar(24);
      targetCamPos.set(marker.x + direction.x, marker.y + 12, marker.z + direction.z);
    } else {
      targetCamPos.y = THREE.MathUtils.clamp(targetCamPos.y, marker.y + 4, marker.y + 38);
    }
  }

  startCamPos.copy(camera.position);
  startControlsTarget.copy(controls.target);
  startCameraTransition();

  if (marker) {
    highlightMarker.position.copy(marker);
    highlightMarker.position.y += 0.08;
    highlightMarker.visible = true;
  } else {
    highlightMarker.visible = false;
  }
  displayInfoModal(loc);
}

// 8. Mostrar tarjeta con foto de la vida real o dejar en blanco
function displayInfoModal(loc) {
  modalTitle.textContent = loc.name;
  modalPhoto.alt = `Fotografía de ${loc.name}`;
  modalPhoto.classList.add('hidden');
  modalNoPhoto.classList.remove('hidden');
  btnPhotoZoom.classList.add('hidden');
  photoNote.classList.add('hidden');
  modalPhoto.removeAttribute('src');

  if (loc.image) {
    const imagePath = loc.image.split('/').map(encodeURIComponent).join('/');
    modalPhoto.onload = () => {
      modalPhoto.classList.remove('hidden');
      modalNoPhoto.classList.add('hidden');
      btnPhotoZoom.classList.remove('hidden');
      photoNote.classList.remove('hidden');
    };
    modalPhoto.onerror = () => {
      modalPhoto.classList.add('hidden');
      modalNoPhoto.classList.remove('hidden');
      btnPhotoZoom.classList.add('hidden');
      photoNote.classList.add('hidden');
    };
    modalPhoto.src = `/${imagePath}`;
  }

  infoModal.classList.remove('hidden');
}

// Cerrar tarjeta
function closeModal() {
  if (photoDialog.open) photoDialog.close();
  infoModal.classList.add('hidden');
  highlightMarker.visible = false;
  currentLocation = null;
  locationSelect.value = '';
  isTransitioning = false;
  controls.enabled = true;
}

// Restablecer vista inicial
function resetToOverview() {
  closeModal();
  startCamPos.copy(camera.position);
  targetCamPos.copy(initialView.position);
  startControlsTarget.copy(controls.target);
  endControlsTarget.copy(initialView.target);
  startCameraTransition();
}

// 9. Event Listeners
function initEventListeners() {
  window.addEventListener('resize', onWindowResize);
  locationSearch.addEventListener('input', filterLocations);
  locationSearch.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && locationSearch.value.trim()) {
      const firstResult = locationSelect.options[1];
      if (!firstResult) return;
      locationSelect.value = firstResult.value;
      locationSelect.dispatchEvent(new Event('change'));
      locationSearch.blur();
    }
  });

  // Cambio en el desplegable principal
  locationSelect.addEventListener('change', (e) => {
    const selectedId = e.target.value;
    if (!selectedId) {
      resetToOverview();
      return;
    }
    const loc = locationsData.find((l) => l.id === selectedId);
    if (loc) {
      flyToLocation(loc);
      if (isEditorOpen) {
        editorLocSelect.value = loc.id;
      }
    }
  });

  // Botón cerrar tarjeta
  btnCloseModal.addEventListener('click', closeModal);

  // Abrir la misma foto en grande, sin cargar otra imagen.
  modalPhoto.addEventListener('click', () => btnPhotoZoom.click());
  btnPhotoZoom.addEventListener('click', () => {
    if (!modalPhoto.naturalWidth) return;
    photoDialogImage.src = modalPhoto.src;
    photoDialogImage.alt = modalPhoto.alt;
    photoDialogTitle.textContent = modalTitle.textContent;
    photoDialog.showModal();
  });
  btnClosePhoto.addEventListener('click', () => photoDialog.close());
  photoDialog.addEventListener('click', (event) => {
    if (event.target === photoDialog) photoDialog.close();
  });

  // Botón restablecer vista
  btnResetView.addEventListener('click', resetToOverview);

  // Botón alternar calibrador
  btnEditorToggle.addEventListener('click', () => {
    isEditorOpen = !isEditorOpen;
    btnEditorToggle.classList.toggle('active', isEditorOpen);
    editorPanel.classList.toggle('hidden', !isEditorOpen);
  });

  btnCloseEditor.addEventListener('click', () => {
    isEditorOpen = false;
    btnEditorToggle.classList.remove('active');
    editorPanel.classList.add('hidden');
  });

  // No reutilizar accidentalmente un clic anterior al cambiar de aula.
  editorLocSelect.addEventListener('change', () => {
    lastRaycastPoint = null;
    markerCoordsInfo.textContent = 'Haz clic sobre el modelo';
  });

  // Editor: Guardar vista actual a aula seleccionada
  btnSaveCurrentLoc.addEventListener('click', async () => {
    const locId = editorLocSelect.value || (currentLocation ? currentLocation.id : null);
    if (!locId) {
      alert('Selecciona un aula en el menú del calibrador primero.');
      return;
    }

    const loc = locationsData.find((l) => l.id === locId);
    if (loc) {
      loc.camera = {
        position: [
          parseFloat(camera.position.x.toFixed(2)),
          parseFloat(camera.position.y.toFixed(2)),
          parseFloat(camera.position.z.toFixed(2))
        ],
        target: [
          parseFloat(controls.target.x.toFixed(2)),
          parseFloat(controls.target.y.toFixed(2)),
          parseFloat(controls.target.z.toFixed(2))
        ]
      };

      if (lastRaycastPoint) {
        loc.highlight = {
          position: [
            parseFloat(lastRaycastPoint.x.toFixed(2)),
            parseFloat(lastRaycastPoint.y.toFixed(2)),
            parseFloat(lastRaycastPoint.z.toFixed(2))
          ],
          size: [2, 3]
        };
        highlightMarker.position.copy(lastRaycastPoint);
        highlightMarker.position.y += 0.08;
        highlightMarker.visible = true;
      }

      // Guardar automáticamente en disco mediante la API de Vite
      try {
        const payload = JSON.stringify({
          version: '1.0',
          total: locationsData.length,
          locations: locationsData
        }, null, 2);

        const res = await fetch('/api/save-locations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload
        });

        if (res.ok) {
          alert(`¡Guardado en disco! La posición y vista del aula "${loc.name}" ya quedaron registradas.`);
        } else {
          alert(`¡Vista asignada en memoria para "${loc.name}"! Usa "Descargar JSON" para respaldar.`);
        }
      } catch (e) {
        alert(`¡Vista asignada en memoria para "${loc.name}"!`);
      }
    }
  });

  // Editor: Descargar JSON actualizado
  btnExportJson.addEventListener('click', () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({
      version: '1.0',
      total: locationsData.length,
      locations: locationsData
    }, null, 2));

    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', 'ubicaciones.json');
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  });

  // Clic en canvas 3D para Raycasting
  renderer.domElement.addEventListener('pointerdown', (e) => {
    // Si estamos en modo editor, registrar el punto de clic exacto sobre el edificio
    if (isEditorOpen && campusModel) {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(campusModel.children, true);

      if (intersects.length > 0) {
        lastRaycastPoint = intersects[0].point;
        markerCoordsInfo.textContent = `X: ${lastRaycastPoint.x.toFixed(2)}, Y: ${lastRaycastPoint.y.toFixed(2)}, Z: ${lastRaycastPoint.z.toFixed(2)}`;
        highlightMarker.position.copy(lastRaycastPoint);
        highlightMarker.position.y += 0.08;
        highlightMarker.visible = true;
      }
    }
  });

  // El calibrador solo se abre en desarrollo, nunca en la página pública.
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isEditorOpen) {
        isEditorOpen = false;
        btnEditorToggle.classList.remove('active');
        editorPanel.classList.add('hidden');
      } else {
        closeModal();
      }
      return;
    }

    const editingText = ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
    if (!editingText && import.meta.env.DEV && e.key.toLowerCase() === 'e') {
      btnEditorToggle.click();
    }
  });
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// 10. Loop de render y animación
function animate(time) {
  requestAnimationFrame(animate);

  // Animación de cámara
  if (isTransitioning) {
    const elapsed = performance.now() - transitionStartTime;
    const progress = Math.min(elapsed / transitionDuration, 1);

    // Frenado suave al inicio y al final del recorrido.
    const ease = progress * progress * progress *
      (progress * (progress * 6 - 15) + 10);

    camera.position.lerpVectors(startCamPos, targetCamPos, ease);
    // Pequeño arco para que los vuelos largos no atraviesen edificios.
    const distance = startCamPos.distanceTo(targetCamPos);
    camera.position.y += Math.sin(Math.PI * ease) * Math.min(18, distance * 0.08);
    controls.target.lerpVectors(startControlsTarget, endControlsTarget, ease);

    if (progress >= 1) {
      isTransitioning = false;
      controls.enabled = true;
    }
  }

  // Solo pulsa el aro; la guía vertical conserva su altura.
  if (highlightMarker?.visible) {
    const pulse = 1 + Math.sin(time * 0.003) * 0.08;
    highlightMarker.userData.ring.scale.set(pulse, pulse, 1);
  }

  // Actualizar coordenadas en el panel de calibración si está abierto
  if (isEditorOpen) {
    camCoordsInfo.textContent = `X: ${camera.position.x.toFixed(1)}, Y: ${camera.position.y.toFixed(1)}, Z: ${camera.position.z.toFixed(1)}`;
    targetCoordsInfo.textContent = `X: ${controls.target.x.toFixed(1)}, Y: ${controls.target.y.toFixed(1)}, Z: ${controls.target.z.toFixed(1)}`;
  }

  // También actualiza la orientación durante el vuelo, no solo al terminar.
  // OrbitControls sincroniza su cámara y amortiguación aunque no admita clics.
  controls.update();
  renderer.render(scene, camera);
}

// Iniciar aplicación
init();
