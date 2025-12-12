// ==========================================
//    FRONTEND / app.js
// ==========================================

window.API_BASE = 'https://biblioteca-backend-d0zd.onrender.com';


/* ================================
   SESIÓN
================================ */
function saveSession(data) {
  localStorage.setItem('auth', JSON.stringify(data));
}

function getSession() {
  try {
    return JSON.parse(localStorage.getItem('auth') ?? '{}');
  } catch (e) {
    return {};
  }
}

function clearSession() {
  localStorage.removeItem('auth');
}

/* ================================
   API WRAPPER
================================ */
async function api(path, opts = {}) {
  const session = getSession();

  const headers = {
    'Content-Type': 'application/json',
    ...(opts.headers || {})
  };

  if (session && session.token) {
    headers.Authorization = 'Bearer ' + session.token;
  }

  const res = await fetch(`${window.API_BASE}${path}`, {
    ...opts,
    headers
  });

  if (!res.ok) {
    let msg = `HTTP ${res.status}`;
    try {
      const d = await res.json();
      msg = d.error || d.message || JSON.stringify(d);
    } catch {}
    throw new Error(msg);
  }

  return res.json();
}

/* ================================
   REQUIRE AUTH
================================ */
function requireAuth(role) {
  const s = getSession();

  if (!s || !s.token || !s.user) {
    location.replace('index.html');
    return;
  }

  if (role && s.user.rol !== role) {
    if (s.user.rol === 'admin') location.replace('admin.html');
    else location.replace('alumno.html');
    return;
  }

  return s;
}

/* ================================
   FORMATEADOR DE FECHAS
================================ */
function fmtDate(d) {
  return d ? new Date(d).toLocaleDateString() : '-';
}

/* ============================================================
   ⬇️  CONFIGURACIÓN DEL ALUMNO  (Cargar + Guardar)
============================================================= */

// Cargar configuración al abrir alumno.html
async function cargarConfiguracionAlumno() {
  try {
    const conf = await api('/api/config');   // <-- CORREGIDO

    document.querySelector('#cfgNotifEmail').checked = conf.notificaciones_email == 1;
    document.querySelector('#cfgRecordatorios').checked = conf.recordatorios == 1;
    document.querySelector('#cfgAlertasVencimiento').checked = conf.alertas_vencimiento == 1;
    document.querySelector('#cfgNoticias').checked = conf.noticias == 1;

  } catch (e) {
    console.error('❌ Error al cargar configuración:', e);
    alert("Error al cargar configuración");
  }
}

// Guardar cambios al presionar el botón
async function guardarConfiguracionAlumno() {
  try {
    const data = {
      notificaciones_email: document.querySelector('#cfgNotifEmail').checked,
      recordatorios: document.querySelector('#cfgRecordatorios').checked,
      alertas_vencimiento: document.querySelector('#cfgAlertasVencimiento').checked,
      noticias: document.querySelector('#cfgNoticias').checked
    };

    await api('/api/config', {              // <-- CORREGIDO
      method: 'PUT',
      body: JSON.stringify(data)
    });

    alert("Configuración guardada correctamente");

  } catch (e) {
    console.error("❌ Error al guardar configuración:", e);
    alert(e.message);
  }
}


/* ============================================================
   ⬇️  NOTIFICACIONES (campana + lista)
============================================================= */

// Cargar número de notificaciones no leídas
async function cargarNotificacionesHeader() {
  try {
    const notifs = await api('/notificaciones');
    const sinLeer = notifs.filter(n => n.leida == 0).length;

    const icon = document.querySelector('#notifCount');
    if (icon) icon.textContent = sinLeer > 0 ? sinLeer : '';

  } catch (e) {
    console.warn("⚠ No se pudieron cargar notificaciones");
  }
}

// Listar notificaciones dentro del menú lateral
async function cargarListadoNotificaciones() {
  try {
    const cont = document.querySelector('#listaNotificaciones');
    if (!cont) return;

    const notifs = await api('/notificaciones');

    cont.innerHTML = '';

    if (notifs.length === 0) {
      cont.innerHTML = '<p class="sin-notifs">No tienes notificaciones</p>';
      return;
    }

    for (let n of notifs) {
      const item = document.createElement('div');
      item.className = 'notif-item' + (n.leida ? ' leida' : '');

      item.innerHTML = `
        <div class="notif-titulo">${n.titulo}</div>
        <div class="notif-mensaje">${n.mensaje}</div>
        <div class="notif-fecha">${fmtDate(n.fecha)}</div>
      `;

      item.addEventListener('click', async () => {
        await api(`/notificaciones/leer/${n.id}`, { method: 'PUT' });
        item.classList.add('leida');
        cargarNotificacionesHeader();
      });

      cont.appendChild(item);
    }

  } catch (e) {
    console.error("❌ Error al listar notificaciones", e);
  }
}

/* ============================================================
   EXPORTAR funciones para alumno.html
============================================================= */
window.cargarConfiguracionAlumno = cargarConfiguracionAlumno;
window.guardarConfiguracionAlumno = guardarConfiguracionAlumno;
window.cargarListadoNotificaciones = cargarListadoNotificaciones;
window.cargarNotificacionesHeader = cargarNotificacionesHeader;
