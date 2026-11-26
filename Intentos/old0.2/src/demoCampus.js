import * as THREE from 'three';
import { demoBuildings } from './config.js';

function material(color, roughness = 0.88) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}
const pavementMaterial = material('#d9dccf');
const windowMaterial = material('#4f7d8c', 0.28);
const trimMaterial = material('#eee6d3');
const roofMaterial = material('#64766e');

function block(parent, size, pos, mat, name = '') {
  const object = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  object.position.set(...pos);
  object.receiveShadow = true;
  object.castShadow = true;
  if (name) object.name = name;
  parent.add(object);
  return object;
}

function tree(parent, x, z, scale = 1) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * scale, 0.48 * scale, 3.5 * scale, 6), material('#876247'));
  trunk.position.set(x, 1.75 * scale, z);
  trunk.castShadow = true;
  parent.add(trunk);
  const shades = ['#527f51', '#619d64', '#739c65'];
  for (let layer = 0; layer < 2; layer++) {
    const crown = new THREE.Mesh(
      new THREE.IcosahedronGeometry((2.65 - layer * 0.35) * scale, 0),
      material(shades[(Math.abs(Math.floor(x + z)) + layer) % shades.length])
    );
    crown.position.set(x + (layer ? 0.35 : -0.25) * scale, (4.4 + layer * 1.55) * scale, z);
    crown.castShadow = true;
    parent.add(crown);
  }
}

function building(parent, data) {
  const { x, z, w, d, h, objectName, color } = data;
  const group = new THREE.Group();
  group.name = objectName;
  group.position.set(x, 0, z);
  group.userData.buildingId = data.id;
  parent.add(group);

  block(group, [w + 1, 0.5, d + 1], [0, 0.28, 0], material('#f1e6d0'));
  block(group, [w, h, d], [0, h / 2 + 0.55, 0], material(color));
  block(group, [w + 1.1, 0.85, d + 1.1], [0, h + 1.1, 0], roofMaterial);
  block(group, [w + 1.4, 0.2, d + 1.4], [0, h + 1.65, 0], trimMaterial);
  // Huecos de ventanas ilustrativos: en fase real corresponderán a fachadas modeladas.
  const floors = Math.max(1, Math.floor(h / 6));
  for (let floor = 0; floor < floors; floor++) {
    const y = 4.2 + floor * 5.7;
    for (let i = -1; i <= 1; i++) {
      const offset = i * w * 0.24;
      if (!(floor === 0 && i === 0)) block(group, [w * 0.15, 2.3, 0.15], [offset, y, d / 2 + 0.11], windowMaterial);
      block(group, [w * 0.15, 2.3, 0.15], [offset, y, -d / 2 - 0.11], windowMaterial);
    }
  }
  block(group, [3.5, 4.3, 0.2], [0, 2.72, d / 2 + 0.18], material('#355a5d'));
  block(group, [5.5, 0.35, 2.2], [0, 4.85, d / 2 + 0.9], roofMaterial);
  return group;
}

export function createDemoCampus() {
  const campus = new THREE.Group();
  campus.name = 'CAMPUS_FICTICIO_PARA_PRUEBAS';
  // Suelo, senderos y árboles puramente ilustrativos.
  block(campus, [138, 1.3, 106], [0, -0.78, 0], material('#9ac68c'));
  block(campus, [131, 0.22, 12], [0, 0.05, 0], pavementMaterial);
  block(campus, [10, 0.23, 95], [0, 0.08, 0], pavementMaterial);
  block(campus, [11, 0.23, 95], [-50, 0.07, 0], pavementMaterial);
  block(campus, [11, 0.23, 95], [50, 0.07, 0], pavementMaterial);

  // Plaza central.
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 0.18, 40), pavementMaterial);
  plaza.position.set(0, 0.25, 0);
  plaza.receiveShadow = true;
  campus.add(plaza);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.4, 32), material('#7db8bd', 0.15));
  water.position.set(0, 0.51, 0);
  campus.add(water);
  const landmark = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, 5, 7), material('#eee6d3'));
  landmark.position.set(0, 3, 0);
  landmark.castShadow = true;
  campus.add(landmark);

  const buildings = new Map();
  for (const data of demoBuildings) buildings.set(data.id, building(campus, data));
  const treeLocations = [
    [-61, -36], [-61, -20], [-61, 12], [-61, 32], [-61, 44],
    [60, -37], [61, -19], [61, 10], [61, 30], [61, 44],
    [-43, -43], [-25, -43], [0, -43], [25, -43], [44, -43],
    [-42, 45], [-22, 44], [0, 44], [24, 44], [44, 43],
    [-17, -4], [-23, 8], [18, -6], [22, 8], [-14, 10]
  ];
  treeLocations.forEach(([x, z], index) => tree(campus, x, z, 0.75 + (index % 3) * 0.09));
  return { campus, buildings };
}
