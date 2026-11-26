import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Zona A v0.6: modelo estilizado a partir de la edición del usuario en Blender.
 * Los nombres y alturas son aproximados. Este modelo todavía NO está
 * georreferenciado ni es una señalización oficial de los edificios.
 */
export async function createPhotoPrototype() {
  const gltf = await new GLTFLoader().loadAsync('/models/fachada_prototipo.glb');
  const campus = gltf.scene;
  campus.name = 'UNIVO_ZONA_A_V06';
  campus.traverse((node) => {
    if (!node.isMesh) return;
    const lowerName = node.name.toLowerCase();
    node.castShadow = !lowerName.includes('terreno') && !lowerName.includes('cesped');
    node.receiveShadow = true;
  });
  const places = [
    ['edificio', '01_EDIFICIO_BIBLIOTECA', 'Edificio y biblioteca', 'Edificio académico', 'Tres niveles con biblioteca en planta baja, aulas provisionales, gradas interiores al extremo derecho y baños en el tercer nivel.', true],
    ['piscina', '02_PISCINA_REUBICADA', 'Piscina', 'Zona recreativa', 'Piscina a un nivel ligeramente inferior, con acceso por gradas. Altura pendiente de confirmar.', true],
    ['cafetin', '03_CAFETIN_CHALETS_Y_MESAS', 'Cafetín', 'Zona de alimentación', 'Área con tres chalets y mesas bajo techo, posición basada en la edición de Blender y fotografías.', true],
    ['fuente', '04_JARDIN_FUENTE_SUPERIOR', 'Jardín y fuente', 'Jardines', 'Fuente circular con barandales de hierro simplificados.', false],
    ['banos', '07_BANOS_CERCA_CAFETIN', 'Baños del cafetín', 'Servicios', 'Bloque de sanitarios ubicado provisionalmente donde fue movido en Blender.', false],
    ['calle', 'V06_CALLE_FRENTE_BIBLIOTECA', 'Calle frente a biblioteca', 'Circulación', 'Carretera de acceso frente al edificio, con una franja de césped después de cruzarla.', false],
    ['cesped', 'V06_MONTE_SOLO_CESPED', 'Área verde', 'Zona verde', 'Pastizal sin bancas, después de la carretera.', false],
  ];
  const buildings = new Map();
  const records = [];
  for (const [id, objectName, name, type, description, featured] of places) {
    const object = campus.getObjectByName(objectName);
    if (!object) continue;
    buildings.set(id, object);
    records.push({ id, name, type, description, featured });
  }
  return { campus, buildings, records };
}
