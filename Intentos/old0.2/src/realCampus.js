import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { realPlaces, cadLayers } from './planData.js';

export async function createRealCampus() {
  const campus = new THREE.Group();
  campus.name = 'PLANO_REAL_DXF';

  // Un soporte visual neutro; este rectangulo NO representa el lindero real.
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(475, 2.7, 385),
    new THREE.MeshStandardMaterial({ color: '#f5f4e9', roughness: 0.94 }),
  );
  base.name = 'BASE_VISUAL_NO_ES_TERRENO_REAL';
  base.position.set(56.5, -1.5, -78.5);
  base.receiveShadow = true;
  campus.add(base);

  const grid = new THREE.GridHelper(470, 47, '#d9ded2', '#e6e9de');
  grid.position.set(56, -0.095, -78);
  grid.name = 'CUADRICULA_REFERENCIA';
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  campus.add(grid);

  const gltf = await new GLTFLoader().loadAsync('/models/campus_referencia.glb');
  const drawing = gltf.scene;
  drawing.name = 'LINEAS_PROCEDENTES_DEL_DXF';
  drawing.traverse((obj) => {
    if (!obj.isMesh) return;
    const layer = cadLayers.find((item) => obj.name === item.id);
    // Colores nítidos sin iluminación para que no se pierdan sobre el fondo claro.
    obj.material = new THREE.MeshBasicMaterial({
      color: layer?.color ?? '#58796f', side: THREE.DoubleSide,
      depthWrite: true, transparent: false, fog: false,
    });
    obj.frustumCulled = false;
  });
  campus.add(drawing);

  const layerObjects = new Map();
  for (const layer of cadLayers) {
    const object = drawing.getObjectByName(layer.id);
    if (object) layerObjects.set(layer.id, object);
    else console.warn('No está disponible la capa DXF:', layer.id);
  }

  const buildings = new Map(); // El mismo contrato que usa el modo demo.
  for (const site of realPlaces) {
    const marker = new THREE.Group();
    marker.name = `SITIO_${site.id}`;
    marker.position.set(site.x, 0, -site.y);

    const pin = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 14, 10),
      new THREE.MeshStandardMaterial({ color: '#276e5c', roughness: 0.5 }),
    );
    pin.position.y = 2.8;
    pin.castShadow = true;
    marker.add(pin);

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.30, 0.6, 2.0, 8),
      new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }),
    );
    stem.position.y = 1.1;
    marker.add(stem);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.7, 3.8, 24),
      new THREE.MeshBasicMaterial({ color: '#5f9d83', transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.34;
    marker.add(ring);

    campus.add(marker);
    buildings.set(site.id, marker);
  }

  return { campus, buildings, records: realPlaces, layerObjects };
}
