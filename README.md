# UNIVO Campus 3D

Plataforma web interactiva de localización de espacios dentro de la sede **Ciudad Universitaria** de la **Universidad de Oriente (UNIVO)**, San Miguel, El Salvador.

Permite recorrer un modelo tridimensional del campus directamente en el navegador, filtrar aulas, laboratorios o dependencias por nombre o número, y visualizar su ubicación mediante transiciones animadas de cámara, marcadores 3D y fotografías reales.

- **Demo en producción:** https://univocampus.vercel.app/
- **Repositorio:** https://github.com/AlvinRHD/univo-campus-3d
- **Cátedra:** Programación Orientada a Eventos -Ingeniería en Desarrollo de Software (UNIVO)

---

## 📌 Características principales

- **Exploración 3D interactiva:** Controles orbitales (`OrbitControls`) para rotar, acercar, alejar y desplazarse libremente por todo el campus.
- **Búsqueda y selección dual:** Filtrado en tiempo real por nombre o número de espacio y selección mediante menú desplegable o teclado (`Enter`).
- **Transiciones suaves de cámara:** Interpolación cuadrática cuya duración se calcula dinámicamente según la distancia (`1.25 s` a `2.4 s`), desactivando temporalmente los controles manuales durante el desplazamiento para evitar interferencias.
- **Catálogo de 84 ubicaciones:** Aulas, laboratorios, clínicas, áreas deportivas, oficinas administrativas y puntos de interés almacenados en `public/data/ubicaciones.json` (59 con fotografía asociada y manejo controlado sin imagen para las 25 restantes).
- **Guía interactiva integrada (`src/guia.js`):** Recorrido paso a paso dentro de la interfaz para orientar a usuarios nuevos.
- **Calibrador 3D en desarrollo local:** Herramienta habilitada únicamente en modo desarrollo (`import.meta.env.DEV`) para capturar coordenadas 3D mediante _raycasting_ y guardarlas directamente en `ubicaciones.json`.

---

## ⚙️ Arquitectura y Programación Orientada a Eventos (POE)

La aplicación sigue el paradigma de **Programación Orientada a Eventos (POE)** utilizando los mecanismos nativos de JavaScript y del DOM (`addEventListener`), sin un bus de eventos externo.

- **Ciclo de renderizado vs. lógica de interacción:** El motor gráfico ejecuta el bucle de dibujo mediante `requestAnimationFrame(animate)`, mientras que toda la lógica funcional (búsqueda, selección, cálculo de cámara, apertura o cierre de fichas y calibración) permanece inactiva hasta que el navegador emite un evento.
- **Múltiples emisores hacia un mismo oyente:** Al presionar `Enter` en el buscador, el sistema toma el primer resultado filtrado y dispara programáticamente `dispatchEvent(new Event('change'))` sobre el selector `<select>`, reutilizando exactamente el mismo oyente que la selección manual con ratón.

### Tabla de eventos implementados

| Evento               | Emisor                                         | Oyente / Manejador                             | Respuesta del sistema                                                                                                |
| :------------------- | :--------------------------------------------- | :--------------------------------------------- | :------------------------------------------------------------------------------------------------------------------- |
| `input`              | Campo de búsqueda (`#location-search`)         | `filterLocations()` (`main.js`)                | Filtra dinámicamente las opciones del menú por nombre o número.                                                      |
| `keydown` (`Enter`)  | Campo de búsqueda (`#location-search`)         | Listener en `initEventListeners()` (`main.js`) | Selecciona el primer resultado coincidente y emite `change` mediante `dispatchEvent`.                                |
| `change`             | Menú de ubicaciones (`#location-select`)       | `flyToLocation(loc)` / `resetToOverview()`     | Localiza el registro en `locationsData`, inicia el vuelo de cámara, posiciona el marcador 3D y despliega la tarjeta. |
| `click`              | Botón Vista General (`#btn-reset-view`)        | `resetToOverview()` (`main.js`)                | Oculta el marcador y devuelve la cámara a la vista panorámica inicial.                                               |
| `click`              | Botón cerrar (`#btn-close-modal`) y fotografía | `closeModal()` / visor ampliado (`main.js`)    | Cierra la tarjeta informativa o amplía la fotografía del espacio.                                                    |
| `keydown` (`Escape`) | `window`                                       | Listener global de teclado (`main.js`)         | Cierra la tarjeta informativa activa o el panel del calibrador.                                                      |
| `click` / `change`   | Controles de la guía (`src/guia.js`)           | Manejadores del tutorial interactivo           | Avanza, retrocede o finaliza el recorrido guiado de la interfaz.                                                     |
| `resize`             | `window`                                       | `onWindowResize()` (`main.js`)                 | Recalcula la relación de aspecto de la cámara y ajusta el tamaño del canvas WebGL.                                   |
| `keydown` (`E`)      | `window`                                       | Toggle del calibrador _(solo en `DEV`)_        | Muestra u oculta el panel de calibración de coordenadas.                                                             |
| `pointerdown`        | Canvas de renderizado 3D                       | `Raycaster` en calibrador _(solo en `DEV`)_    | Proyecta un rayo 3D sobre la geometría del campus para fijar la coordenada del marcador.                             |
| `click`              | Botones Guardar / Descargar JSON               | `POST /api/save-locations` _(solo en `DEV`)_   | Persiste los cambios en `ubicaciones.json` vía middleware de Vite o descarga un respaldo local.                      |

---

## 🛠️ Stack tecnológico y decisiones técnicas

- **Renderizado 3D:** Three.js (`GLTFLoader`, `OrbitControls`, `Raycaster`, `ACESFilmicToneMapping`).
- **Modelado 3D:** Blender (exportado en formato binario `.glb`).
- **Frontend:** JavaScript (ES6+ Modules), HTML5 y CSS3 responsivo.
- **Servidor de desarrollo y empaquetado:** Vite con middleware personalizado en `vite.config.js` para escritura local en JSON.
- **Despliegue:** Vercel (`vercel.json`).

### Optimizaciones aplicadas

- **Configuración gráfica:** Sombras dinámicas desactivadas (`ENABLE_SHADOWS = false`) y relación máxima de píxeles limitada (`MAX_PIXEL_RATIO = 1.5`) para asegurar estabilidad en equipos con gráficos integrados.
- **Codificación segura de rutas:** Uso de `encodeURIComponent` al resolver rutas en `public/images/aulas/` para compatibilidad con nombres que contienen espacios, tildes o el carácter `#` en servidores Linux/Vercel.
- **Almacenamiento ligero:** Uso de JSON estático (`41 KB`) en lugar de un motor de base de datos externo para gestionar las 84 ubicaciones.

---

## 📁 Estructura del proyecto

```text
univo-campus-3d/
├── index.html                  # Estructura HTML principal, barra de búsqueda y contenedores de interfaz
├── package.json                # Dependencias (Three.js, Vite) y scripts de ejecución
├── vite.config.js              # Configuración de Vite y middleware local /api/save-locations
├── vercel.json                 # Configuración de despliegue en Vercel
├── public/
│   ├── data/
│   │   └── ubicaciones.json    # Catálogo JSON con 84 ubicaciones (cámara, target, marcador y foto)
│   ├── images/
│   │   └── aulas/              # Fotografías reales de aulas, laboratorios y edificios
│   └── models/
│       └── campus.glb          # Modelo 3D del campus utilizado en producción (~23.1 MB)
├── src/
│   ├── main.js                 # Inicialización 3D, carga GLB, transiciones, calibrador y oyentes POE
│   ├── guia.js                 # Módulo de guía interactiva paso a paso
│   └── style.css               # Estilos de la interfaz, tarjetas, modal y diseño responsivo
└── Intentos/                   # Historial técnico de prototipos y pruebas de rendimiento
    ├── old0.1/                 # Primer prototipo exploratorio en Godot Engine (.godot, .gd, .tscn)
    ├── old0.2/                 # Iteraciones iniciales web, planos DXF/KMZ y modelos base
    └── blender/                # Archivos editables (.blend), capturas y benchmarks de instancing
```

---

## 🚀 Instalación y ejecución local

### Requisitos previos

- Node.js (versión 18 o superior recomendada)
- npm (incluido con Node.js)

### Pasos de ejecución en desarrollo

1. **Clonar el repositorio:**

   ```bash
   git clone [https://github.com/AlvinRHD/univo-campus-3d.git](https://github.com/AlvinRHD/univo-campus-3d.git)
   cd univo-campus-3d
   ```

2. **Instalar dependencias:**

   ```bash
   npm install
   ```

3. **Iniciar el servidor de desarrollo:**

   ```bash
   npm run dev
   ```

4. **Abrir en el navegador:**
   Ingresar a la dirección local indicada por Vite (por defecto `http://localhost:5173`).

### Compilación para producción

```bash
npm run build
npm run preview
```

> **Nota sobre el modo calibrador:** Al ejecutar `npm run dev`, la tecla `E` activa el panel de calibración para ajustar cámaras y marcadores con clic sobre el modelo y guardar los datos en `public/data/ubicaciones.json`. Esta herramienta queda desactivada automáticamente en compilaciones de producción.

---

## 👥 Equipo de desarrollo

- **Alvin Ezequiel Rosales Hernández** -[@AlvinRHD](https://github.com/AlvinRHD)
- **Alex Gabriel Rivera Trujillo** -[@Gabo10124](https://github.com/Gabo10124)
- **Henry Aldair Zelaya Cortez** -[@HenryZc06](https://github.com/HenryZc06)
- **Isvi José Castillo Cruz** -[@IsviCastillo](https://github.com/IsviCastillo)
- **Oscar Fabricio Guevara Aguilar** -[@Oscxr29](https://github.com/Oscxr29)

---

## Licencia

Este proyecto se distribuye bajo los términos establecidos en el archivo [LICENSE](./LICENSE).
