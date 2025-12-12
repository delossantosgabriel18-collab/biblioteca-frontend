/* ============================
      SESIÓN Y DATOS DE USUARIO
==============================*/

const session = requireAuth('alumno');
const user = session.user || {};
const nombre = user.nombre || 'Alumno';
const correo = user.correo_institucional || 'correo@cobatab.edu.mx';
const matricula = user.matricula || 'MATRICULA';

document.getElementById('topUserName').textContent = nombre;
document.getElementById('topUserEmail').textContent = correo;
document.getElementById('profileName').textContent = nombre;
document.getElementById('profileEmail').textContent = correo;
document.getElementById('profileMat').textContent = matricula;

const topAvatar = document.getElementById('topUserAvatar');
const profileAvatar = document.getElementById('profileAvatar');
const inicial = (nombre || 'A').trim().charAt(0).toUpperCase();

function applyAvatarImage(url) {
  if (topAvatar) {
    if (url) {
      topAvatar.style.backgroundImage = "url('" + url + "')";
      topAvatar.textContent = '';
    } else {
      topAvatar.style.backgroundImage = '';
      topAvatar.textContent = inicial;
    }
  }

  if (profileAvatar) {
    if (url) {
      profileAvatar.style.backgroundImage = "url('" + url + "')";
      profileAvatar.textContent = '';
    } else {
      profileAvatar.style.backgroundImage = '';
      profileAvatar.textContent = inicial;
    }
  }
}

applyAvatarImage(user.foto_url || '');


/* ============================
         MODAL FOTO
==============================*/

const avatarModal = document.getElementById('avatarModal');
const avatarBigImg = document.getElementById('avatarBigImg');

function openAvatarModal(url) {
  if (!url) return;
  avatarBigImg.src = url;
  avatarModal.classList.remove('hidden');
}

avatarModal.onclick = (e) => {
  if (e.target === avatarModal) avatarModal.classList.add('hidden');
};

topAvatar.onclick = () => openAvatarModal(user.foto_url || '');
profileAvatar.onclick = () => openAvatarModal(user.foto_url || '');


/* ============================
          NAVEGACIÓN
==============================*/

function showView(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');

  document.querySelectorAll('.sidebar-item').forEach(btn =>
    btn.classList.remove('active')
  );

  if (id === 'view-inicio') document.getElementById('nav-inicio').classList.add('active');
  if (id === 'view-prestamos') document.getElementById('nav-prestamos').classList.add('active');
  if (id === 'view-sanciones') document.getElementById('nav-sanciones').classList.add('active');
  if (id === 'view-notificaciones') document.getElementById('nav-notificaciones').classList.add('active');
}

document.getElementById('nav-inicio').onclick = () => showView('view-inicio');
document.getElementById('nav-prestamos').onclick = () => showView('view-prestamos');
document.getElementById('nav-sanciones').onclick = () => showView('view-sanciones');

document.getElementById('nav-notificaciones').onclick = () => {
  showView('view-notificaciones');
  loadNotificaciones();
};

document.getElementById('nav-cerrar').onclick = () => {
  clearSession();
  location.href = 'index.html';
};


/* ============================
        SIDEBAR MOBILE
==============================*/

const sidebar = document.querySelector('.sidebar');
const btnSidebarToggle = document.getElementById('btnSidebarToggle');

if (btnSidebarToggle && sidebar) {
  btnSidebarToggle.addEventListener('click', (ev) => {
    ev.stopPropagation();
    sidebar.classList.toggle('sidebar-open');
  });

  sidebar.addEventListener('click', (ev) => ev.stopPropagation());
  document.addEventListener('click', () => sidebar.classList.remove('sidebar-open'));

  ['nav-inicio','nav-prestamos','nav-sanciones','nav-notificaciones','nav-cerrar']
    .forEach(id => {
      const b = document.getElementById(id);
      if (b) b.addEventListener('click', () => sidebar.classList.remove('sidebar-open'));
    });
}


/* ============================
        MODAL LIBRO
==============================*/

const modalOverlay = document.getElementById('modalOverlay');
const modalCloseBtn = document.getElementById('modalClose');

function openLibroModal(libro) {
  document.getElementById('modalTitulo').textContent = libro.titulo;
  document.getElementById('modalAutor').textContent = libro.autor || 'Desconocido';
  document.getElementById('modalCategoria').textContent = libro.categoria || '-';
  document.getElementById('modalEstadoFisico').textContent = libro.estado_fisico || 'No especificado';
  document.getElementById('modalTags').textContent = libro.tags || '-';

  const disp = Number(libro.ejemplares_disponibles || 0);
  const tot = Number(libro.ejemplares_totales || 0);

  document.getElementById('modalDisponibilidad').textContent =
    `${libro.estado_catalogo} · ${disp}/${tot} disponibles`;

  document.getElementById('modalSinopsis').textContent =
    libro.sinopsis || 'Sin sinopsis.';

  modalOverlay.classList.remove('hidden');
}

modalCloseBtn.onclick = () => modalOverlay.classList.add('hidden');
modalOverlay.onclick = (e) => { if (e.target === modalOverlay) modalOverlay.classList.add('hidden'); };


/* ============================
            CATÁLOGO
==============================*/

const qInput = document.getElementById('q');
const estadoSelect = document.getElementById('estadoFilter');
const suggestionsBox = document.getElementById('suggestions');
const chips = document.querySelectorAll('.catalog-chips .chip');
let categoriaFiltro = '';

async function renderCatalog(q = '', estado = 'todos') {
  const queryFinal = categoriaFiltro
    ? (q ? `${q} ${categoriaFiltro}` : categoriaFiltro)
    : q;

  const libros = await api(
    '/api/libros?q=' + encodeURIComponent(queryFinal) +
    '&estado=' + encodeURIComponent(estado)
  );

  const $list = document.getElementById('list');
  $list.innerHTML = '';

  libros.forEach(l => {
    const disponibles = Number(l.ejemplares_disponibles || 0);
    const puedeSolicitar = disponibles > 0;

    const card = document.createElement('div');
    card.className = 'card book-card';

    const sinopsisCorta = (l.sinopsis || '').slice(0, 80);
    const sinopsisTexto = sinopsisCorta
      ? sinopsisCorta + (l.sinopsis.length > 80 ? '...' : '')
      : '';

    card.innerHTML = `
      <div class="book-cover-wrap">
        <img class="cover" src="${l.portada_url || 'https://placehold.co/600x800?text=Sin+portada'}">
        <span class="book-badge ${
          l.estado_catalogo === 'Disponible'
            ? 'badge-estado-ok'
            : l.estado_catalogo === 'Reservado'
            ? 'badge-estado-warn'
            : 'badge-estado-bad'
        }">${l.estado_catalogo}</span>
      </div>

      <div class="book-body">
        <span class="book-category small">${l.categoria || ''}</span>
        <h2 class="book-title">${l.titulo}</h2>
        <div class="book-author small">${l.autor || ''}</div>
        ${ sinopsisTexto ? `<p class="book-sinopsis small">${sinopsisTexto}</p>` : '' }
      </div>

      <div class="book-footer">
        <div class="book-stats small">${disponibles}/${l.ejemplares_totales} disponibles</div>
        <div class="book-actions">
          <button class="btn ghost btn-detail" type="button">Ver detalles</button>
          <button class="btn btn-solicitar" ${puedeSolicitar ? '' : 'disabled'} data-id="${l.id}">
            ${puedeSolicitar ? 'Solicitar' : 'No disponible'}
          </button>
        </div>
      </div>
    `;

    $list.appendChild(card);

    card.querySelector('.btn-detail').onclick = () => openLibroModal(l);

    if (puedeSolicitar) {
      const btn = card.querySelector('.btn-solicitar');
      btn.onclick = () => abrirSolicitudModal(l.id, l.titulo);
    }
  });
}


/* =====================================================
      SOLICITUD — MODAL + FECHA + MOTIVO + POST
=====================================================*/

const solicitudModal = document.getElementById('solicitudModal');
const solicitudModalClose = document.getElementById('solicitudModalClose');

const solicitudFecha = document.getElementById('solicitudFecha');
const solicitudMotivo = document.getElementById('solicitudMotivo');
const btnEnviarSolicitud = document.getElementById('btnEnviarSolicitud');

let solicitud_libro_id = null;

flatpickr("#solicitudFecha", {
  minDate: "today",
  maxDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
  dateFormat: "Y-m-d",
});

function abrirSolicitudModal(id) {
  solicitud_libro_id = id;
  solicitudFecha.value = "";
  solicitudMotivo.value = "";
  solicitudModal.classList.remove("hidden");
}

solicitudModalClose.onclick = () => solicitudModal.classList.add("hidden");
solicitudModal.onclick = e => { if (e.target === solicitudModal) solicitudModal.classList.add("hidden"); };

btnEnviarSolicitud.onclick = async () => {
  const fecha = solicitudFecha.value.trim();
  const motivo = solicitudMotivo.value.trim();

  if (!fecha) return showMessage("Selecciona una fecha.");
  if (!motivo) return showMessage("Escribe un motivo.");
  if (motivo.length < 5) return showMessage("Motivo demasiado corto.");

  try {
    const ej = await api(`/api/libros/${solicitud_libro_id}/ejemplar-disponible`);

    if (!ej.ejemplar_id) {
      showMessage("No hay ejemplares disponibles.");
      solicitudModal.classList.add("hidden");
      return;
    }

    const body = {
      ejemplar_id: ej.ejemplar_id,
      fecha_sugerida: fecha,
      motivo_solicitud: motivo
    };

    await api("/api/solicitudes", {
      method: "POST",
      body: JSON.stringify(body)
    });

    showMessage("Solicitud enviada correctamente.");
    solicitudModal.classList.add("hidden");

    await loadPrestamosYSolicitudes();
    await renderCatalog(qInput.value, estadoSelect.value);

  } catch (e) {
    showMessage(e.message);
  }
};


/* ============================
         AUTOCOMPLETADO
==============================*/

let suggestTimer = null;

qInput.addEventListener('input', () => {
  const txt = qInput.value.trim();
  if (txt.length < 2) {
    suggestionsBox.innerHTML = '';
    suggestionsBox.classList.remove('visible');
    return;
  }

  if (suggestTimer) clearTimeout(suggestTimer);
  suggestTimer = setTimeout(() => loadSuggestions(txt), 250);
});

async function loadSuggestions(text) {
  try {
    const data = await api('/api/libros/buscar?q=' + encodeURIComponent(text));
    if (!data.length) {
      suggestionsBox.innerHTML = '';
      suggestionsBox.classList.remove('visible');
      return;
    }

    suggestionsBox.innerHTML = '';
    data.forEach(item => {
      const div = document.createElement('div');
      div.className = 'autocomplete-item';
      div.textContent = item.titulo + (item.autor ? ' – ' + item.autor : '');
      div.onclick = () => {
        qInput.value = item.titulo;
        suggestionsBox.innerHTML = '';
        suggestionsBox.classList.remove('visible');
        renderCatalog(qInput.value, estadoSelect.value);
      };
      suggestionsBox.appendChild(div);
    });

    suggestionsBox.classList.add('visible');
  } catch {
    suggestionsBox.innerHTML = '';
    suggestionsBox.classList.remove('visible');
  }
}

document.addEventListener('click', (ev) => {
  if (!ev.target.closest('.autocomplete')) {
    suggestionsBox.innerHTML = '';
    suggestionsBox.classList.remove('visible');
  }
});


/* ============================
            CHIPS
==============================*/

chips.forEach(chip => {
  chip.onclick = () => {
    chips.forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    categoriaFiltro = chip.dataset.cat || '';
    renderCatalog(qInput.value, estadoSelect.value);
  };
});

document.getElementById('buscar').onclick =
  () => renderCatalog(qInput.value, estadoSelect.value);

estadoSelect.onchange =
  () => renderCatalog(qInput.value, estadoSelect.value);


/* ============================
       BUSCADOR TOPBAR
==============================*/

const searchGlobal = document.getElementById('searchGlobal');

searchGlobal.addEventListener('keyup', (ev) => {
  if (ev.key === 'Enter') {
    qInput.value = searchGlobal.value;
    renderCatalog(qInput.value, estadoSelect.value);
  }
});


/* ============================
    PRÉSTAMOS Y SOLICITUDES
==============================*/

async function loadPrestamosYSolicitudes() {
  const s = await api('/api/alumno/mis-solicitudes');
  const tbS = document.querySelector('#tblSol tbody');
  tbS.innerHTML = '';

  s.forEach(x => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${x.titulo}</td>
      <td>${x.estado}</td>
      <td>${fmtDate(x.fecha_solicitud)}</td>
    `;
    tbS.appendChild(tr);
  });

  const p = await api('/api/alumno/mis-prestamos');
  const tbP = document.querySelector('#tblPre tbody');
  tbP.innerHTML = '';

  let activos = 0;

  p.forEach(x => {
    if (x.estado === 'prestado') activos++;
    const mostrarQR = x.estado === 'prestado';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${x.titulo}</td>
      <td>${x.estado}</td>
      <td>${fmtDate(x.fecha_devolucion)}</td>
      <td>${mostrarQR ? '<button class="btn ghost" data-id="'+x.id+'">Ver QR</button>' : ''}</td>
    `;

    tbP.appendChild(tr);

    if (mostrarQR) {
      tr.querySelector('button').onclick = () => verQR(x.id);
    }
  });

  document.getElementById('statPrestamos').textContent = activos;
}


/* ============================
            QR MODAL
==============================*/

const qrModalCloseBtn = document.getElementById('qrModalCloseBtn');
const qrModalBtnCerrar = document.getElementById('qrModalBtnCerrar');

async function verQR(prestamoId) {
  try {
    const data = await api(`/api/prestamos/${prestamoId}/qr`);
    document.getElementById('qrModalTitulo').textContent = data.titulo || 'Préstamo';
    document.getElementById('qrModalImg').src = data.png;
    document.getElementById('qrModalToken').textContent = "Token: " + data.token;

    document.getElementById('qrModal').classList.remove('hidden');

  } catch (e) {
    showMessage(e.message);
  }
}

function closeQRModal() {
  document.getElementById('qrModal').classList.add('hidden');
}

qrModalCloseBtn.onclick = closeQRModal;
qrModalBtnCerrar.onclick = closeQRModal;

document.getElementById('qrModal').onclick = (e) => {
  if (e.target === document.getElementById('qrModal')) closeQRModal();
};


/* ============================
           SANCIONES
==============================*/

async function loadSanciones() {
  const s = await api('/api/alumno/mis-sanciones');
  const tb = document.querySelector('#tblSanc tbody');
  tb.innerHTML = '';

  let activas = 0;

  s.forEach(x => {
    const activa = !!x.activa;
    if (activa) activas++;

    const vig = x.desde && x.hasta
      ? `${fmtDate(x.desde)} — ${fmtDate(x.hasta)}`
      : '-';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${x.motivo || '-'}</td>
      <td>${vig}</td>
      <td>${activa ? 'Activa' : 'Inactiva'}</td>
    `;
    tb.appendChild(tr);
  });

  document.getElementById('statSanciones').textContent = activas;
}


/* ============================
          CONFIGURACIÓN
==============================*/

async function loadConfig() {
  try {
    const res = await api('/api/config');
    if (!res || !res.config) return;

    const cfg = res.config;

    document.getElementById('cfgNotifEmail').checked = !!cfg.notificaciones_email;
    document.getElementById('cfgRecordatorios').checked = !!cfg.recordatorios;
    document.getElementById('cfgAlertasVencimiento').checked = !!cfg.alertas_vencimiento;
    document.getElementById('cfgNoticias').checked = !!cfg.noticias;

  } catch (e) {
    console.error(e);
  }
}

async function saveConfig() {
  try {
    const body = {
      notificaciones_email: document.getElementById('cfgNotifEmail').checked,
      recordatorios: document.getElementById('cfgRecordatorios').checked,
      alertas_vencimiento: document.getElementById('cfgAlertasVencimiento').checked,
      noticias: document.getElementById('cfgNoticias').checked
    };

    await api('/api/config', {
      method: 'PUT',
      body: JSON.stringify(body)
    });

    showMessage('Configuración guardada ✔');
  } catch (e) {
    showMessage(e.message);
  }
}

document.getElementById('btnSaveConfig').onclick = saveConfig;


/* ============================
            PERFIL
==============================*/

const inputProfilePhoto = document.getElementById('inputProfilePhoto');
const btnChangePhoto = document.getElementById('btnChangePhoto');
const btnChangePass = document.getElementById('btnChangePass');
const btnLogoutProfile = document.getElementById('btnLogoutProfile');

if (btnLogoutProfile) {
  btnLogoutProfile.onclick = () => {
    clearSession();
    location.href = 'index.html';
  };
}

if (btnChangePhoto && inputProfilePhoto) {
  btnChangePhoto.onclick = () => inputProfilePhoto.click();

  inputProfilePhoto.addEventListener('change', async () => {
    const file = inputProfilePhoto.files[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showMessage('Imagen muy pesada (máx. 10 MB)');
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const base64 = reader.result;

        const res = await api('/api/perfil/foto', {
          method: 'POST',
          body: JSON.stringify({ base64 })
        });

        const sess = getSession();
        if (sess && sess.user) {
          sess.user.foto_url = res.url;
          saveSession(sess);
        }

        applyAvatarImage(res.url);
        user.foto_url = res.url;

        showMessage('Foto actualizada ✔');

      } catch (e) {
        showMessage('Error al subir imagen');
      }
    };

    reader.readAsDataURL(file);
  });
}


/* ============================
     MODAL CAMBIAR PASS
==============================*/

const passModal = document.getElementById('passModal');
const passModalCloseBtn = document.getElementById('passModalCloseBtn');
const btnPassGuardar = document.getElementById('btnPassGuardar');

btnChangePass.onclick = () => {
  document.getElementById('passActual').value = '';
  document.getElementById('passNueva').value = '';
  document.getElementById('passConfirm').value = '';
  passModal.classList.remove('hidden');
};

passModalCloseBtn.onclick = () => passModal.classList.add('hidden');

passModal.onclick = (e) => {
  if (e.target === passModal) passModal.classList.add('hidden');
};

document.querySelectorAll('.pass-eye').forEach(btn => {
  btn.onclick = () => {
    const target = document.getElementById(btn.dataset.target);
    target.type = target.type === 'password' ? 'text' : 'password';
  };
});

btnPassGuardar.onclick = async () => {
  const actual = document.getElementById('passActual').value.trim();
  const nueva = document.getElementById('passNueva').value.trim();
  const conf = document.getElementById('passConfirm').value.trim();

  if (!actual || !nueva || !conf) return showMessage('Llena todos los campos.');
  if (nueva.length < 6) return showMessage('Mínimo 6 caracteres.');
  if (nueva !== conf) return showMessage('No coinciden.');

  try {
    await api('/api/perfil/password', {
      method: 'POST',
      body: JSON.stringify({ actual, nueva })
    });

    showMessage('Contraseña actualizada ✔');
    passModal.classList.add('hidden');

  } catch (e) {
    showMessage(e.message);
  }
};


/* ============================
         NOTIFICACIONES
==============================*/

let notifs = [];

async function loadNotificaciones() {
  try {
    const data = await api('/api/notificaciones');
    notifs = data || [];

    const tb = document.querySelector('#tblNotif tbody');
    if (tb) {
      tb.innerHTML = '';
      notifs.forEach(n => {
        const tr = document.createElement('tr');
        if (!n.leida) tr.classList.add('notif-unread');

        const fecha = n.fecha ? fmtDate(n.fecha) : '-';

        tr.innerHTML = `
          <td>${n.titulo || '-'}</td>
          <td>${n.mensaje || '-'}</td>
          <td>${fecha}</td>
          <td>${n.leida ? 'Leída' : 'Nueva'}</td>
        `;

        tb.appendChild(tr);
      });
    }

    updateNotifUI();

  } catch (e) {
    console.error(e);
  }
}

function updateNotifUI() {
  const unread = (notifs || []).filter(n => !n.leida).length;
  const countSpan = document.getElementById('notifCount');

  if (countSpan) {
    if (unread > 0) {
      countSpan.textContent = unread > 9 ? '9+' : String(unread);
      countSpan.style.display = 'flex';
    } else {
      countSpan.style.display = 'none';
    }
  }

  const list = document.getElementById('notifDropdownList');
  if (!list) return;

  list.innerHTML = '';

  if (!notifs.length) {
    const empty = document.createElement('div');
    empty.className = 'notif-item empty';
    empty.textContent = 'Sin notificaciones.';
    list.appendChild(empty);
    return;
  }

  notifs.slice(0, 5).forEach(n => {
    const div = document.createElement('div');
    div.className = 'notif-item' + (n.leida ? '' : ' notif-item-unread');

    const fecha = n.fecha ? fmtDate(n.fecha) : '';
    const msg = n.mensaje || '';
    const corto = msg.length > 80 ? msg.slice(0, 80) + '…' : msg;

    div.innerHTML = `
      <div class="notif-item-title">${n.titulo || 'Notificación'}</div>
      <div class="notif-item-msg small">${corto}</div>
      <div class="notif-item-meta small">${fecha}</div>
    `;

    div.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      if (!n.leida) await marcarNotifLeida(n.id);
      showView('view-notificaciones');
      closeNotifDropdown();
    });

    list.appendChild(div);
  });
}

async function marcarNotifLeida(id) {
  try {
    await api(`/api/notificaciones/leer/${id}`, {
      method: 'PUT'
    });

    notifs = notifs.map(n => n.id === id ? { ...n, leida: 1 } : n);
    updateNotifUI();
    loadNotificaciones();

  } catch (e) {
    console.error(e);
  }
}

function toggleNotifDropdown() {
  const dd = document.getElementById('notifDropdown');
  if (!dd) return;
  dd.classList.toggle('hidden');
}

function closeNotifDropdown() {
  const dd = document.getElementById('notifDropdown');
  if (!dd) return;
  dd.classList.add('hidden');
}

const notifBellBtn = document.getElementById('notifBellBtn');
const notifDropdown = document.getElementById('notifDropdown');
const notifVerTodas = document.getElementById('notifVerTodas');

if (notifBellBtn) {
  notifBellBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    toggleNotifDropdown();
  });
}

if (notifDropdown) {
  notifDropdown.addEventListener('click', (ev) => ev.stopPropagation());
}

if (notifVerTodas) {
  notifVerTodas.addEventListener('click', () => {
    showView('view-notificaciones');
    closeNotifDropdown();
  });
}

document.addEventListener('click', () => closeNotifDropdown());


/* ============================
      INICIALIZACIÓN
==============================*/

showView('view-inicio');
renderCatalog('', 'todos');
loadPrestamosYSolicitudes();
loadSanciones();
loadConfig();
loadNotificaciones();


/* ============================
      SISTEMA DE MENSAJES
==============================*/

function showMessage(msg) {
  const div = document.createElement('div');
  div.className = 'toast-message';
  div.textContent = msg;
  document.body.appendChild(div);
  setTimeout(() => div.classList.add('show'), 10);
  setTimeout(() => {
    div.classList.remove('show');
    setTimeout(() => div.remove(), 300);
  }, 2500);
}

/* ============================
      FORMATO DE FECHAS
==============================*/
function fmtDate(d) {
  if (!d) return '-';
  const date = new Date(d);
  return date.toLocaleDateString('es-MX');
}
