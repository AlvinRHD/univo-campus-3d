// Sitios con texto comprobado dentro del DXF limpio.
// Las posiciones son del punto de insercion del TEXTO, no el centro del edificio.
// Coordenadas DXF ya recentradas: XY -> Three.js (X, altura, -Y).
export const realPlaces = [
  { id: 'piscina', name: 'Piscina', type: 'Instalación', x: 105.6, y: -7.5, featured: true },
  { id: 'rampa', name: 'Rampa de acceso', type: 'Acceso', x: 101.7, y: 54.7, featured: true },
  { id: 'parqueos', name: 'Zona de parqueos', type: 'Parqueos', x: -21.0, y: -66.0, featured: true },
  { id: 'obelisco', name: 'Obelisco', type: 'Punto de referencia', x: -20.4, y: -46.9, featured: true },
  { id: 'colecturia', name: 'Colecturía', type: 'Servicio', x: -52.4, y: -58.0, featured: true },
  { id: 'bodega', name: 'Bodega', type: 'Servicio', x: -154.3, y: -21.0, featured: false },
  { id: 'cisterna', name: 'Cisterna', type: 'Infraestructura', x: -134.4, y: -25.1, featured: false },
  { id: 'caseta', name: 'Caseta', type: 'Servicio', x: 118.7, y: -14.1, featured: true },
  { id: 'escaleras', name: 'Escaleras', type: 'Circulación', x: 101.0, y: 22.1, featured: true },
  { id: 'tanque', name: 'Tanque', type: 'Infraestructura', x: -156.4, y: -30.3, featured: false },
].map((site) => ({
  ...site,
  description: `«${site.name}» es una etiqueta presente en el levantamiento topográfico proporcionado. La marca se ubica cerca del punto de inserción del texto del DXF; todavía debe contrastarse con fotos o visitas antes de utilizarla como guía oficial.`,
}));

export const cadLayers = [
  { id: 'CAPA_LINDEROS', name: 'Linderos y mojones', color: '#d45b54' },
  { id: 'CAPA_ESTRUCTURAS', name: 'Estructuras', color: '#3276a8' },
  { id: 'CAPA_MUROS', name: 'Muros y cercos', color: '#59666e' },
  { id: 'CAPA_CAMINOS', name: 'Aceras y caminos', color: '#ac816a' },
  { id: 'CAPA_PARQUEOS', name: 'Parqueos', color: '#e7a14d' },
  { id: 'CAPA_JARDINERAS', name: 'Jardineras', color: '#489c67' },
  { id: 'CAPA_CANALETAS', name: 'Canaletas', color: '#59aeb7' },
];
