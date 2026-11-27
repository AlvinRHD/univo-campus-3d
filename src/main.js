import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// --- ESTADO GLOBAL ---
let scene, camera, renderer, controls;
let campusModel = null;
let sunLight = null;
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
const transitionDuration = 1200; // ms
let startCamPos = new THREE.Vector3();
let targetCamPos = new THREE.Vector3();
let startControlsTarget = new THREE.Vector3();
let endControlsTarget = new THREE.Vector3();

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
const btnResetView = document.getElementById('btn-reset-view');
const btnEditorToggle = document.getElementById('btn-editor-toggle');

// Modal Info Card
const infoModal = document.getElementById('info-modal');
const modalTitle = document.getElementById('modal-title');
const modalPhoto = document.getElementById('modal-photo');
const modalNoPhoto = document.getElementById('modal-no-photo');
const btnCloseModal = document.getElementById('btn-close-modal');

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
  scene.background = new THREE.Color(0xdce7f0);
  scene.fog = new THREE.FogExp2(0xdce7f0, 0.0006);

  const aspect = window.innerWidth / window.innerHeight;
  camera = new THREE.PerspectiveCamera(45, aspect, 0.5, 5000);
  camera.position.copy(initialView.position);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  container.appendChild(renderer.domElement);

  // Controles de órbita
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI / 2 - 0.02; // No bajar bajo el suelo
  controls.minDistance = 2;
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
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
}

// 3. Marcador de resaltado (Aro pulsante y baliza - ROJO)
function initHighlightMarker() {
  const group = new THREE.Group();

  // Anillo exterior brillante rojo
  const ringGeo = new THREE.RingGeometry(1.8, 2.5, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff1e1e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  group.add(ring);

  // Baliza vertical visible roja
  const beaconGeo = new THREE.CylinderGeometry(0.12, 0.12, 6, 16);
  beaconGeo.translate(0, 3, 0);
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xff2828,
    transparent: true,
    opacity: 0.85
  });
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  group.add(beacon);

  // Luz puntual roja para iluminar la entrada seleccionada
  const pointLight = new THREE.PointLight(0xff1e1e, 3, 15);
  pointLight.position.set(0, 3, 0);
  group.add(pointLight);

  group.visible = false;
  scene.add(group);
  highlightMarker = group;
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
          child.castShadow = true;
          child.receiveShadow = true;
          if (child.material) {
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

// 6. Poblar menús desplegables
function populateDropdowns() {
  locationSelect.innerHTML = '<option value="">📍 Seleccionar aula o zona...</option>';
  editorLocSelect.innerHTML = '<option value="">Selecciona aula para calibrar...</option>';

  locationsData.forEach((loc) => {
    const opt = document.createElement('option');
    opt.value = loc.id;
    opt.textContent = loc.name;
    locationSelect.appendChild(opt);

    const optEdit = document.createElement('option');
    optEdit.value = loc.id;
    optEdit.textContent = loc.name;
    editorLocSelect.appendChild(optEdit);
  });
}

// 7. Transición suave de cámara (Easing)
function flyToLocation(loc) {
  currentLocation = loc;

  // Si tiene coordenadas guardadas válidas
  const hasCamCoords = loc.camera && loc.camera.position && (loc.camera.position[0] !== 0 || loc.camera.position[1] !== 50);

  if (hasCamCoords) {
    targetCamPos.set(...loc.camera.position);
    endControlsTarget.set(...loc.camera.target);
  } else if (loc.highlight && loc.highlight.position && (loc.highlight.position[0] !== 0 || loc.highlight.position[1] !== 0)) {
    // Si tiene posición de marcador calculada
    const markPos = new THREE.Vector3(...loc.highlight.position);
    endControlsTarget.copy(markPos);
    targetCamPos.set(markPos.x + 20, markPos.y + 15, markPos.z + 22);
  } else {
    // Vista general mientras se calibra la posición exacta
    endControlsTarget.copy(initialView.target);
    targetCamPos.copy(initialView.position);
  }

  startCamPos.copy(camera.position);
  startControlsTarget.copy(controls.target);
  transitionStartTime = performance.now();
  isTransitioning = true;

  // Posicionar marcador visual
  if (loc.highlight && loc.highlight.position && (loc.highlight.position[0] !== 0 || loc.highlight.position[1] !== 0)) {
    highlightMarker.position.set(...loc.highlight.position);
    highlightMarker.visible = true;
  } else {
    highlightMarker.visible = false;
  }

  // Mostrar tarjeta de información con foto real
  displayInfoModal(loc);
}

// 8. Mostrar tarjeta con foto de la vida real o dejar en blanco
function displayInfoModal(loc) {
  modalTitle.textContent = loc.name;

  if (loc.image) {
    // Codificar cada segmento para que caracteres como '#' y espacios no rompan la URL
    const encodedPath = loc.image
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    modalPhoto.src = `/${encodedPath}`;
    modalPhoto.classList.remove('hidden');
    modalNoPhoto.classList.add('hidden');
  } else {
    // Si no tiene foto, dejamos el contenedor limpio sin imagen
    modalPhoto.src = '';
    modalPhoto.classList.add('hidden');
    modalNoPhoto.classList.remove('hidden');
  }

  infoModal.classList.remove('hidden');
}

// Cerrar tarjeta
function closeModal() {
  infoModal.classList.add('hidden');
  highlightMarker.visible = false;
  currentLocation = null;
  locationSelect.value = '';
}

// Restablecer vista inicial
function resetToOverview() {
  closeModal();
  startCamPos.copy(camera.position);
  targetCamPos.copy(initialView.position);
  startControlsTarget.copy(controls.target);
  endControlsTarget.copy(initialView.target);
  transitionStartTime = performance.now();
  isTransitioning = true;
}

// 9. Event Listeners
function initEventListeners() {
  window.addEventListener('resize', onWindowResize);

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
          alert(`✅ ¡Guardado en disco! La posición y vista del aula "${loc.name}" ya quedaron registradas.`);
        } else {
          alert(`✅ ¡Vista asignada en memoria para "${loc.name}"! Usa "Descargar JSON" para respaldar.`);
        }
      } catch (e) {
        alert(`✅ ¡Vista asignada en memoria para "${loc.name}"!`);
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
        highlightMarker.visible = true;
      }
    }
  });

  // Atajo de teclado: Tecla 'E' para calibrador, 'Escape' para cerrar tarjeta
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
    } else if (e.key === 'e' || e.key === 'E') {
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

    // Easing cuadrático suave
    const ease = progress < 0.5 ? 2 * progress * progress : -1 + (4 - 2 * progress) * progress;

    camera.position.lerpVectors(startCamPos, targetCamPos, ease);
    controls.target.lerpVectors(startControlsTarget, endControlsTarget, ease);

    if (progress >= 1) {
      isTransitioning = false;
    }
  }

  // Animación de pulso del marcador de resaltado
  if (highlightMarker && highlightMarker.visible) {
    const pulse = Math.sin(time * 0.005) * 0.15 + 1;
    highlightMarker.scale.set(pulse, 1, pulse);
  }

  // Actualizar coordenadas en el panel de calibración si está abierto
  if (isEditorOpen) {
    camCoordsInfo.textContent = `X: ${camera.position.x.toFixed(1)}, Y: ${camera.position.y.toFixed(1)}, Z: ${camera.position.z.toFixed(1)}`;
    targetCoordsInfo.textContent = `X: ${controls.target.x.toFixed(1)}, Y: ${controls.target.y.toFixed(1)}, Z: ${controls.target.z.toFixed(1)}`;
  }

  controls.update();
  renderer.render(scene, camera);
}

// Iniciar aplicación
init();
