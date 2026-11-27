# UNIVO Campus 3D

Recorrido interactivo del campus Ciudad Universitaria Jaguar de Piedra de la Universidad de Oriente, San Miguel.

## Tecnologías

- Blender 5.2.3 LTS para el modelo editable y la exportación GLB.
- Three.js 0.187 para visualización y navegación 3D.
- JavaScript, HTML, CSS y Vite 8.3.8 para la aplicación web.

## Modelo y optimización

- `public/models/campus.glb` es el modelo publicado y permanece sin cambios.
- `blender/UNIVO_CAMPUS_RENDIMIENTO_EDITABLE.blend` es la fuente editable; cada pieza original conserva su nombre, geometría y material.
- `blender/UNIVO_CAMPUS_RENDIMIENTO_CANDIDATO.glb` es el candidato de prueba. Agrupa 1.336 piezas de vegetación en 83 lotes mediante `EXT_mesh_gpu_instancing`, sin reducir polígonos ni unir edificios.
- Los nombres originales de la vegetación se conservan en el GLB como nodos de referencia. Las instancias visibles se identifican por lote; si se requiere seleccionar un árbol individual con raycasting, se debe usar `instanceId`.
- `src/main.js` limita la proyección de sombras en detalles planos y suelo; edificios, vegetación y monumento conservan sombras. Las 84 ubicaciones y los controles siguen funcionando.

En Chrome con GPU AMD y Direct3D 11, cuatro vistas idénticas mostraron menos llamadas por cuadro y más FPS. En la vista general: 11.963 → 8.307 llamadas y 10,5 → 15,0 FPS. Junto a la piscina: 3.142 → 1.966 llamadas y 39,6 → 57,7 FPS. Son mediciones locales de tres segundos por vista; el candidato aún no sustituye al GLB publicado.

## Desarrollo

`npm run dev` inicia Vite y `npm run build` compila la aplicación.
