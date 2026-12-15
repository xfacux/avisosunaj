/* ============================================================
   Acceso privado - interacción del lado del cliente
   La contraseña nunca viaja en estos archivos: se envía por
   POST a /api/login y solo el servidor la verifica.
   ============================================================ */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

/* ============================================================
   Tema (claro / oscuro)
   ============================================================ */
const botonTema = $('#cambiar-tema');
const CLAVE_TEMA = 'tema';

function temaDelSistema() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function temaGuardado() {
  try {
    const t = localStorage.getItem(CLAVE_TEMA);
    return t === 'light' || t === 'dark' ? t : null;
  } catch (e) {
    return null;
  }
}

function aplicarTema(tema) {
  document.documentElement.setAttribute('data-theme', tema);
}

aplicarTema(temaGuardado() || temaDelSistema());

botonTema.addEventListener('click', () => {
  const actual = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  const nuevo = actual === 'dark' ? 'light' : 'dark';
  aplicarTema(nuevo);
  try {
    localStorage.setItem(CLAVE_TEMA, nuevo);
  } catch (e) {}
});

/* ============================================================
   Modal de acceso
   ============================================================ */
const botonAcceso = $('#acceso-privado');
const modal = $('#modal-acceso');
const formAcceso = $('#form-acceso');
const inputClave = $('#modal-clave');
const errorEl = $('#modal-error');
const botonEnviar = $('#modal-enviar');
const areaPrivada = $('#area-privada');

function abrirModal() {
  modal.classList.add('abierto');
  document.body.classList.add('modal-visual');
  inputClave.value = '';
  errorEl.hidden = true;
  setTimeout(() => inputClave.focus(), 50);
}

function cerrarModal() {
  modal.classList.remove('abierto');
  document.body.classList.remove('modal-visual');
}

function mostrarError(texto) {
  errorEl.textContent = texto;
  errorEl.hidden = false;
}

botonAcceso.addEventListener('click', abrirModal);
$('#modal-cerrar').addEventListener('click', cerrarModal);
$('#modal-fondo').addEventListener('click', cerrarModal);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') cerrarModal();
});

formAcceso.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.hidden = true;
  botonEnviar.disabled = true;
  botonEnviar.textContent = 'Verificando…';

  try {
    const res = await fetch((window.API_BASE||'') + '/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clave: inputClave.value })
    });
    const datos = await res.json().catch(() => ({}));

    if (res.ok && datos.ok) {
      cerrarModal();
      await verificarSesion();
    } else {
      mostrarError(datos.error || 'No se pudo verificar la clave.');
      inputClave.value = '';
      inputClave.focus();
    }
  } catch (err) {
    mostrarError('Error de conexión. Intentá de nuevo.');
  } finally {
    botonEnviar.disabled = false;
    botonEnviar.textContent = 'Entrar';
  }
});

$('#btn-cerrar-sesion').addEventListener('click', async () => {
  try {
    await fetch((window.API_BASE||'') + '/api/logout', { method: 'POST' });
  } catch (e) {}
  areaPrivada.hidden = true;
  mostrarSeccionAdmin('contrasena');
});

/* ============================================================
   Navegación del panel
   ============================================================ */
const seccionContrasena = $('#admin-seccion-contrasena');
const seccionConfiguracion = $('#admin-seccion-configuracion');
const seccionRecomendaciones = $('#admin-seccion-recomendaciones');
const seccionFaqAdmin = $('#admin-seccion-faq');
const seccionGruposAdmin = $('#admin-seccion-grupos');

function mostrarSeccionAdmin(nombre) {
  seccionContrasena.hidden = nombre !== 'contrasena';
  seccionConfiguracion.hidden = nombre !== 'configuracion';
  seccionRecomendaciones.hidden = nombre !== 'recomendaciones';
  seccionFaqAdmin.hidden = nombre !== 'faq';
  seccionGruposAdmin.hidden = nombre !== 'grupos';
  const esConfig = nombre === 'configuracion';
  $$('.admin-nav-item').forEach((btn) => {
    btn.classList.toggle('activo', btn.dataset.adminSeccion === nombre);
  });
  if (esConfig) {
    cargarConfigAdmin();
    cargarEstructuraAdmin();
  }
  if (nombre === 'recomendaciones') {
    cargarAdminRecomendacionesCompleto();
  }
  if (nombre === 'faq') {
    cargarAdminFaq();
  }
  if (nombre === 'grupos') {
    cargarAdminGrupos();
  }
}

$$('.admin-nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    mostrarSeccionAdmin(btn.dataset.adminSeccion);
  });
});

async function verificarSesion() {
  try {
    const res = await fetch((window.API_BASE||'') + '/api/privado');
    if (res.ok) {
      areaPrivada.hidden = false;
      mostrarSeccionAdmin('contrasena');
    }
  } catch (e) {}
}

/* ============================================================
   Cambio de contraseña
   ============================================================ */
const formCambio = $('#form-cambiar-clave');
const inputClaveActual = $('#clave-actual');
const inputClaveNueva = $('#clave-nueva');
const inputClaveNuevaRep = $('#clave-nueva-rep');
const avisoCambio = $('#cambio-aviso');
const errorCambio = $('#cambio-error');
const okCambio = $('#cambio-ok');
const botonCambio = $('#btn-cambiar-clave');
const modalConfirmar = $('#modal-confirmar');

function ocultarMensajesCambio() {
  errorCambio.hidden = true;
  okCambio.hidden = true;
}

function mostrarErrorCambio(texto) {
  okCambio.hidden = true;
  errorCambio.textContent = texto;
  errorCambio.hidden = false;
}

function validarFortalezaClave(clave) {
  if (clave.length < 8) return 'La contraseña debe tener al menos 8 caracteres.';
  if (clave.length > 200) return 'La contraseña es demasiado larga.';
  if (!/[a-zA-Z]/.test(clave) || !/[0-9]/.test(clave)) {
    return 'La contraseña debe incluir letras y números.';
  }
  return null;
}

let datosCambioPendientes = null;

function abrirConfirmacionCambio() {
  modalConfirmar.classList.add('abierto');
}

function cerrarConfirmacionCambio() {
  modalConfirmar.classList.remove('abierto');
  datosCambioPendientes = null;
}

formCambio.addEventListener('submit', (e) => {
  e.preventDefault();
  ocultarMensajesCambio();

  const actual = inputClaveActual.value;
  const nueva = inputClaveNueva.value;
  const repetida = inputClaveNuevaRep.value;

  if (!actual) {
    mostrarErrorCambio('Ingresá tu contraseña actual.');
    return;
  }
  const problema = validarFortalezaClave(nueva);
  if (problema) {
    mostrarErrorCambio(problema);
    return;
  }
  if (nueva !== repetida) {
    mostrarErrorCambio('Las contraseñas nuevas no coinciden.');
    return;
  }

  datosCambioPendientes = { actual, nueva };
  abrirConfirmacionCambio();
});

$('#modal-confirmar-si').addEventListener('click', async () => {
  if (!datosCambioPendientes) return;
  const { actual, nueva } = datosCambioPendientes;
  cerrarConfirmacionCambio();

  botonCambio.disabled = true;
  botonCambio.textContent = 'Guardando…';
  try {
    const res = await fetch((window.API_BASE||'') + '/api/cambiar-clave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ claveActual: actual, claveNueva: nueva })
    });
    const datos = await res.json().catch(() => ({}));

    if (res.ok && datos.ok) {
      inputClaveActual.value = '';
      inputClaveNueva.value = '';
      inputClaveNuevaRep.value = '';
      avisoCambio.hidden = true;
      okCambio.textContent = 'Contraseña actualizada. Las demás sesiones quedaron cerradas.';
      okCambio.hidden = false;
    } else if (res.status === 401) {
      areaPrivada.hidden = true;
      mostrarError(datos.error || 'No autorizado.');
      abrirModal();
    } else {
      mostrarErrorCambio(datos.error || 'No se pudo cambiar la contraseña.');
    }
  } catch (err) {
    mostrarErrorCambio('Error de conexión. Intentá de nuevo.');
  } finally {
    botonCambio.disabled = false;
    botonCambio.textContent = 'Cambiar contraseña';
  }
});

$('#modal-confirmar-no').addEventListener('click', cerrarConfirmacionCambio);
$('#modal-confirmar-fondo').addEventListener('click', cerrarConfirmacionCambio);

/* ============================================================
   Configuración de la página
   ============================================================ */
const hojaTema = $('#tema-hoja');
const inputAcento = $('#cfg-acento');
const inputFondo = $('#cfg-fondo');
const inputFondoOscuro = $('#cfg-fondo-oscuro');
const textoAcento = $('#cfg-acento-texto');
const textoFondo = $('#cfg-fondo-texto');
const textoFondoOscuro = $('#cfg-fondo-oscuro-texto');
const errorConfig = $('#config-error');
const okConfig = $('#config-ok');
const botonGuardar = $('#btn-guardar-config');
const botonRestablecer = $('#btn-restablecer-config');

let vistaPreviaTimer = null;

function ocultarMensajesConfig() {
  errorConfig.hidden = true;
  okConfig.hidden = true;
}

function coloresActuales() {
  return {
    colorAcento: inputAcento.value,
    colorFondo: inputFondo.value,
    colorFondoOscuro: inputFondoOscuro.value
  };
}

function actualizarTextoColores() {
  const c = coloresActuales();
  textoAcento.textContent = c.colorAcento;
  textoFondo.textContent = c.colorFondo;
  textoFondoOscuro.textContent = c.colorFondoOscuro;
}

/* Vista previa en tiempo real: recarga el CSS del tema con los valores elegidos */
function aplicarVistaPrevia() {
  const c = coloresActuales();
  hojaTema.href = `/theme.css?acento=${encodeURIComponent(c.colorAcento)}` +
    `&fondo=${encodeURIComponent(c.colorFondo)}` +
    `&fondoOscuro=${encodeURIComponent(c.colorFondoOscuro)}`;
}

function configurarPrevia() {
  actualizarTextoColores();
  clearTimeout(vistaPreviaTimer);
  vistaPreviaTimer = setTimeout(aplicarVistaPrevia, 150);
}

[inputAcento, inputFondo, inputFondoOscuro].forEach((input) => {
  input.addEventListener('input', configurarPrevia);
});

async function cargarConfigAdmin() {
  try {
    const res = await fetch((window.API_BASE||'') + '/api/config');
    let cfg = null;
    if (res.ok) cfg = await res.json();
    else if (window.SITE_DATA && window.SITE_DATA.config) cfg = window.SITE_DATA.config;
    if (!cfg) return;
    inputAcento.value = cfg.colorAcento;
    inputFondo.value = cfg.colorFondo;
    inputFondoOscuro.value = cfg.colorFondoOscuro;
    actualizarTextoColores();
    hojaTema.href = 'theme.css';
  } catch (e) {
    const cfg = window.SITE_DATA && window.SITE_DATA.config;
    if (cfg) { inputAcento.value = cfg.colorAcento; inputFondo.value = cfg.colorFondo; inputFondoOscuro.value = cfg.colorFondoOscuro; actualizarTextoColores(); }
  }
}

botonGuardar.addEventListener('click', async () => {
  ocultarMensajesConfig();
  botonGuardar.disabled = true;
  botonGuardar.textContent = 'Guardando…';
  try {
    const res = await fetch((window.API_BASE||'') + '/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(coloresActuales())
    });
    const datos = await res.json().catch(() => ({}));
    if (res.ok && datos.ok) {
      hojaTema.href = 'theme.css';
      okConfig.textContent = 'Configuración guardada. Los visitantes verán los cambios.';
      okConfig.hidden = false;
    } else if (res.status === 401) {
      areaPrivada.hidden = true;
      mostrarError(datos.error || 'No autorizado.');
      abrirModal();
    } else {
      errorConfig.textContent = datos.error || 'No se pudieron guardar los cambios.';
      errorConfig.hidden = false;
    }
  } catch (err) {
    errorConfig.textContent = 'Error de conexión. Intentá de nuevo.';
    errorConfig.hidden = false;
  } finally {
    botonGuardar.disabled = false;
    botonGuardar.textContent = 'Guardar cambios';
  }
});

/* Descarta la vista previa y vuelve a la configuración guardada en el servidor */
botonRestablecer.addEventListener('click', () => {
  ocultarMensajesConfig();
  cargarConfigAdmin();
});

/* Si ya hay sesión activa, mostrar el panel al cargar */
verificarSesion();

/* ============================================================
   Recomendaciones de profes
   ============================================================ */
const zonaRecomendaciones = $('#zona-recomendaciones');
const cuadroCentral = $('.cuadro-central');
const botonRecomendaciones = $('#boton-recomendaciones');

botonRecomendaciones.addEventListener('click', (e) => {
  e.preventDefault();
  cuadroCentral.hidden = true;
  /* Mini transición de entrada: reinicia la animación cada vez que se entra. */
  zonaRecomendaciones.classList.remove('recom-anim-entrada');
  void zonaRecomendaciones.offsetWidth;
  zonaRecomendaciones.classList.add('recom-anim-entrada');
  zonaRecomendaciones.hidden = false;
  const buscador = $('#recom-buscador-cat');
  if (buscador) buscador.value = '';
  cargarPantallaSecciones();
});

(function () {
  const buscador = $('#recom-buscador-cat');
  if (buscador) {
    buscador.addEventListener('input', aplicarFiltroCategorias);
    buscador.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { buscador.value = ''; aplicarFiltroCategorias(); }
    });
  }
})();

$('#volver-recomendaciones').addEventListener('click', () => {
  zonaRecomendaciones.hidden = true;
  cuadroCentral.hidden = false;
});

/* ============================================================
   Preguntas frecuentes (público)
   ============================================================ */
const zonaFaq = $('#zona-faq');
let faqSecciones = [];
let faqSeccionActual = null;

function pintarFaqListado() {
  const cont = $('#faq-lista');
  const titulo = $('#faq-titulo');
  const volver = $('#volver-faq');
  if (!cont || !titulo || !volver) return;
  faqSeccionActual = null;
  titulo.textContent = 'PREGUNTAS FRECUENTES';
  volver.textContent = '← Volver';
  if (!faqSecciones.length) {
    cont.innerHTML = '<p class="recom-vacio">Todavía no hay preguntas frecuentes.</p>';
    return;
  }
  cont.innerHTML = faqSecciones.map((sec) => `
    <button type="button" class="faq-seccion" data-faq-seccion="${sec.id}">
      <span class="faq-seccion-datos">
        <span class="faq-seccion-titulo">${escaparHTML(sec.titulo)}</span>
        <span class="faq-seccion-cantidad">${(sec.preguntas || []).length} ${(sec.preguntas || []).length === 1 ? 'pregunta' : 'preguntas'}</span>
      </span>
      <span class="faq-seccion-flecha" aria-hidden="true">›</span>
    </button>`).join('');
}

function pintarFaqSeccion(id) {
  const sec = faqSecciones.find((s) => s.id === id);
  const cont = $('#faq-lista');
  const titulo = $('#faq-titulo');
  const volver = $('#volver-faq');
  if (!sec || !cont || !titulo || !volver) return;
  faqSeccionActual = sec.id;
  titulo.textContent = sec.titulo;
  volver.textContent = '← Volver a las secciones';
  const preguntas = sec.preguntas || [];
  if (!preguntas.length) {
    cont.innerHTML = '<p class="recom-vacio">Esta sección todavía no tiene preguntas.</p>';
    return;
  }
  cont.innerHTML = preguntas.map((p) => `
    <details class="faq-item">
      <summary>${escaparHTML(p.pregunta)}</summary>
      <p>${escaparHTML(p.respuesta)}</p>
    </details>`).join('');
}

async function cargarFaqPublica() {
  const cont = $('#faq-lista');
  if (!cont) return;
  cont.innerHTML = '<p class="recom-vacio">Cargando.</p>';
  try {
    const res = await fetch((window.API_BASE||'') + '/api/faq');
    faqSecciones = res.ok ? ((await res.json()).secciones || []) : [];
    if (!faqSecciones.length && window.SITE_DATA && window.SITE_DATA.faq) faqSecciones = Array.isArray(window.SITE_DATA.faq) ? window.SITE_DATA.faq : (window.SITE_DATA.faq.secciones || []);
  } catch (e) {
    const f = window.SITE_DATA && window.SITE_DATA.faq;
    faqSecciones = Array.isArray(f) ? f : ((f && f.secciones) || []);
  }
  pintarFaqListado();
}

$('#boton-faq').addEventListener('click', async (e) => {
  e.preventDefault();
  cuadroCentral.hidden = true;
  zonaFaq.hidden = false;
  window.scrollTo(0, 0);
  await cargarFaqPublica();
});

$('#faq-lista').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-faq-seccion]');
  if (!btn) return;
  pintarFaqSeccion(btn.dataset.faqSeccion);
});

$('#volver-faq').addEventListener('click', () => {
  if (faqSeccionActual) {
    pintarFaqListado();
    window.scrollTo(0, 0);
    return;
  }
  zonaFaq.hidden = true;
  cuadroCentral.hidden = false;
});

/* ============================================================
   Grupos de WhatsApp (público): secciones con grupos y links
   ============================================================ */
const zonaGrupos = $('#zona-grupos');
let gruposPublicos = [];
let seccionGruposActual = null;

function pintarGruposPublicos() {
  const cont = $('#grupos-lista');
  const titulo = $('#grupos-titulo');
  const sub = $('#grupos-sub');
  const volver = $('#volver-grupos');
  if (!cont || !titulo || !sub || !volver) return;

  if (seccionGruposActual) {
    const sec = gruposPublicos.find((s) => s.id === seccionGruposActual);
    if (!sec) {
      seccionGruposActual = null;
      pintarGruposPublicos();
      return;
    }
    titulo.textContent = sec.titulo;
    sub.textContent = 'Tocá el grupo para abrir el link.';
    volver.textContent = '← Volver';
    const items = sec.grupos || [];
    cont.innerHTML = items.length
      ? items.map((g) => `
        <a class="grupo-link" href="${escaparHTML(g.link)}" target="_blank" rel="noopener noreferrer">
          <span class="grupo-link-nombre">${escaparHTML(g.nombre)}</span>
          <span class="grupo-link-flecha">↗</span>
        </a>`).join('')
      : '<p class="recom-vacio">Todavía no hay grupos en esta sección.</p>';
    return;
  }

  titulo.textContent = 'GRUPOS DE WHATSAPP';
  sub.textContent = 'Elegí una sección para ver los grupos.';
  volver.textContent = '← Volver';
  if (!gruposPublicos.length) {
    cont.innerHTML = '<p class="recom-vacio">Todavía no hay secciones cargadas.</p>';
    return;
  }
  cont.innerHTML = gruposPublicos.map((s) => {
    const cantidad = (s.grupos || []).length;
    return `
      <button type="button" class="faq-seccion" data-grupo-seccion="${s.id}">
        <span class="faq-seccion-datos">
          <span class="faq-seccion-titulo">${escaparHTML(s.titulo)}</span>
          <span class="faq-seccion-cantidad">${cantidad} ${cantidad === 1 ? 'grupo' : 'grupos'}</span>
        </span>
        <span class="faq-seccion-flecha">›</span>
      </button>`;
  }).join('');
}

async function cargarGruposPublicos() {
  const cont = $('#grupos-lista');
  if (!cont) return;
  cont.innerHTML = '<p class="recom-vacio">Cargando…</p>';
  try {
    const res = await fetch((window.API_BASE||'') + '/api/grupos');
    gruposPublicos = res.ok ? ((await res.json()).secciones || []) : [];
    if (!gruposPublicos.length && window.SITE_DATA && window.SITE_DATA.grupos) gruposPublicos = window.SITE_DATA.grupos.secciones || [];
  } catch (e) {
    const g = window.SITE_DATA && window.SITE_DATA.grupos;
    gruposPublicos = (g && g.secciones) || [];
  }
  pintarGruposPublicos();
}

$('#grupos-lista').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-grupo-seccion]');
  if (!btn) return;
  seccionGruposActual = btn.dataset.grupoSeccion;
  pintarGruposPublicos();
  window.scrollTo(0, 0);
});

$('#boton-grupos').addEventListener('click', async (e) => {
  e.preventDefault();
  seccionGruposActual = null;
  cuadroCentral.hidden = true;
  zonaGrupos.hidden = false;
  window.scrollTo(0, 0);
  await cargarGruposPublicos();
});

$('#volver-grupos').addEventListener('click', () => {
  if (seccionGruposActual) {
    seccionGruposActual = null;
    pintarGruposPublicos();
    window.scrollTo(0, 0);
    return;
  }
  zonaGrupos.hidden = true;
  cuadroCentral.hidden = false;
  window.scrollTo(0, 0);
});

/* ============================================================
   Preguntas frecuentes (admin)
   ============================================================ */
let faqAdmin = [];

async function apiFaq(metodo, url, cuerpo) {
  try {
    const res = await fetch(url, {
      method: metodo,
      headers: cuerpo ? { 'Content-Type': 'application/json' } : undefined,
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error || 'No se pudo guardar.' };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, error: 'No se pudo conectar con el servidor.' };
  }
}

function mostrarMensajeFaq(texto, tipo) {
  const err = $('#faq-admin-error');
  const ok = $('#faq-admin-ok');
  if (!err || !ok) return;
  err.hidden = true;
  ok.hidden = true;
  if (tipo === 'error') {
    err.textContent = texto;
    err.hidden = false;
  } else {
    ok.textContent = texto;
    ok.hidden = false;
  }
}

async function cargarAdminFaq() {
  const lista = $('#admin-faq-lista');
  if (!lista) return;
  lista.innerHTML = '<p class="recom-vacio">Cargando…</p>';
  try {
    const res = await fetch((window.API_BASE||'') + '/api/faq');
    faqAdmin = res.ok ? ((await res.json()).secciones || []) : [];
  } catch (e) {
    faqAdmin = [];
  }
  pintarAdminFaq();
}

function pintarAdminFaq() {
  const lista = $('#admin-faq-lista');
  if (!lista) return;
  if (!faqAdmin.length) {
    lista.innerHTML = '<p class="recom-vacio">Todavía no hay secciones. Creá la primera arriba.</p>';
    return;
  }
  lista.innerHTML = faqAdmin.map((sec) => {
    const preguntas = (sec.preguntas || []).map((p) => `
      <div class="faq-admin-pregunta" data-pid="${p.id}">
        <div class="faq-admin-pregunta-texto">
          <strong>${escaparHTML(p.pregunta)}</strong>
          <p>${escaparHTML(p.respuesta)}</p>
        </div>
        <div class="faq-admin-acciones">
          <button type="button" class="admin-mover-btn" data-faq-accion="editar-pregunta">Editar</button>
          <button type="button" class="admin-mover-btn faq-admin-borrar" data-faq-accion="borrar-pregunta">Eliminar</button>
        </div>
      </div>`).join('');
    return `
      <article class="faq-admin-seccion" data-sid="${sec.id}">
        <div class="faq-admin-cabecera">
          <h4>${escaparHTML(sec.titulo)}</h4>
          <div class="faq-admin-acciones">
            <button type="button" class="admin-mover-btn" data-faq-accion="renombrar">Renombrar</button>
            <button type="button" class="admin-mover-btn faq-admin-borrar" data-faq-accion="borrar-seccion">Eliminar</button>
          </div>
        </div>
        <form class="faq-admin-form" data-form="renombrar" hidden>
          <input type="text" name="titulo" class="admin-input" maxlength="120" value="${escaparHTML(sec.titulo)}" required>
          <div class="faq-admin-acciones">
            <button type="submit" class="modal-enviar">Guardar nombre</button>
            <button type="button" class="btn-cerrar-sesion" data-faq-accion="cancelar">Cancelar</button>
          </div>
        </form>
        <div class="faq-admin-preguntas">
          ${preguntas || '<p class="recom-vacio">Esta sección todavía no tiene preguntas.</p>'}
        </div>
        <form class="faq-admin-form" data-form="pregunta" hidden>
          <label>Pregunta
            <input type="text" name="pregunta" class="admin-input" maxlength="300" required>
          </label>
          <label>Respuesta
            <textarea name="respuesta" class="admin-input" rows="3" maxlength="2000" required></textarea>
          </label>
          <div class="faq-admin-acciones">
            <button type="submit" class="modal-enviar">Guardar pregunta</button>
            <button type="button" class="btn-cerrar-sesion" data-faq-accion="cancelar">Cancelar</button>
          </div>
        </form>
        <button type="button" class="modal-enviar faq-admin-agregar" data-faq-accion="agregar-pregunta">+ Agregar pregunta</button>
      </article>`;
  }).join('');
}

(function () {
  const lista = $('#admin-faq-lista');
  const formNueva = $('#form-nueva-faq-seccion');
  if (!lista || !formNueva) return;

  formNueva.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#nueva-faq-titulo');
    const titulo = input.value.trim();
    if (!titulo) return;
    const r = await apiFaq('POST', '/api/faq', { titulo });
    if (!r.ok) return mostrarMensajeFaq(r.error, 'error');
    input.value = '';
    mostrarMensajeFaq('Sección creada.', 'ok');
    await cargarAdminFaq();
  });

  lista.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-faq-accion]');
    if (!btn) return;
    const tarjeta = btn.closest('.faq-admin-seccion');
    const sid = tarjeta && tarjeta.dataset.sid;
    const accion = btn.dataset.faqAccion;

    if (accion === 'cancelar') {
      const form = btn.closest('form');
      if (!form) return;
      form.hidden = true;
      form.reset();
      form.dataset.pid = '';
      return;
    }
    if (!tarjeta || !sid) return;

    if (accion === 'renombrar') {
      const form = tarjeta.querySelector('[data-form="renombrar"]');
      form.hidden = false;
      form.querySelector('[name="titulo"]').focus();
      return;
    }
    if (accion === 'agregar-pregunta') {
      const form = tarjeta.querySelector('[data-form="pregunta"]');
      form.dataset.pid = '';
      form.reset();
      form.hidden = false;
      form.querySelector('[name="pregunta"]').focus();
      return;
    }
    if (accion === 'editar-pregunta') {
      const pid = btn.closest('.faq-admin-pregunta').dataset.pid;
      const sec = faqAdmin.find((s) => s.id === sid);
      const p = sec && (sec.preguntas || []).find((x) => x.id === pid);
      if (!p) return;
      const form = tarjeta.querySelector('[data-form="pregunta"]');
      form.dataset.pid = pid;
      form.querySelector('[name="pregunta"]').value = p.pregunta;
      form.querySelector('[name="respuesta"]').value = p.respuesta;
      form.hidden = false;
      form.querySelector('[name="pregunta"]').focus();
      return;
    }
    if (accion === 'borrar-pregunta') {
      const pid = btn.closest('.faq-admin-pregunta').dataset.pid;
      if (!confirm('¿Eliminar esta pregunta?')) return;
      const r = await apiFaq('DELETE', '/api/faq/' + sid + '/preguntas/' + pid);
      if (!r.ok) return mostrarMensajeFaq(r.error, 'error');
      mostrarMensajeFaq('Pregunta eliminada.', 'ok');
      await cargarAdminFaq();
      return;
    }
    if (accion === 'borrar-seccion') {
      const sec = faqAdmin.find((s) => s.id === sid);
      if (!confirm('¿Eliminar la sección "' + (sec ? sec.titulo : '') + '" y todas sus preguntas?')) return;
      const r = await apiFaq('DELETE', '/api/faq/' + sid);
      if (!r.ok) return mostrarMensajeFaq(r.error, 'error');
      mostrarMensajeFaq('Sección eliminada.', 'ok');
      await cargarAdminFaq();
    }
  });

  lista.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    if (!form.dataset.form) return;
    const tarjeta = form.closest('.faq-admin-seccion');
    if (!tarjeta) return;
    const sid = tarjeta.dataset.sid;

    if (form.dataset.form === 'renombrar') {
      const titulo = form.querySelector('[name="titulo"]').value.trim();
      if (!titulo) return;
      const r = await apiFaq('PUT', '/api/faq/' + sid, { titulo });
      if (!r.ok) return mostrarMensajeFaq(r.error, 'error');
      mostrarMensajeFaq('Sección renombrada.', 'ok');
      await cargarAdminFaq();
      return;
    }

    const pregunta = form.querySelector('[name="pregunta"]').value.trim();
    const respuesta = form.querySelector('[name="respuesta"]').value.trim();
    if (!pregunta || !respuesta) return mostrarMensajeFaq('Completá la pregunta y la respuesta.', 'error');
    const pid = form.dataset.pid;
    const r = pid
      ? await apiFaq('PUT', '/api/faq/' + sid + '/preguntas/' + pid, { pregunta, respuesta })
      : await apiFaq('POST', '/api/faq/' + sid + '/preguntas', { pregunta, respuesta });
    if (!r.ok) return mostrarMensajeFaq(r.error, 'error');
    mostrarMensajeFaq(pid ? 'Pregunta actualizada.' : 'Pregunta agregada.', 'ok');
    await cargarAdminFaq();
  });
})();

/* ============================================================
   Grupos de WhatsApp (admin)
   ============================================================ */
let gruposAdmin = [];
let seccionEditando = '';

function mostrarMensajeGrupo(texto, tipo) {
  const err = $('#grupo-admin-error');
  const ok = $('#grupo-admin-ok');
  if (!err || !ok) return;
  err.hidden = true;
  ok.hidden = true;
  if (!texto) return;
  if (tipo === 'error') {
    err.textContent = texto;
    err.hidden = false;
  } else {
    ok.textContent = texto;
    ok.hidden = false;
  }
}

function resetFormSeccion() {
  const form = $('#form-grupo-seccion');
  if (!form) return;
  form.reset();
  seccionEditando = '';
  $('#grupo-admin-form-titulo').textContent = 'Nueva sección';
  $('#btn-guardar-grupo-seccion').textContent = 'Agregar sección';
  $('#btn-cancelar-grupo-seccion').hidden = true;
}

async function cargarAdminGrupos() {
  const lista = $('#admin-grupos-lista');
  if (lista) lista.innerHTML = '<p class="recom-vacio">Cargando…</p>';
  try {
    const res = await fetch((window.API_BASE||'') + '/api/grupos');
    gruposAdmin = res.ok ? ((await res.json()).secciones || []) : [];
  } catch (e) {
    gruposAdmin = [];
  }
  pintarAdminGrupos();
}

function pintarAdminGrupos() {
  const lista = $('#admin-grupos-lista');
  if (!lista) return;
  if (!gruposAdmin.length) {
    lista.innerHTML = '<p class="recom-vacio">Todavía no hay secciones cargadas.</p>';
    return;
  }
  lista.innerHTML = gruposAdmin.map((s) => {
    const items = s.grupos || [];
    return `
      <section class="grupo-admin-seccion" data-sid="${s.id}">
        <header class="grupo-admin-seccion-cab">
          <h4 class="grupo-admin-seccion-titulo">${escaparHTML(s.titulo)}</h4>
          <div class="faq-admin-acciones">
            <button type="button" class="admin-mover-btn" data-seccion-accion="editar">Editar título</button>
            <button type="button" class="admin-mover-btn faq-admin-borrar" data-seccion-accion="borrar">Eliminar</button>
          </div>
        </header>
        <form class="grupo-admin-item-form" data-form-item autocomplete="off">
          <input type="text" name="nombre" class="admin-input" maxlength="120" placeholder="GRUPO" required>
          <input type="text" name="link" class="admin-input" maxlength="500" placeholder="Link (https://...)" required>
          <div class="grupo-admin-item-acciones">
            <button type="submit" class="modal-enviar">Agregar grupo</button>
            <button type="button" class="btn-cerrar-sesion" data-item-cancelar hidden>Cancelar</button>
          </div>
        </form>
        <div class="grupo-admin-items">
          ${items.length ? items.map((g) => `
            <div class="grupo-admin-item" data-iid="${g.id}">
              <div class="grupo-admin-datos">
                <div class="grupo-admin-nombre">${escaparHTML(g.nombre)}</div>
                <span class="grupo-admin-link" title="${escaparHTML(g.link)}">${escaparHTML(g.link)}</span>
              </div>
              <div class="faq-admin-acciones">
                <button type="button" class="admin-mover-btn" data-item-accion="editar">Editar</button>
                <button type="button" class="admin-mover-btn faq-admin-borrar" data-item-accion="borrar">Eliminar</button>
              </div>
            </div>`).join('') : '<p class="recom-vacio">Sin grupos todavía.</p>'}
        </div>
      </section>`;
  }).join('');
}

(function () {
  const form = $('#form-grupo-seccion');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const titulo = $('#grupo-titulo').value.trim();
    if (!titulo) return mostrarMensajeGrupo('Escribí el título de la sección.', 'error');
    const editando = seccionEditando;
    const boton = $('#btn-guardar-grupo-seccion');
    boton.disabled = true;
    const r = editando
      ? await apiFaq('PUT', '/api/grupos/secciones/' + editando, { titulo })
      : await apiFaq('POST', '/api/grupos/secciones', { titulo });
    boton.disabled = false;
    if (!r.ok) return mostrarMensajeGrupo(r.error, 'error');
    mostrarMensajeGrupo(editando ? 'Sección actualizada.' : 'Sección agregada.', 'ok');
    resetFormSeccion();
    await cargarAdminGrupos();
  });

  $('#btn-cancelar-grupo-seccion').addEventListener('click', () => {
    resetFormSeccion();
    mostrarMensajeGrupo('', 'ok');
  });

  $('#admin-grupos-lista').addEventListener('submit', async (e) => {
    const formItem = e.target.closest('[data-form-item]');
    if (!formItem) return;
    e.preventDefault();
    const tarjeta = formItem.closest('.grupo-admin-seccion');
    if (!tarjeta) return;
    const sid = tarjeta.dataset.sid;
    const nombre = formItem.querySelector('[name="nombre"]').value.trim();
    const link = formItem.querySelector('[name="link"]').value.trim();
    if (!nombre) return mostrarMensajeGrupo('Escribí el nombre del grupo.', 'error');
    if (!link) return mostrarMensajeGrupo('Pegá el link.', 'error');
    const editando = formItem.dataset.editando || '';
    const boton = formItem.querySelector('[type="submit"]');
    boton.disabled = true;
    const r = editando
      ? await apiFaq('PUT', '/api/grupos/secciones/' + sid + '/items/' + editando, { nombre, link })
      : await apiFaq('POST', '/api/grupos/secciones/' + sid + '/items', { nombre, link });
    boton.disabled = false;
    if (!r.ok) return mostrarMensajeGrupo(r.error, 'error');
    mostrarMensajeGrupo(editando ? 'Grupo actualizado.' : 'Grupo agregado.', 'ok');
    await cargarAdminGrupos();
  });

  $('#admin-grupos-lista').addEventListener('click', async (e) => {
    const cancelar = e.target.closest('[data-item-cancelar]');
    if (cancelar) {
      const formItem = cancelar.closest('[data-form-item]');
      if (formItem) {
        formItem.reset();
        delete formItem.dataset.editando;
        formItem.querySelector('[type="submit"]').textContent = 'Agregar grupo';
        cancelar.hidden = true;
      }
      return;
    }

    const btnSeccion = e.target.closest('[data-seccion-accion]');
    if (btnSeccion) {
      const tarjeta = btnSeccion.closest('.grupo-admin-seccion');
      const seccion = gruposAdmin.find((s) => s.id === tarjeta.dataset.sid);
      if (!seccion) return;

      if (btnSeccion.dataset.seccionAccion === 'editar') {
        seccionEditando = seccion.id;
        $('#grupo-titulo').value = seccion.titulo || '';
        $('#grupo-admin-form-titulo').textContent = 'Editar sección';
        $('#btn-guardar-grupo-seccion').textContent = 'Guardar título';
        $('#btn-cancelar-grupo-seccion').hidden = false;
        form.scrollIntoView({ block: 'center' });
        $('#grupo-titulo').focus();
        return;
      }

      if (!confirm('¿Eliminar la sección “' + seccion.titulo + '” con todos sus grupos y links?')) return;
      const r = await apiFaq('DELETE', '/api/grupos/secciones/' + seccion.id);
      if (!r.ok) return mostrarMensajeGrupo(r.error, 'error');
      if (seccionEditando === seccion.id) resetFormSeccion();
      mostrarMensajeGrupo('Sección eliminada.', 'ok');
      await cargarAdminGrupos();
      return;
    }

    const btnItem = e.target.closest('[data-item-accion]');
    if (!btnItem) return;
    const tarjeta = btnItem.closest('.grupo-admin-seccion');
    const fila = btnItem.closest('.grupo-admin-item');
    if (!tarjeta || !fila) return;
    const seccion = gruposAdmin.find((s) => s.id === tarjeta.dataset.sid);
    if (!seccion) return;
    const item = (seccion.grupos || []).find((g) => g.id === fila.dataset.iid);
    if (!item) return;
    const formItem = tarjeta.querySelector('[data-form-item]');

    if (btnItem.dataset.itemAccion === 'editar') {
      formItem.dataset.editando = item.id;
      formItem.querySelector('[name="nombre"]').value = item.nombre || '';
      formItem.querySelector('[name="link"]').value = item.link || '';
      formItem.querySelector('[type="submit"]').textContent = 'Guardar';
      formItem.querySelector('[data-item-cancelar]').hidden = false;
      formItem.querySelector('[name="nombre"]').focus();
      return;
    }

    if (!confirm('¿Eliminar “' + item.nombre + '”?')) return;
    const r = await apiFaq('DELETE', '/api/grupos/secciones/' + seccion.id + '/items/' + item.id);
    if (!r.ok) return mostrarMensajeGrupo(r.error, 'error');
    mostrarMensajeGrupo('Grupo eliminado.', 'ok');
    await cargarAdminGrupos();
  });
})();

/* La altura real del encabezado se mide y se escribe en la variable CSS,
   para que el botón "Volver" (sticky) quede siempre justo debajo de la barra
   fija, sin superponerse ni quedar pegado al borde en cualquier pantalla. */
(function () {
  const encabezado = document.querySelector('.encabezado');
  if (!encabezado) return;
  const aplicar = () => {
    const alto = Math.round(encabezado.getBoundingClientRect().height);
    if (alto > 0) document.documentElement.style.setProperty('--altura-encabezado', alto + 'px');
  };
  aplicar();
  window.addEventListener('resize', aplicar);
  window.addEventListener('orientationchange', aplicar);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(aplicar).observe(encabezado);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(aplicar);
})();

/* La animación de entrada deja un transform fijo (fill-mode: both) y eso
   rompe el "position: sticky" de los botones Volver. Al terminar, sacamos
   la clase para liberar el transform. */
document.addEventListener('animationend', (e) => {
  if (e.animationName === 'recomEntrada') {
    e.target.classList.remove('recom-anim-entrada');
  }
}, true);

function escaparHTML(texto) {
  return String(texto)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function estrellasTexto(n) {
  return '★'.repeat(n) + '☆'.repeat(5 - n);
}

function formatearFecha(iso) {
  try {
    const f = new Date(iso);
    if (isNaN(f.getTime())) return '';
    const d = f.getDate().toString().padStart(2, '0');
    const m = (f.getMonth() + 1).toString().padStart(2, '0');
    return d + '/' + m + '/' + f.getFullYear();
  } catch (e) {
    return '';
  }
}

let categoriasPublicas = [];
let categoriaActual = null;
let itemsPublicosActual = [];
let subPublicoActual = null;

async function cargarPantallaSecciones() {
  $('#volver-recomendaciones').hidden = false;
  $('#recom-subs-pantalla').hidden = true;
  $('#recom-seccion-contenido').hidden = true;
  $('#recom-secciones').hidden = false;
  $('#recom-nivel-categorias').innerHTML = '<p class="recom-vacio">Cargando…</p>';
  try {
    const res = await fetch((window.API_BASE||'') + '/api/categorias');
    categoriasPublicas = res.ok ? ((await res.json()).categorias || []) : [];
    if (!categoriasPublicas.length && window.SITE_DATA) categoriasPublicas = window.SITE_DATA.cats || [];
  } catch (e) {
    categoriasPublicas = (window.SITE_DATA && window.SITE_DATA.cats) ? window.SITE_DATA.cats : [];
  }
  poblarDatalistMaterias();
  poblarDatalistProfes();
  pintarCategoriasPublicas();
}

function poblarDatalistMaterias() {
  const dl = $('#lista-materias');
  if (!dl) return;
  const ya = {};
  const opciones = [];
  categoriasPublicas.forEach(function (c) {
    (c.subcategorias || []).forEach(function (s) {
      const nombre = String(s.nombre || '').trim();
      if (nombre && !ya[nombre.toLowerCase()]) {
        ya[nombre.toLowerCase()] = true;
        opciones.push('<option value="' + escaparHTML(nombre) + '"></option>');
      }
    });
  });
  dl.innerHTML = opciones.join('');
}

async function poblarDatalistProfes() {
  const dl = $('#lista-profes');
  if (!dl) return;
  let publicas = [];
  try {
    const res = await fetch((window.API_BASE||'') + '/api/recomendaciones');
    publicas = res.ok ? (((await res.json()).recomendaciones) || []) : [];
  } catch (e) {
    publicas = [];
  }
  const ya = {};
  const opciones = [];
  publicas.forEach(function (r) {
    const nombre = String(r.profe || '').trim();
    if (nombre && !ya[nombre.toLowerCase()]) {
      ya[nombre.toLowerCase()] = true;
      opciones.push('<option value="' + escaparHTML(nombre) + '"></option>');
    }
  });
  dl.innerHTML = opciones.join('');
}

function pintarCategoriasPublicas() {
  const contenedor = $('#recom-nivel-categorias');
  if (!categoriasPublicas.length) {
    contenedor.innerHTML = '<p class="recom-seccion-vacio">Todavía no hay categorías.<br>El administrador no creó ninguna todavía.</p>';
    return;
  }
  const filtro = (($('#recom-buscador-cat') && $('#recom-buscador-cat').value) || '').toString().trim().toLowerCase();

  /* Buscador vacío -> se muestran las categorías.
     Con texto -> solo las materias que coinciden, sin etiquetas de categoría. */
  if (!filtro) {
    contenedor.innerHTML = categoriasPublicas
      .map(function (c) {
        const cantidad = Number(c.cantidadSubs) || 0;
        const etiqueta = cantidad ? ('<span class="recom-seccion-cuentas">' + cantidad + (cantidad === 1 ? ' materia' : ' materias') + '</span>') : '';
        return '<button type="button" class="recom-boton-seccion" data-cat-pub="' + c.id + '">' +
          escaparHTML(c.nombre) + etiqueta + '</button>';
      })
      .join('');
  } else {
    const coincidencias = [];
    categoriasPublicas.forEach(function (c) {
      (c.subcategorias || []).forEach(function (s) {
        if (String(s.nombre || '').toLowerCase().indexOf(filtro) !== -1) {
          coincidencias.push({ sub: s, cat: c });
        }
      });
    });
    if (!coincidencias.length) {
      contenedor.innerHTML = '<p class="recom-seccion-vacio">No se encontró ninguna materia con "' + escaparHTML(filtro) + '".</p>';
      return;
    }
    contenedor.innerHTML = coincidencias
      .map(function (g) {
        const s = g.sub;
        const total = Number(s.cantidad) || 0;
        const etiqueta = '<span class="recom-seccion-cuentas">' + total + (total === 1 ? ' recomendación' : ' recomendaciones') + '</span>';
        return '<button type="button" class="recom-boton-seccion recom-boton-sub-resultado" data-sub-pub="' + s.id + '">' +
          escaparHTML(s.nombre) + etiqueta + '</button>';
      })
      .join('');
  }
  contenedor.querySelectorAll('[data-cat-pub]').forEach((b) => {
    b.addEventListener('click', () => abrirCategoriaPublica(b.dataset.catPub));
  });
  contenedor.querySelectorAll('[data-sub-pub]').forEach((b) => {
    b.addEventListener('click', () => abrirSubPublica(b.dataset.subPub, 'busqueda'));
  });
}

function aplicarFiltroCategorias() {
  pintarCategoriasPublicas();
}

let filtroEstrellasActual = 0;
let filtroEstrellasOpiniones = 0;
let subsCategoriaActual = [];
let subOrigenActual = 'categoria';

function pintarSubsPublicas() {
  const lista = $('#recom-subs-lista');
  const filtro = $('#recom-subs-filtro');
  const info = $('#recom-subs-filtro-info');
  const todas = subsCategoriaActual;

  if (!todas.length) {
    filtro.hidden = true;
    lista.innerHTML = '<p class="recom-vacio">Todavía no hay materias en esta categoría.</p>';
    return;
  }

  /* El filtro solo aparece si hay algo que filtrar. */
  const conEstrellas = todas.filter((s) => s.estrellas && (s.estrellas[1] + s.estrellas[2] + s.estrellas[3] + s.estrellas[4] + s.estrellas[5]) > 0);
  filtro.hidden = !conEstrellas.length;
  filtro.querySelectorAll('[data-filtro-estrellas]').forEach((b) => {
    b.classList.toggle('activo', Number(b.dataset.filtroEstrellas) === filtroEstrellasActual);
  });

  let visibles = todas;
  if (filtroEstrellasActual > 0) {
    visibles = todas.filter((s) => s.estrellas && (s.estrellas[filtroEstrellasActual] || 0) > 0);
  }

  if (filtroEstrellasActual > 0) {
    const n = visibles.length;
    info.textContent = n
      ? ('Mostrando ' + n + ' de ' + todas.length + ' materia' + (todas.length === 1 ? '' : 's') + ' con opiniones de ' + filtroEstrellasActual + (filtroEstrellasActual === 1 ? ' estrella' : ' estrellas') + '.')
      : ('Ninguna materia tiene opiniones de ' + filtroEstrellasActual + (filtroEstrellasActual === 1 ? ' estrella' : ' estrellas') + '.');
  } else {
    info.textContent = '';
  }

  if (!visibles.length) {
    lista.innerHTML = '<p class="recom-vacio">No hay materias para este filtro.</p>';
    return;
  }

  lista.innerHTML = visibles
    .map(function (s) {
      const enFiltro = filtroEstrellasActual > 0 && s.estrellas ? (s.estrellas[filtroEstrellasActual] || 0) : 0;
      const total = Number(s.cantidad) || 0;
      const clase = total ? '' : ' sin-opiniones';
      let etiqueta = total ? ('<span class="recom-seccion-cuentas">' + total + (total === 1 ? ' recomendación' : ' recomendaciones') + '</span>') : '';
      if (enFiltro) {
        etiqueta += '<span class="recom-seccion-filtro-cuenta">' + enFiltro + ' de ' + total + ' ★' + filtroEstrellasActual + '</span>';
      }
      return '<button type="button" class="recom-boton-seccion' + clase + '" data-sub-pub="' + s.id + '">' +
        escaparHTML(s.nombre) + etiqueta + '</button>';
    })
    .join('');
  lista.querySelectorAll('[data-sub-pub]').forEach((b) => {
    b.addEventListener('click', () => abrirSubPublica(b.dataset.subPub, 'categoria'));
  });
}

const filtroEstrellasCaja = $('#recom-subs-filtro');
if (filtroEstrellasCaja) {
  filtroEstrellasCaja.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filtro-estrellas]');
    if (!btn) return;
    filtroEstrellasActual = Number(btn.dataset.filtroEstrellas) || 0;
    pintarSubsPublicas();
  });
}

async function abrirCategoriaPublica(catId) {
  categoriaActual = categoriasPublicas.find((c) => c.id === catId) || null;
  if (!categoriaActual) return;
  filtroEstrellasActual = 0;
  $('#recom-secciones').hidden = true;
  $('#recom-seccion-contenido').hidden = true;
  const pantalla = $('#recom-subs-pantalla');
  pantalla.hidden = false;
  pantalla.classList.remove('recom-anim-entrada');
  void pantalla.offsetWidth;
  pantalla.classList.add('recom-anim-entrada');
  $('#volver-recomendaciones').hidden = true;
  $('#recom-subs-titulo').textContent = categoriaActual.nombre.toUpperCase();
  const lista = $('#recom-subs-lista');
  lista.innerHTML = '<p class="recom-vacio">Cargando…</p>';
  let subs = [];
  try {
    const res = await fetch((window.API_BASE||'') + '/api/categorias/' + encodeURIComponent(catId) + '/subs');
    subs = res.ok ? ((await res.json()).subcategorias || []) : [];
    if (!subs.length && window.SITE_DATA && window.SITE_DATA.subsByCat) subs = window.SITE_DATA.subsByCat[catId] || [];
  } catch (e) {
    subs = (window.SITE_DATA && window.SITE_DATA.subsByCat && window.SITE_DATA.subsByCat[catId]) ? window.SITE_DATA.subsByCat[catId] : [];
  }
  subsCategoriaActual = subs;
  pintarSubsPublicas();
}

async function abrirSubPublica(subId, origen) {
  /* origen: 'busqueda' (llegaste desde el buscador) o 'categoria'
     (llegaste desde la lista de materias de una categoría). */
  subOrigenActual = origen === 'busqueda' ? 'busqueda' : 'categoria';
  subPublicoActual = subId;
  /* Cada materia arranca sin filtro de calificaciones. */
  filtroEstrellasOpiniones = 0;
  const botonVolver = $('#recom-atras-secciones');
  if (botonVolver) {
    botonVolver.textContent = subOrigenActual === 'busqueda' ? '← Volver a la búsqueda' : '← Volver a las materias';
  }
  const lista = $('#lista-recomendaciones');
  $('#volver-recomendaciones').hidden = true;
  /* El menú (formulario + resultados de búsqueda) se oculta siempre:
     las opiniones de la materia ocupan toda la pantalla. */
  $('#recom-secciones').hidden = true;
  $('#recom-subs-pantalla').hidden = true;
  const panel = $('#recom-seccion-contenido');
  panel.hidden = false;
  panel.classList.remove('recom-anim-entrada');
  void panel.offsetWidth;
  panel.classList.add('recom-anim-entrada');
  $('#recom-seccion-titulo').textContent = 'RECOMENDACIONES';
  lista.innerHTML = '<p class="recom-vacio">Cargando recomendaciones…</p>';
  try {
    const res = await fetch((window.API_BASE||'') + '/api/subs/' + encodeURIComponent(subId));
    if (res.ok) {
      const datos = await res.json();
      if (datos.sub) #recom-seccion-titulo.textContent = datos.sub.nombre.toUpperCase();
      itemsPublicosActual = datos.contenido || [];
    } else {
      const local = window.SITE_DATA && window.SITE_DATA.subsFull && window.SITE_DATA.subsFull[subId];
      if (local) { if (local.sub) #recom-seccion-titulo.textContent = local.sub.nombre.toUpperCase(); itemsPublicosActual = local.contenido || []; }
      else itemsPublicosActual = [];
    }
  } catch (e) {
    const local = window.SITE_DATA && window.SITE_DATA.subsFull && window.SITE_DATA.subsFull[subId];
    if (local) { if (local.sub) #recom-seccion-titulo.textContent = local.sub.nombre.toUpperCase(); itemsPublicosActual = local.contenido || []; }
    else itemsPublicosActual = [];
  }
  if (!itemsPublicosActual.length) {
    $('#recom-op-filtro').hidden = true;
    lista.innerHTML = '<p class="recom-vacio">Todavía no hay recomendaciones en esta materia.</p>';
    return;
  }
  pintarOpinionesPublicas();
}

/* Dibuja las opiniones de la materia aplicando el filtro de calificaciones. */
function pintarOpinionesPublicas() {
  const lista = $('#lista-recomendaciones');
  const barra = $('#recom-op-filtro');
  const info = $('#recom-op-filtro-info');
  const todas = itemsPublicosActual || [];
  const valor = filtroEstrellasOpiniones;

  const conEstrellas = todas.filter((r) => Number(r.estrellas) >= 1 && Number(r.estrellas) <= 5);
  if (barra) {
    barra.hidden = !conEstrellas.length;
    barra.querySelectorAll('[data-filtro-estrellas-op]').forEach((b) => {
      b.classList.toggle('activo', Number(b.dataset.filtroEstrellasOp) === valor);
    });
  }

  const visibles = valor > 0 ? todas.filter((r) => Number(r.estrellas) === valor) : todas;
  if (info) {
    info.textContent = valor > 0
      ? ('Mostrando ' + visibles.length + ' de ' + todas.length +
        (todas.length === 1 ? ' recomendación' : ' recomendaciones') +
        ' con ' + valor + (valor === 1 ? ' estrella' : ' estrellas') + '.')
      : '';
  }

  if (!visibles.length) {
    lista.innerHTML = '<p class="recom-vacio">No hay recomendaciones con ' + valor + (valor === 1 ? ' estrella' : ' estrellas') + ' en esta materia.</p>';
    return;
  }

  lista.innerHTML = visibles.map(tarjetaRecomendacion).join('');
  lista.querySelectorAll('[data-ver-publica]').forEach((tarjeta) => {
    tarjeta.addEventListener('click', () => abrirModalRecomendacion(tarjeta.dataset.verPublica));
    tarjeta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        abrirModalRecomendacion(tarjeta.dataset.verPublica);
      }
    });
  });
}

const filtroOpinionesCaja = $('#recom-op-filtro');
if (filtroOpinionesCaja) {
  filtroOpinionesCaja.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-filtro-estrellas-op]');
    if (!btn) return;
    filtroEstrellasOpiniones = Number(btn.dataset.filtroEstrellasOp) || 0;
    pintarOpinionesPublicas();
  });
}

function pintarEstrellas(valor) {
  const caja = $('#recom-estrellas-select');
  if (!caja) return;
  caja.querySelectorAll('.recom-estrella').forEach((b) => {
    const activa = Number(b.dataset.valor) <= valor;
    b.classList.toggle('activa', activa);
    b.textContent = activa ? '★' : '☆';
  });
}
const estrellasSelect = $('#recom-estrellas-select');
if (estrellasSelect) {
  estrellasSelect.addEventListener('click', (e) => {
    const estrella = e.target.closest('.recom-estrella');
    if (!estrella) return;
    const valor = Number(estrella.dataset.valor);
    $('#opinion-estrellas').value = String(valor);
    pintarEstrellas(valor);
  });
}

$('#form-nueva-opinion').addEventListener('submit', async (e) => {
  e.preventDefault();
  const materia = $('#opinion-materia').value.trim();
  const profe = $('#opinion-profe').value.trim();
  const experiencia = $('#opinion-experiencia').value.trim();
  const estrellas = Number($('#opinion-estrellas').value);
  const msj = $('#opinion-mensaje');
  const btn = $('#btn-enviar-opinion');
  if (!materia || !profe || !experiencia) {
    msj.textContent = 'Completá todos los campos.';
    msj.className = 'recom-opinar-mensaje error';
    msj.hidden = false;
    return;
  }
  if (!estrellas || estrellas < 1) {
    msj.textContent = 'Elegí cuántas estrellas le das.';
    msj.className = 'recom-opinar-mensaje error';
    msj.hidden = false;
    return;
  }
  btn.disabled = true;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/recomendaciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ materia, profe, experiencia, estrellas })
    });
    const datos = await res.json().catch(() => ({}));
    if (res.status === 429) {
      msj.textContent = datos.error || 'Esperá unos segundos antes de enviar otra opinión.';
      msj.className = 'recom-opinar-mensaje error';
      msj.hidden = false;
      return;
    }
    if (res.ok) {
      $('#opinion-materia').value = '';
      $('#opinion-profe').value = '';
      $('#opinion-experiencia').value = '';
      $('#opinion-estrellas').value = '0';
      if (typeof pintarEstrellas === 'function') pintarEstrellas(0);
      msj.textContent = '¡Gracias! Tu opinión fue enviada y se publicará cuando el administrador la apruebe.';
      msj.className = 'recom-opinar-mensaje ok';
      msj.hidden = false;
    } else {
      msj.textContent = datos.error || 'No se pudo enviar la opinión.';
      msj.className = 'recom-opinar-mensaje error';
      msj.hidden = false;
    }
  } catch (err) {
    msj.textContent = 'Error de conexión.';
    msj.className = 'recom-opinar-mensaje error';
    msj.hidden = false;
  } finally {
    btn.disabled = false;
  }
});

$('#recom-atras-subs-pantalla').addEventListener('click', () => {
  $('#volver-recomendaciones').hidden = false;
  $('#recom-subs-pantalla').hidden = true;
  $('#recom-secciones').hidden = false;
});

$('#recom-atras-secciones').addEventListener('click', () => {
  $('#recom-seccion-contenido').hidden = true;
  if (subOrigenActual === 'busqueda') {
    /* Volvemos a los resultados de la búsqueda, con lo que se haya escrito. */
    $('#recom-subs-pantalla').hidden = true;
    $('#recom-secciones').hidden = false;
    $('#volver-recomendaciones').hidden = false;
    pintarCategoriasPublicas();
  } else {
    $('#volver-recomendaciones').hidden = true;
    $('#recom-subs-pantalla').hidden = false;
  }
});

function tarjetaRecomendacion(r) {
  return (
    '<div class="recom-tarjeta recom-tarjeta-clickeable" data-ver-publica="' + r.id + '" role="button" tabindex="0">' +
    '<div class="recom-tarjeta-materia">' +
    '<strong>' + escaparHTML(r.materia) + '</strong>' +
    '<span class="recom-tarjeta-estrellas" title="' + Number(r.estrellas) + ' de 5">' + estrellasTexto(Number(r.estrellas)) + '</span>' +
    '</div>' +
    '<div class="recom-tarjeta-profe">' + escaparHTML(r.profe) + '</div>' +
    '<span class="recom-tarjeta-ver">Ver la recomendación completa →</span>' +
    '</div>'
  );
}

function bloqueVotos(r) {
  const verdad = Number(r.votosVerdad) || 0;
  const falso = Number(r.votosFalso) || 0;
  return '<div class="recom-votos" data-votos-item="' + escaparHTML(r.id) + '">' +
    '<button type="button" class="voto-btn voto-verdad" data-voto="verdad" aria-pressed="false">ES VERDAD <span class="voto-num">' + verdad + '</span></button>' +
    '<button type="button" class="voto-btn voto-falso" data-voto="falso" aria-pressed="false">NO ES VERDAD <span class="voto-num">' + falso + '</span></button>' +
    '<p class="recom-votos-aviso" hidden>Tocá otra vez el botón marcado para anular tu voto.</p>' +
    '</div>';
}

function leerVotoLocal(id) {
  try { return localStorage.getItem('voto:' + id) || ''; } catch (e) { return ''; }
}

function guardarVotoLocal(id, voto) {
  try { localStorage.setItem('voto:' + id, voto); } catch (e) {}
}

function borrarVotoLocal(id) {
  try { localStorage.removeItem('voto:' + id); } catch (e) {}
}

function conectarVotos(itemId) {
  const caja = document.querySelector('.recom-votos[data-votos-item="' + itemId + '"]');
  if (!caja) return;
  const botones = [...caja.querySelectorAll('.voto-btn')];
  const aviso = caja.querySelector('.recom-votos-aviso');
  const marcar = (voto) => {
    botones.forEach((b) => {
      const esElegido = !!voto && b.dataset.voto === voto;
      b.classList.toggle('elegido', esElegido);
      b.disabled = !!voto && !esElegido;
      b.setAttribute('aria-pressed', esElegido ? 'true' : 'false');
      b.title = esElegido ? 'Tocá para anular tu voto' : '';
    });
    if (aviso) aviso.hidden = !voto;
  };
  marcar(leerVotoLocal(itemId));
  botones.forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (btn.disabled) return;
      const previo = leerVotoLocal(itemId);
      const anular = previo === btn.dataset.voto;
      botones.forEach((b) => { b.disabled = true; });
      try {
        const res = await fetch((window.API_BASE||'') + '/api/subs/' + encodeURIComponent(subPublicoActual) +
          '/contenido/' + encodeURIComponent(itemId) + '/voto', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ verdad: btn.dataset.voto === 'verdad', anular })
        });
        const datos = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(datos.error || 'No se pudo votar');
        caja.querySelector('.voto-verdad .voto-num').textContent = datos.votosVerdad;
        caja.querySelector('.voto-falso .voto-num').textContent = datos.votosFalso;
        const item = itemsPublicosActual.find((x) => x.id === itemId);
        if (item) {
          item.votosVerdad = datos.votosVerdad;
          item.votosFalso = datos.votosFalso;
        }
        if (anular) {
          borrarVotoLocal(itemId);
          marcar('');
        } else {
          guardarVotoLocal(itemId, btn.dataset.voto);
          marcar(btn.dataset.voto);
        }
      } catch (e) {
        marcar(previo);
      }
    });
  });
}

/* --- Nombre y horario del profesor según la oferta académica UNAJ --- */
const PARTICULAS_NOMBRE = ['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da', 'das', 'do', 'dos', 'van', 'von', 'der'];

function tituloNombre(texto) {
  return String(texto)
    .toLocaleLowerCase('es')
    .split(/\s+/)
    .filter(Boolean)
    .map((palabra, i) => {
      if (i > 0 && PARTICULAS_NOMBRE.indexOf(palabra) !== -1) return palabra;
      return palabra.charAt(0).toLocaleUpperCase('es') + palabra.slice(1);
    })
    .join(' ');
}

/* La oferta académica trae "APELLIDO, Nombre". Lo mostramos como "Nombre Apellido". */
function formatearNombreProfe(oficial) {
  if (!oficial) return '';
  const coma = oficial.indexOf(',');
  if (coma !== -1) {
    const apellido = oficial.slice(0, coma).trim();
    const nombre = oficial.slice(coma + 1).trim();
    return tituloNombre((nombre + ' ' + apellido).trim());
  }
  return tituloNombre(oficial.trim());
}

function campoHorario(cuando) {
  const bloques = String(cuando).split(' ; ').map((s) => s.trim()).filter(Boolean);
  if (!bloques.length) return '';
  return '<div><span class="etiqueta">Dicta</span>' +
    '<span class="valor recom-horario">' + bloques.map(escaparHTML).join('<br>') + '</span>' +
    '<span class="recom-horario-fuente">Según la oferta académica UNAJ.</span></div>';
}

function abrirModalRecomendacion(id) {
  const r = itemsPublicosActual.find((item) => item.id === id);
  if (!r) return;
  const info = (window.HORARIOS_REC || {})[r.id];
  const nombreProfe = info ? formatearNombreProfe(info.profe) : '';
  const materiaMostrar = info && info.materia ? info.materia : r.materia;
  const titulo = nombreProfe || r.profe;
  let html =
    '<h2 class="recom-det-titulo">' + escaparHTML(titulo) + '</h2>' +
    '<div class="recom-admin-detalle-campos">' +
    campoDetalle('Materia', escaparHTML(materiaMostrar));
  if (info && info.cuando) html += campoHorario(info.cuando);
  html +=
    '<div><span class="etiqueta">Calificación</span><span class="estrellas">' + estrellasTexto(Number(r.estrellas)) + '</span></div>' +
    '<div><span class="etiqueta">Experiencia</span><span class="valor">' + escaparHTML(r.experiencia) + '</span></div>' +
    (r.creada ? '<div><span class="etiqueta">Fecha</span><span class="valor">' + formatearFecha(r.creada) + '</span></div>' : '') +
    '</div>' +
    bloqueVotos(r);
  $('#modal-recomendacion-contenido').innerHTML = html;
  $('#modal-recomendacion').classList.add('abierto');
  document.body.classList.add('modal-visual');
  conectarVotos(r.id);
}

function cerrarModalRecomendacion() {
  $('#modal-recomendacion').classList.remove('abierto');
  document.body.classList.remove('modal-visual');
}

$('#modal-recomendacion-cerrar').addEventListener('click', cerrarModalRecomendacion);
$('#modal-recomendacion-fondo').addEventListener('click', cerrarModalRecomendacion);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#modal-recomendacion').classList.contains('abierto')) cerrarModalRecomendacion();
});

/* ============================================================
   ADMIN: moderación de recomendaciones
   ============================================================ */
const filtrosRecomendaciones = $$('.recom-admin-filtro');
const contenedorListaAdmin = $('#recom-admin-lista');
const contenedorDetalleAdmin = $('#recom-admin-detalle');
let recsAdmin = [];
let recAdminFiltro = 'espera';

function recsSegunFiltro() {
  return recsAdmin.filter((r) => r.estado === (recAdminFiltro === 'espera' ? 'pendiente' : 'rechazada'));
}

function pintarListaRecomendaciones() {
  const lista = recsSegunFiltro();
  if (!lista.length) {
    contenedorListaAdmin.innerHTML = '<p class="recom-admin-vacio">No hay recomendaciones aquí.</p>';
    return;
  }
  contenedorListaAdmin.innerHTML = lista
    .map(function (r) {
      let botones = '';
      if (recAdminFiltro === 'espera') {
        botones = '<button type="button" class="recom-admin-ver" data-ver-rec="' + r.id + '">Ver esta recomendación</button>';
      } else {
        botones += '<button type="button" class="recom-admin-devolver" data-devolver-rec="' + r.id + '">Devolver</button>';
      }
      botones += '<button type="button" class="recom-admin-borrar" data-borrar-rec="' + r.id + '" title="Eliminar">🗑</button>';
      return (
        '<div class="recom-admin-item">' +
        '<div class="recom-admin-item-info">' +
        '<strong>' + escaparHTML(r.materia) + ' — ' + escaparHTML(r.profe) + '</strong>' +
        '<span>' + estrellasTexto(Number(r.estrellas)) + '</span>' +
        '</div>' + botones +
        '</div>'
      );
    })
    .join('');
  contenedorListaAdmin.querySelectorAll('[data-ver-rec]').forEach((b) => {
    b.addEventListener('click', () => verDetalleRecomendacion(b.dataset.verRec));
  });
  contenedorListaAdmin.querySelectorAll('[data-borrar-rec]').forEach((b) => {
    b.addEventListener('click', () => borrarRecomendacion(b.dataset.borrarRec, b));
  });
  contenedorListaAdmin.querySelectorAll('[data-devolver-rec]').forEach((b) => {
    b.addEventListener('click', () => devolverRecomendacion(b.dataset.devolverRec));
  });
}

function campoDetalle(etiqueta, valorHTML) {
  return '<div><span class="etiqueta">' + etiqueta + '</span><span class="valor">' + valorHTML + '</span></div>';
}

let categoriasAdmin = [];
let catAdminElegida = '';
let subAdminElegida = '';
let itemsAdmin = [];

const selectCatAdmin = $('#admin-cat-select');
const selectSubAdmin = $('#admin-sub-select');
const gestorSeccionAdmin = $('#admin-seccion-gestor');
const itemsAdminCaja = $('#admin-seccion-items');
const btnMoverSub = $('#btn-mover-sub');
const panelMoverSub = $('#mover-sub-panel');
const moverSubCat = $('#mover-sub-cat');
const btnConfirmarMover = $('#btn-confirmar-mover');
const btnCancelarMover = $('#btn-cancelar-mover');
const moverSubError = $('#mover-sub-error');
const moverSubOk = $('#mover-sub-ok');

function catPorId(id) { return categoriasAdmin.find((c) => c.id === id) || null; }

function nombreSubAdmin(id) {
  for (const c of categoriasAdmin) {
    const s = (c.subcategorias || []).find((x) => x.id === id);
    if (s) return s.nombre;
  }
  return '';
}

async function recargarTodo() {
  await cargarEstructuraAdmin();
  await cargarCategoriasAdmin();
}

/* ---------- Pestaña Configuración: estructura de categorías ---------- */
async function cargarEstructuraAdmin() {
  try {
    const res = await fetch((window.API_BASE||'') + '/api/categorias');
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (!res.ok) return;
    categoriasAdmin = (await res.json()).categorias || [];
  } catch (e) {
    return;
  }
  pintarEstructuraAdmin();
}

/* ---------- Mover una materia de categoría (vista de Categorías) ---------- */
function panelMoverInlineHTML(subId) {
  return '<div class="mover-sub-panel mover-sub-inline" data-mover-panel="' + subId + '" hidden>' +
    '<p class="mover-sub-titulo">Mover materia a categoría</p>' +
    '<label class="mover-sub-label">Destino:' +
    '<select class="admin-input" data-mover-destino="' + subId + '"></select>' +
    '</label>' +
    '<div class="mover-sub-acciones">' +
    '<button type="button" class="modal-enviar" data-mover-confirmar="' + subId + '">Mover</button>' +
    '<button type="button" class="btn-cerrar-sesion" data-mover-cancelar="' + subId + '">Cancelar</button>' +
    '</div>' +
    '<p class="modal-error" data-mover-error="' + subId + '" hidden></p>' +
    '</div>';
}

function cerrarPanelesMover() {
  document.querySelectorAll('[data-mover-panel]').forEach((p) => { p.hidden = true; });
}

async function abrirMoverSub(subId) {
  /* Trae las categorías frescas para que el destino siempre muestre todas. */
  try {
    const res = await fetch((window.API_BASE||'') + '/api/categorias');
    if (res.ok) categoriasAdmin = (await res.json()).categorias || [];
  } catch (e) { /* usa las actuales */ }

  cerrarPanelesMover();
  const panel = document.querySelector('[data-mover-panel="' + subId + '"]');
  if (!panel) return;
  const select = panel.querySelector('[data-mover-destino]');
  const error = panel.querySelector('[data-mover-error]');
  error.hidden = true;
  const holder = panel.closest('[data-mover-desde]');
  const catActual = holder ? holder.dataset.moverDesde : '';
  select.innerHTML = categoriasAdmin
    .filter((c) => c.id !== catActual)
    .map((c) => '<option value="' + c.id + '">' + escaparHTML(c.nombre) + '</option>')
    .join('');
  if (!select.options.length) {
    error.textContent = categoriasAdmin.length
      ? 'No hay otra categoría para mover esta materia.'
      : 'Todavía no hay ninguna categoría creada.';
    error.hidden = false;
    panel.hidden = false;
    return;
  }
  panel.hidden = false;
  panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function confirmarMoverSubChip(subId) {
  const panel = document.querySelector('[data-mover-panel="' + subId + '"]');
  if (!panel) return;
  const select = panel.querySelector('[data-mover-destino]');
  const error = panel.querySelector('[data-mover-error]');
  const catId = select && select.value;
  if (!subId || !catId) return;
  error.hidden = true;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/subs/' + encodeURIComponent(subId), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ catId: catId })
    });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (!res.ok) {
      error.textContent = 'No se pudo mover la materia. Intentá de nuevo.';
      error.hidden = false;
      return;
    }
    cerrarPanelesMover();
    await cargarEstructuraAdmin();
  } catch (e) {
    error.textContent = 'Hubo un error de conexión. Intentá de nuevo.';
    error.hidden = false;
  }
}

/* Delegación: los paneles se re-renderizan con la lista, así que los eventos
   se atienden desde el documento. */
document.addEventListener('click', async (e) => {
  const btnConfirmar = e.target.closest('[data-mover-confirmar]');
  const btnCancelar = e.target.closest('[data-mover-cancelar]');
  if (btnConfirmar) {
    await confirmarMoverSubChip(btnConfirmar.dataset.moverConfirmar);
    return;
  }
  if (btnCancelar) {
    cerrarPanelesMover();
  }
});

function pintarEstructuraAdmin() {
  const contenedor = $('#admin-estructura-lista');
  $('#categoria-error').hidden = true;
  if (!categoriasAdmin.length) {
    contenedor.innerHTML = '<p class="recom-admin-vacio">No creaste categorías todavía.</p>';
    return;
  }
  contenedor.innerHTML = categoriasAdmin
    .map(function (c, i) {
      const subs = c.subcategorias || [];
      const subsHTML = subs
        .map(function (s, j) {
          return '<span class="sub-admin-item" data-mover-desde="' + c.id + '">' +
            '<span class="sub-chip">' + escaparHTML(s.nombre) +
            '<button type="button" class="chip-btn" data-sub-mover="' + s.id + '" title="Mover a otra categoría">⟳</button>' +
            '<button type="button" class="chip-btn" data-sub-subir="' + s.id + '" ' + (j > 0 ? '' : 'disabled') + ' title="Subir">↑</button>' +
            '<button type="button" class="chip-btn" data-sub-bajar="' + s.id + '" ' + (j < subs.length - 1 ? '' : 'disabled') + ' title="Bajar">↓</button>' +
            '<button type="button" class="chip-btn" data-sub-renombrar="' + s.id + '" title="Renombrar">✏️</button>' +
            '<button type="button" class="chip-btn" data-sub-borrar="' + s.id + '" title="Eliminar materia">×</button>' +
            '</span>' +
            panelMoverInlineHTML(s.id) +
            '</span>';
        })
        .join('');
      return '<div class="cat-admin">' +
        '<div class="cat-admin-fila">' +
        '<strong>' + escaparHTML(c.nombre) + '</strong>' +
        '<button type="button" class="chip-btn" data-cat-agregar-sub="' + c.id + '" title="Agregar materia">+ Materia</button>' +
        '<button type="button" class="chip-btn" data-cat-subir="' + c.id + '" ' + (i > 0 ? '' : 'disabled') + ' title="Subir">↑</button>' +
        '<button type="button" class="chip-btn" data-cat-bajar="' + c.id + '" ' + (i < categoriasAdmin.length - 1 ? '' : 'disabled') + ' title="Bajar">↓</button>' +
        '<button type="button" class="chip-btn" data-cat-renombrar="' + c.id + '" title="Renombrar">✏️</button>' +
        '<button type="button" class="chip-btn" data-cat-borrar="' + c.id + '" title="Eliminar categoría">🗑</button>' +
        '</div>' +
        '<div class="sub-admin-lista">' + (subsHTML || '<span class="recom-admin-vacio">Sin materias todavía. Tocá "+ Materia".</span>') + '</div>' +
        '</div>';
    })
    .join('');
  contenedor.querySelectorAll('[data-cat-agregar-sub]').forEach((b) => {
    b.addEventListener('click', () => agregarSubcategoria(b.dataset.catAgregarSub));
  });
  contenedor.querySelectorAll('[data-cat-subir]').forEach((b) => {
    b.addEventListener('click', () => reordenarCategoria(b.dataset.catSubir, -1));
  });
  contenedor.querySelectorAll('[data-cat-bajar]').forEach((b) => {
    b.addEventListener('click', () => reordenarCategoria(b.dataset.catBajar, 1));
  });
  contenedor.querySelectorAll('[data-cat-renombrar]').forEach((b) => {
    b.addEventListener('click', () => renombrarCategoria(b.dataset.catRenombrar));
  });
  contenedor.querySelectorAll('[data-cat-borrar]').forEach((b) => {
    b.addEventListener('click', () => borrarCategoria(b.dataset.catBorrar));
  });
  contenedor.querySelectorAll('[data-sub-subir]').forEach((b) => {
    b.addEventListener('click', () => reordenarSub(b.dataset.subSubir, -1));
  });
  contenedor.querySelectorAll('[data-sub-bajar]').forEach((b) => {
    b.addEventListener('click', () => reordenarSub(b.dataset.subBajar, 1));
  });
  contenedor.querySelectorAll('[data-sub-renombrar]').forEach((b) => {
    b.addEventListener('click', () => renombrarSub(b.dataset.subRenombrar));
  });
  contenedor.querySelectorAll('[data-sub-borrar]').forEach((b) => {
    b.addEventListener('click', () => borrarSub(b.dataset.subBorrar));
  });
  contenedor.querySelectorAll('[data-sub-mover]').forEach((b) => {
    b.addEventListener('click', () => abrirMoverSub(b.dataset.subMover));
  });
}

$('#form-nueva-categoria').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nombre = $('#nueva-categoria-nombre').value.trim();
  const error = $('#categoria-error');
  if (!nombre) return;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/categorias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: nombre })
    });
    const datos = await res.json().catch(() => ({}));
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (res.ok) {
      $('#nueva-categoria-nombre').value = '';
      error.hidden = true;
      await recargarTodo();
    } else {
      error.textContent = datos.error || 'No se pudo crear.';
      error.hidden = false;
    }
  } catch (err) {
    error.textContent = 'Error de conexión.';
    error.hidden = false;
  }
});

async function agregarSubcategoria(catId) {
  const nombre = window.prompt('Nombre de la nueva materia:');
  if (!nombre || !nombre.trim()) return;
  const error = $('#categoria-error');
  try {
    const res = await fetch((window.API_BASE||'') + '/api/categorias/' + encodeURIComponent(catId) + '/subs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: nombre.trim() })
    });
    const datos = await res.json().catch(() => ({}));
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (res.ok) {
      error.hidden = true;
      await recargarTodo();
    } else {
      error.textContent = datos.error || 'No se pudo crear.';
      error.hidden = false;
    }
  } catch (err) {
    error.textContent = 'Error de conexión.';
    error.hidden = false;
  }
}

async function renombrarCategoria(id) {
  const c = catPorId(id);
  const nombre = window.prompt('Nuevo nombre de la categoría:', c ? c.nombre : '');
  if (!nombre || !nombre.trim()) return;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/categorias/' + encodeURIComponent(id), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: nombre.trim() })
    });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    await recargarTodo();
  } catch (e) {}
}

async function renombrarSub(id) {
  const nombre = window.prompt('Nuevo nombre de la materia:', nombreSubAdmin(id) || '');
  if (!nombre || !nombre.trim()) return;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/subs/' + encodeURIComponent(id), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre: nombre.trim() })
    });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    await recargarTodo();
  } catch (e) {}
}

async function borrarCategoria(id) {
  const c = catPorId(id);
  if (!window.confirm('¿Eliminar la categoría "' + (c ? c.nombre : '') + '" y todas sus materias? No se puede deshacer.')) return;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/categorias/' + encodeURIComponent(id), { method: 'DELETE' });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (catAdminElegida === id) {
      catAdminElegida = '';
      subAdminElegida = '';
      gestorSeccionAdmin.hidden = true;
    }
    await recargarTodo();
  } catch (e) {}
}

async function borrarSub(id) {
  if (!window.confirm('¿Eliminar la materia "' + nombreSubAdmin(id) + '" y todas sus recomendaciones? No se puede deshacer.')) return;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/subs/' + encodeURIComponent(id), { method: 'DELETE' });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (subAdminElegida === id) {
      subAdminElegida = '';
      gestorSeccionAdmin.hidden = true;
      selectSubAdmin.value = '';
    }
    await recargarTodo();
  } catch (e) {}
}

async function reordenarCategoria(id, delta) {
  const idx = categoriasAdmin.findIndex((c) => c.id === id);
  const destino = idx + delta;
  if (idx < 0 || destino < 0 || destino >= categoriasAdmin.length) return;
  const arr = categoriasAdmin.slice();
  const [movida] = arr.splice(idx, 1);
  arr.splice(destino, 0, movida);
  arr.forEach((c, i) => { c.orden = i; });
  try {
    await Promise.all(
      [categoriasAdmin[idx], arr[destino]].map((c) =>
        fetch((window.API_BASE||'') + '/api/categorias/' + encodeURIComponent(c.id), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orden: c.orden })
        })
      )
    );
    await recargarTodo();
  } catch (e) {}
}

async function reordenarSub(id, delta) {
  let padre = null;
  let idx = -1;
  for (const c of categoriasAdmin) {
    const subs = c.subcategorias || [];
    const pos = subs.findIndex((s) => s.id === id);
    if (pos !== -1) { padre = c; idx = pos; break; }
  }
  if (!padre) return;
  const destino = idx + delta;
  const subs = padre.subcategorias.slice();
  if (destino < 0 || destino >= subs.length) return;
  const [movida] = subs.splice(idx, 1);
  subs.splice(destino, 0, movida);
  subs.forEach((s, i) => { s.orden = i; });
  try {
    await Promise.all(
      [padre.subcategorias[idx], subs[destino]].map((s) =>
        fetch((window.API_BASE||'') + '/api/subs/' + encodeURIComponent(s.id), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orden: s.orden })
        })
      )
    );
    await recargarTodo();
  } catch (e) {}
}

/* ---------- Pestaña Recomendaciones: elegir categoría > materia ---------- */
async function cargarCategoriasAdmin() {
  const anteriorCat = catAdminElegida || selectCatAdmin.value;
  const anteriorSub = subAdminElegida || selectSubAdmin.value;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/categorias');
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (!res.ok) return;
    categoriasAdmin = (await res.json()).categorias || [];
  } catch (e) {
    return;
  }
  selectCatAdmin.innerHTML = '<option value="">— Elige una categoría —</option>' +
    categoriasAdmin.map((c) => '<option value="' + c.id + '">' + escaparHTML(c.nombre) + '</option>').join('');
  if (anteriorCat && catPorId(anteriorCat)) selectCatAdmin.value = anteriorCat;
  const cat = catPorId(selectCatAdmin.value);
  pintarSubsAdmin(cat, anteriorSub);
  if (!selectCatAdmin.value) {
    gestorSeccionAdmin.hidden = true;
  } else if (selectSubAdmin.value) {
    cargarSubAdmin(selectSubAdmin.value);
  } else {
    gestorSeccionAdmin.hidden = true;
  }
}

function pintarSubsAdmin(cat, subSeleccionada) {
  if (!cat) {
    selectSubAdmin.innerHTML = '<option value="">— Elige una materia —</option>';
    return;
  }
  const subs = cat.subcategorias || [];
  if (!subs.length) {
    selectSubAdmin.innerHTML = '<option value="">— Esta categoría no tiene materias —</option>';
    gestorSeccionAdmin.hidden = true;
    return;
  }
  selectSubAdmin.innerHTML = '<option value="">— Elige una materia —</option>' +
    subs.map((s) => '<option value="' + s.id + '">' + escaparHTML(s.nombre) + ' (' + s.cantidad + ')</option>').join('');
  if (subSeleccionada && subs.some((s) => s.id === subSeleccionada)) {
    selectSubAdmin.value = subSeleccionada;
  }
}

selectCatAdmin.addEventListener('change', () => {
  catAdminElegida = selectCatAdmin.value;
  subAdminElegida = '';
  pintarSubsAdmin(catPorId(catAdminElegida), '');
  gestorSeccionAdmin.hidden = true;
});

selectSubAdmin.addEventListener('change', () => {
  subAdminElegida = selectSubAdmin.value;
  cargarSubAdmin(subAdminElegida);
});

async function cargarSubAdmin(id) {
  subAdminElegida = id;
  gestorSeccionAdmin.hidden = !id;
  cerrarPanelMover();
  if (!id) return;
  const c = catPorId(catAdminElegida);
  const subs = (c && c.subcategorias) || [];
  const sub = subs.find((s) => s.id === id);
  $('#admin-seccion-titulo').textContent = sub ? sub.nombre : 'Materia';
  itemsAdminCaja.innerHTML = '<p class="recom-admin-vacio">Cargando…</p>';
  try {
    const res = await fetch((window.API_BASE||'') + '/api/subs/' + encodeURIComponent(id));
    itemsAdmin = res.ok ? ((await res.json()).contenido || []) : [];
  } catch (e) {
    itemsAdmin = [];
  }
  pintarItemsAdmin();
}

/* ---------- Mover una materia a otra categoría ---------- */
function abrirPanelMover() {
  const subId = subAdminElegida;
  if (!subId) return;
  moverSubCat.innerHTML = categoriasAdmin
    .filter((c) => c.id !== catAdminElegida)
    .map((c) => '<option value="' + c.id + '">' + escaparHTML(c.nombre) + '</option>')
    .join('');
  if (!moverSubCat.options.length) {
    moverSubError.textContent = 'No hay otra categoría para mover esta materia.';
    moverSubError.hidden = false;
    moverSubOk.hidden = true;
    return;
  }
  moverSubError.hidden = true;
  moverSubOk.hidden = true;
  panelMoverSub.hidden = false;
}

function cerrarPanelMover() {
  panelMoverSub.hidden = true;
}

async function confirmarMoverSub() {
  const subId = subAdminElegida;
  const catId = moverSubCat.value;
  if (!subId || !catId) return;
  moverSubError.hidden = true;
  moverSubOk.hidden = true;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/subs/' + encodeURIComponent(subId), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ catId: catId })
    });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (!res.ok) {
      moverSubError.textContent = 'No se pudo mover la materia. Intentá de nuevo.';
      moverSubError.hidden = false;
      return;
    }
    moverSubOk.textContent = 'Materia movida.';
    moverSubOk.hidden = false;
    setTimeout(() => {
      panelMoverSub.hidden = true;
      cargarCategoriasAdmin();
      selectCatAdmin.value = catId;
      catAdminElegida = catId;
      pintarSubsAdmin(catPorId(catId), subId);
      cargarSubAdmin(subId);
    }, 500);
  } catch (e) {
    moverSubError.textContent = 'Hubo un error de conexión. Intentá de nuevo.';
    moverSubError.hidden = false;
  }
}

btnMoverSub.addEventListener('click', abrirPanelMover);
btnCancelarMover.addEventListener('click', cerrarPanelMover);
btnConfirmarMover.addEventListener('click', confirmarMoverSub);

function pintarItemsAdmin() {
  if (!itemsAdmin.length) {
    itemsAdminCaja.innerHTML = '<p class="recom-admin-vacio">Esta materia no tiene recomendaciones todavía. Tocá "+ Agregar recomendación" para empezar.</p>';
    return;
  }
  itemsAdminCaja.innerHTML = itemsAdmin
    .map(function (i) {
      return '<div class="recom-admin-item">' +
        '<div class="recom-admin-item-info">' +
        '<strong>' + escaparHTML(i.materia) + ' — ' + escaparHTML(i.profe) + '</strong>' +
        '<span>' + estrellasTexto(Number(i.estrellas)) + '</span>' +
        '<span class="recom-admin-item-texto">' + escaparHTML(i.experiencia).slice(0, 120) + (i.experiencia.length > 120 ? '…' : '') + '</span>' +
        '</div>' +
        '<button type="button" class="recom-admin-ver" data-editar-item="' + i.id + '">✏️ Editar</button>' +
        '<button type="button" class="recom-admin-borrar" data-borrar-item="' + i.id + '" title="Eliminar">🗑</button>' +
        '</div>';
    })
    .join('');
  itemsAdminCaja.querySelectorAll('[data-editar-item]').forEach((b) => {
    b.addEventListener('click', () => abrirFormularioItem(b.dataset.editarItem));
  });
  itemsAdminCaja.querySelectorAll('[data-borrar-item]').forEach((b) => {
    b.addEventListener('click', () => borrarItemSub(b.dataset.borrarItem));
  });
}

let itemEnEdicion = '';
const formItem = $('#form-item-recom');
const itemError = $('#item-error');

function abrirFormularioItem(itemId) {
  itemEnEdicion = itemId || '';
  const item = itemId ? itemsAdmin.find((i) => i.id === itemId) : null;
  $('#item-materia').value = item ? item.materia : '';
  $('#item-profe').value = item ? item.profe : '';
  $('#item-estrellas').value = item ? String(Number(item.estrellas) || 5) : '5';
  $('#item-experiencia').value = item ? item.experiencia : '';
  $('#btn-guardar-item').textContent = item ? 'Guardar cambios' : 'Agregar recomendación';
  itemError.hidden = true;
  formItem.hidden = false;
  $('#btn-agregar-item').hidden = true;
  $('#item-materia').focus();
}

formItem.addEventListener('submit', async (e) => {
  e.preventDefault();
  const materia = $('#item-materia').value.trim();
  const profe = $('#item-profe').value.trim();
  const estrellas = Number($('#item-estrellas').value);
  const experiencia = $('#item-experiencia').value.trim();
  if (!materia || !profe || !experiencia || !estrellas || estrellas < 1 || estrellas > 5) {
    itemError.textContent = 'Completá todos los campos (estrellas de 1 a 5).';
    itemError.hidden = false;
    return;
  }
  const url = itemEnEdicion
    ? '/api/subs/' + encodeURIComponent(subAdminElegida) + '/contenido/' + encodeURIComponent(itemEnEdicion)
    : '/api/subs/' + encodeURIComponent(subAdminElegida) + '/contenido';
  try {
    const res = await fetch(url, {
      method: itemEnEdicion ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ materia, profe, estrellas, experiencia })
    });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    const datos = await res.json().catch(() => ({}));
    if (!res.ok) {
      itemError.textContent = datos.error || 'No se pudo guardar.';
      itemError.hidden = false;
      return;
    }
    formItem.hidden = true;
    $('#btn-agregar-item').hidden = false;
    await recargarTodo();
    cargarSubAdmin(subAdminElegida);
  } catch (err) {
    itemError.textContent = 'Error de conexión.';
    itemError.hidden = false;
  }
});

$('#btn-agregar-item').addEventListener('click', () => abrirFormularioItem(''));
$('#btn-cancelar-item').addEventListener('click', () => {
  formItem.hidden = true;
  $('#btn-agregar-item').hidden = false;
  itemError.hidden = true;
});

async function borrarItemSub(itemId) {
  if (!window.confirm('¿Eliminar esta recomendación? No se puede deshacer.')) return;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/subs/' + encodeURIComponent(subAdminElegida) + '/contenido/' + encodeURIComponent(itemId), { method: 'DELETE' });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (!res.ok) return;
    await recargarTodo();
    cargarSubAdmin(subAdminElegida);
  } catch (e) {}
}

function verDetalleRecomendacion(id) {
  const r = recsAdmin.find((item) => item.id === id);
  if (!r) return;
  const esEspera = r.estado === 'pendiente';
  const esRechazada = r.estado === 'rechazada';

  let seccionHTML = '';
  if (esEspera) {
    const subs = [];
    categoriasAdmin.forEach((c) => {
      (c.subcategorias || []).forEach((s) => {
        subs.push({ id: s.id, cat: c.nombre, sub: s.nombre });
      });
    });
    const opcionesList = subs.map((s) =>
      '<div class="recom-busq-opcion" data-val="' + s.id + '">' +
      '<span class="recom-busq-sub">' + escaparHTML(s.sub) + '</span>' +
      '<span class="recom-busq-cat">' + escaparHTML(s.cat) + '</span></div>'
    ).join('');
    seccionHTML = '<div class="recom-admin-asignar"><span class="etiqueta">Materia</span>' +
      '<div class="recom-buscador">' +
      '<input type="text" id="recom-buscar-input" class="recom-buscar-input" placeholder="Buscar materia..." autocomplete="off" data-subs="' +
      escaparHTML(JSON.stringify(subs)) + '" />' +
      '<div class="recom-busq-lista" id="recom-busq-lista" hidden>' + opcionesList + '</div>' +
      '</div></div>';
  } else if (r.subcategoria) {
    seccionHTML = campoDetalle('Materia', escaparHTML(nombreSubAdmin(r.subcategoria) || '—'));
  }

  contenedorDetalleAdmin.innerHTML =
    '<button type="button" class="recom-admin-detalle-volver" id="recom-admin-detalle-atras">← Volver a la lista</button>' +
    '<div class="recom-admin-detalle-campos">' +
    campoDetalle('Materia', escaparHTML(r.materia)) +
    campoDetalle('Nombre del profe', escaparHTML(r.profe)) +
    '<div><span class="etiqueta">Calificación</span><span class="estrellas">' + estrellasTexto(Number(r.estrellas)) + '</span></div>' +
    campoDetalle('Experiencia', escaparHTML(r.experiencia)) +
    seccionHTML +
    '</div>' +
    (esEspera
      ? '<div class="recom-admin-acciones">' +
        '<button type="button" class="recom-admin-x" id="recom-admin-rechazar">✕ Rechazar</button>' +
        '<button type="button" class="recom-admin-check" id="recom-admin-aprobar">✓ Publicar</button>' +
        '</div>'
      : esRechazada
        ? '<div class="recom-admin-acciones">' +
          '<button type="button" class="recom-admin-devolver" id="recom-admin-devolver">Devolver</button>' +
          '</div>'
        : '');
  contenedorListaAdmin.hidden = true;
  contenedorDetalleAdmin.hidden = false;
  $('#recom-admin-detalle-atras').addEventListener('click', () => {
    contenedorDetalleAdmin.hidden = true;
    contenedorListaAdmin.hidden = false;
  });
  if (esEspera) {
    const input = $('#recom-buscar-input');
    const lista = $('#recom-busq-lista');
    const subs = JSON.parse($('#recom-buscar-input').getAttribute('data-subs') || '[]');
    let seleccionado = '';

    function renderFiltrada(q) {
      const termino = (q || '').trim().toLowerCase();
      const filtradas = subs.filter((s) =>
        !termino || (s.sub + ' ' + s.cat).toLowerCase().indexOf(termino) !== -1
      );
      lista.innerHTML = filtradas.map((s) =>
        '<div class="recom-busq-opcion" data-val="' + s.id + '">' +
        '<span class="recom-busq-sub">' + escaparHTML(s.sub) + '</span>' +
        '<span class="recom-busq-cat">' + escaparHTML(s.cat) + '</span></div>'
      ).join('');
      lista.querySelectorAll('.recom-busq-opcion').forEach((el) => {
        el.addEventListener('click', () => {
          seleccionado = el.getAttribute('data-val');
          input.value = el.querySelector('.recom-busq-sub').textContent + ' (' + el.querySelector('.recom-busq-cat').textContent + ')';
          lista.hidden = true;
          el.classList.add('seleccionado');
        });
      });
    }

    input.addEventListener('focus', () => lista.hidden = false);
    input.addEventListener('blur', () => setTimeout(() => lista.hidden = true, 150));
    input.addEventListener('input', () => { seleccionado = ''; renderFiltrada(input.value); });
    renderFiltrada('');

    $('#recom-admin-aprobar').addEventListener('click', () => {
      if (!seleccionado) {
        window.alert('Elegí la materia donde publicar la recomendación.');
        return;
      }
      const btn = $('#recom-admin-aprobar');
      btn.disabled = true;
      btn.textContent = 'Publicando…';
      accionRecomendacion(r.id, 'aprobar', seleccionado);
    });
    $('#recom-admin-rechazar').addEventListener('click', () => {
      const btn = $('#recom-admin-rechazar');
      btn.disabled = true;
      btn.textContent = 'Rechazando…';
      accionRecomendacion(r.id, 'rechazar');
    });
  } else if (esRechazada) {
    $('#recom-admin-devolver').addEventListener('click', () => accionRecomendacion(r.id, 'devolver'));
  }
}

async function accionRecomendacion(id, accion, subId) {
  const etiqueta = { aprobar: ['✓ Publicar', 'Publicando…'], rechazar: ['✕ Rechazar', 'Rechazando…'], devolver: ['Devolver', 'Devolviendo…'] }[accion] || ['OK', 'Procesando…'];
  const btn = accion === 'aprobar' ? $('#recom-admin-aprobar')
    : accion === 'rechazar' ? $('#recom-admin-rechazar')
    : $('#recom-admin-devolver');
  if (btn) { btn.disabled = true; btn.textContent = etiqueta[1]; }
  try {
    const res = await fetch((window.API_BASE||'') + '/api/recomendaciones/' + encodeURIComponent(id) + '/' + accion, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subId: subId || '' })
    });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    /* 404 "No encontrada" por lag de lectura: la trato como ya procesada. */
    if (res.status === 404) {
      finalizarAccionLocal(id, accion);
      return;
    }
    let mensajeError = null;
    try {
      const j = await res.json();
      if (!res.ok) mensajeError = j && j.error ? j.error : 'No se pudo procesar.';
    } catch (e) {
      if (!res.ok) mensajeError = 'No se pudo procesar.';
    }
    if (mensajeError) {
      if (btn) { btn.disabled = false; btn.textContent = etiqueta[0]; }
      window.alert(mensajeError);
      return;
    }
    finalizarAccionLocal(id, accion);
    setTimeout(() => { cargarRecomendacionesAdmin(); cargarCategoriasAdmin(); }, 600);
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = etiqueta[0]; }
    window.alert('Hubo un error de conexión. Intentá de nuevo.');
  }
}

function finalizarAccionLocal(id, accion) {
  if (accion === 'devolver') {
    /* La devuelta vuelve a la lista de espera: cambio su estado y muestro espera. */
    recsAdmin = recsAdmin.map((r) => r.id === id ? Object.assign({}, r, { estado: 'pendiente' }) : r);
    recAdminFiltro = 'espera';
    filtrosRecomendaciones.forEach((b) => {
      b.classList.toggle('activo', b.dataset.recomAdmin === 'espera');
    });
  } else {
    recsAdmin = recsAdmin.filter((r) => r.id !== id);
  }
  contenedorDetalleAdmin.hidden = true;
  contenedorListaAdmin.hidden = false;
  pintarListaRecomendaciones();
  if (accion === 'aprobar' || accion === 'rechazar') cargarCategoriasAdmin();
}

async function borrarRecomendacion(id, boton) {
  if (!window.confirm('¿Eliminar esta recomendación? No se puede deshacer.')) return;
  try {
    const res = await fetch((window.API_BASE||'') + '/api/recomendaciones/' + encodeURIComponent(id), { method: 'DELETE' });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (res.status !== 404 && !res.ok) {
      window.alert('No se pudo eliminar. Intentá de nuevo.');
      return;
    }
    /* Reflejo optimista: la saco de la lista al toque. */
    recsAdmin = recsAdmin.filter((r) => r.id !== id);
    pintarListaRecomendaciones();
    setTimeout(() => cargarRecomendacionesAdmin(), 500);
  } catch (e) {
    window.alert('Hubo un error de conexión. Intentá de nuevo.');
  }
}

async function devolverRecomendacion(id) {
  try {
    const res = await fetch((window.API_BASE||'') + '/api/recomendaciones/' + encodeURIComponent(id) + '/devolver', { method: 'POST' });
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (res.status === 404) {
      finalizarAccionLocal(id, 'devolver');
      setTimeout(() => cargarRecomendacionesAdmin(), 600);
      return;
    }
    let mensajeError = null;
    try {
      const j = await res.json();
      if (!res.ok) mensajeError = j && j.error ? j.error : 'No se pudo procesar.';
    } catch (e) { if (!res.ok) mensajeError = 'No se pudo procesar.'; }
    if (mensajeError) { window.alert(mensajeError); return; }
    finalizarAccionLocal(id, 'devolver');
    setTimeout(() => { cargarRecomendacionesAdmin(); cargarCategoriasAdmin(); }, 600);
  } catch (e) {
    window.alert('Hubo un error de conexión. Intentá de nuevo.');
  }
}

function cambiarFiltroRecomendaciones(nombre) {
  recAdminFiltro = nombre;
  filtrosRecomendaciones.forEach((b) => {
    b.classList.toggle('activo', b.dataset.recomAdmin === nombre);
  });
  contenedorDetalleAdmin.hidden = true;
  contenedorListaAdmin.hidden = false;
  pintarListaRecomendaciones();
}

filtrosRecomendaciones.forEach((b) => {
  b.addEventListener('click', () => cambiarFiltroRecomendaciones(b.dataset.recomAdmin));
});

async function cargarRecomendacionesAdmin() {
  try {
    const res = await fetch((window.API_BASE||'') + '/api/recomendaciones/admin');
    if (res.status === 401) {
      areaPrivada.hidden = true;
      abrirModal();
      return;
    }
    if (!res.ok) return;
    recsAdmin = (await res.json()).recomendaciones || [];
    contenedorDetalleAdmin.hidden = true;
    contenedorListaAdmin.hidden = false;
    pintarListaRecomendaciones();
  } catch (e) {}
}

async function cargarAdminRecomendacionesCompleto() {
  await cargarCategoriasAdmin();
  await cargarRecomendacionesAdmin();
}