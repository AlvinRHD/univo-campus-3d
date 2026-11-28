// Guía breve para visitantes. Reutiliza los controles del campus.
const btnGuia = document.getElementById('btn-guia');
const buscador = document.getElementById('location-search');
const selector = document.getElementById('location-select');
const btnGeneral = document.getElementById('btn-reset-view');

const panelGuia = document.createElement('aside');
panelGuia.id = 'guia-panel';
panelGuia.className = 'guia-panel hidden';
panelGuia.setAttribute('aria-live', 'polite');
panelGuia.innerHTML = `
  <div class="guia-top">
    <span id="guia-step" class="guia-step"></span>
    <button id="guia-close" class="guia-close" type="button" aria-label="Cerrar guía">×</button>
  </div>
  <h2 id="guia-title" class="guia-title"></h2>
  <p id="guia-description" class="guia-description"></p>
  <button id="guia-next" class="action-btn guia-next" type="button"></button>
`;
document.body.appendChild(panelGuia);

const pasoTexto = document.getElementById('guia-step');
const titulo = document.getElementById('guia-title');
const descripcion = document.getElementById('guia-description');
const btnSiguiente = document.getElementById('guia-next');
const idEntrada = 'entrada-principal-univo';

const pasos = [
  ['Bienvenido al campus', 'Aprenderás a buscar la entrada, observar el modelo y regresar al mapa general.', 'Comenzar', null],
  ['Busca el portón principal', 'Mira el buscador de arriba. Puedes escribir “Entrada Principal UNIVO” o pulsar el botón de abajo.', 'Mostrar entrada', buscador],
  ['Explora el campus en 3D', 'Arrastra el mouse para girar, usa la rueda para acercarte. En celular, desliza con un dedo y acerca con dos.', 'Continuar', null],
  ['Vuelve a la vista general', 'Usa el botón “Vista General” en la barra superior para ver nuevamente todo el campus.', 'Vista general', btnGeneral],
  ['¡Listo para explorar!', 'Ahora puedes buscar cualquier aula o instalación y verla en el campus.', 'Terminar', selector]
];
let paso = 0;

function mostrarPaso() {
  document.querySelectorAll('.guia-highlight').forEach(el => el.classList.remove('guia-highlight'));
  const [nombre, mensaje, boton, destacado] = pasos[paso];
  pasoTexto.textContent = `PASO ${paso + 1} DE ${pasos.length}`;
  titulo.textContent = nombre;
  descripcion.textContent = mensaje;
  btnSiguiente.textContent = boton;
  destacado?.classList.add('guia-highlight');
}

function cerrarGuia() {
  panelGuia.classList.add('hidden');
  document.body.classList.remove('guia-open');
  btnGuia.setAttribute('aria-expanded', 'false');
  document.querySelectorAll('.guia-highlight').forEach(el => el.classList.remove('guia-highlight'));
  btnGuia.focus();
}

function abrirGuia() {
  paso = 0;
  panelGuia.classList.remove('hidden');
  document.body.classList.add('guia-open');
  btnGuia.setAttribute('aria-expanded', 'true');
  mostrarPaso();
}

function irALaEntrada() {
  if (selector.disabled) {
    descripcion.textContent = 'El campus sigue cargando. Prueba nuevamente cuando termine.';
    return false;
  }
  buscador.value = '';
  buscador.dispatchEvent(new Event('input'));
  if (![...selector.options].some(op => op.value === idEntrada)) {
    descripcion.textContent = 'No se encontró “Entrada Principal UNIVO” en ubicaciones.json.';
    return false;
  }
  selector.value = idEntrada;
  selector.dispatchEvent(new Event('change'));
  return true;
}

btnGuia.addEventListener('click', () => {
  if (panelGuia.classList.contains('hidden')) abrirGuia();
  else cerrarGuia();
});

document.getElementById('guia-close').addEventListener('click', cerrarGuia);
btnSiguiente.addEventListener('click', () => {
  if (paso === 1) {
    if (!irALaEntrada()) return;
    if (paso === 1) paso++; // Si el evento change no lo adelantó.
    mostrarPaso();
    return;
  }
  if (paso === 3) btnGeneral.click();
  if (paso === pasos.length - 1) return cerrarGuia();
  paso++;
  mostrarPaso();
});

// Si el visitante elige la entrada manualmente, avanzamos igual.
selector.addEventListener('change', () => {
  if (paso === 1 && !panelGuia.classList.contains('hidden') && selector.value === idEntrada) {
    paso++;
    mostrarPaso();
  }
});
