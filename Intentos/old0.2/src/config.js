// FASE 1: maqueta ficticia de demostración (NO corresponde al plano de UNIVO).
// FASE POSTERIOR: cambia a true cuando exista un GLB real exportado de Blender.
export const USE_REAL_MODEL = false;
export const REAL_MODEL_URL = '/models/campus_univo.glb';

// Los nombres 'objectName' deben coincidir con los nombres de los objetos en Blender.
// Esta lista es para probar navegación, selección, búsqueda y cámara.
export const demoBuildings = [
  { id: 'demo-a', objectName: 'DEMO_EDIFICIO_A', name: 'Edificio A (demo)', type: 'Edificio', description: 'Volumen de ejemplo para probar el acercamiento de la cámara.', color: '#e6b98c', x: -32, z: -20, w: 21, d: 15, h: 14 },
  { id: 'demo-b', objectName: 'DEMO_EDIFICIO_B', name: 'Edificio B (demo)', type: 'Edificio', description: 'Modelo ficticio para verificar la selección y las etiquetas.', color: '#c49d93', x: -2, z: -21, w: 20, d: 14, h: 19 },
  { id: 'demo-c', objectName: 'DEMO_EDIFICIO_C', name: 'Edificio C (demo)', type: 'Edificio', description: 'Este edificio no representa instalaciones reales de la UNIVO.', color: '#c8c6a4', x: 30, z: -23, w: 22, d: 14, h: 12 },
  { id: 'demo-d', objectName: 'DEMO_EDIFICIO_D', name: 'Edificio D (demo)', type: 'Edificio', description: 'Espacio demostrativo con entrada, ventanas y azotea.', color: '#a7c7b8', x: -30, z: 24, w: 20, d: 15, h: 16 },
  { id: 'demo-e', objectName: 'DEMO_EDIFICIO_E', name: 'Edificio E (demo)', type: 'Edificio', description: 'Prueba de identificación visual de zonas en el mapa.', color: '#c2b3d4', x: 0, z: 26, w: 22, d: 16, h: 11 },
  { id: 'demo-f', objectName: 'DEMO_EDIFICIO_F', name: 'Edificio F (demo)', type: 'Edificio', description: 'Volumen de muestra, pendiente de reemplazar por Blender.', color: '#dfaa8d', x: 32, z: 25, w: 19, d: 15, h: 18 }
];

// Reemplazar con información VERIFICADA al trabajar con el DWG y Blender.
// Ejemplo: {id:'edificio-1', objectName:'EDIFICIO_1', name:'Edificio 1', type:'Aulas', description:'...'}
export const realBuildings = [];
