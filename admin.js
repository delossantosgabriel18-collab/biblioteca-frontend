// =====================================================
//  AUTENTICACIÓN
// =====================================================
const session = requireAuth("admin");

document.getElementById("topUserName").textContent = session.user.nombre;
document.getElementById("profileName").textContent = session.user.nombre;

document.getElementById("topUserEmail").textContent = session.user.email;
document.getElementById("profileEmail").textContent = session.user.email;

document.getElementById("logoutBtn").onclick = () => {
  clearSession();
  location.href = "index.html";
};

// =====================================================
//  NAVEGACIÓN ENTRE VISTAS (UNA SOLA VEZ, YA CON SANCIONADOS + REPORTES)
// =====================================================
const views = document.querySelectorAll(".view");
const navBtns = document.querySelectorAll(".sidebar-item");

navBtns.forEach((btn) => {
  btn.onclick = () => {
    const view = btn.dataset.view;
    if (!view) return;

    navBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    views.forEach((v) => v.classList.add("hidden"));
    document.getElementById(`view-${view}`).classList.remove("hidden");

    if (view === "prestamos") {
      loadPrestamosActivos();
      loadPrestamosHistorial();
    } else if (view === "pendientes") {
      loadPendientes();
    } else if (view === "libros") {
      loadLibrosAdmin();
    } else if (view === "alumnos") {
      loadAlumnos();
    } else if (view === "alta") {
      loadCategorias();
    } else if (view === "sancionados") {
      loadSancionados();
    } else if (view === "reportes") {
      // 🔥 NUEVA VISTA DE REPORTES
      loadReportes();
    }
  };
});

// =====================================================
// 🔥 LISTAR ALUMNOS SANCIONADOS (API real /sanciones)
// =====================================================
async function loadSancionados() {
  const tb = document.querySelector("#tblSancionados tbody");
  if (!tb) return;
  tb.innerHTML = `<tr><td colspan="5">Cargando...</td></tr>`;

  try {
    // API correcta
    const data = await api("/api/admin/sanciones");
    tb.innerHTML = "";

    if (!data.length) {
      tb.innerHTML = `<tr><td colspan="5">No hay alumnos sancionados.</td></tr>`;
      return;
    }

    data.forEach((a) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${a.matricula}</td>
        <td>${a.nombre} ${a.apellidos || ""}</td>
        <td>${a.correo_institucional || ""}</td>
        <td>${a.numero || "-"}</td>
        <td><span class="pill pill-red">Sancionado</span></td>
      `;
      tb.appendChild(tr);
    });
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="5">${e.message}</td></tr>`;
  }
}

// =====================================================
// 🔥 REPORTES + GRÁFICAS (Chart.js)
// =====================================================

// Referencias a gráficos para poder destruirlos antes de crear otros
let chartPrestamosEstado = null;
let chartLibrosTop = null;
let chartAlumnosTop = null;
let chartSanciones = null;

/**
 * Inicializa filtros de reportes (mes/año) y botón
 */
function initReportes() {
  const selMes = document.getElementById("filtroMesReportes");
  const selAnio = document.getElementById("filtroAnioReportes");
  const btnGen = document.getElementById("btnGenerarReportes");

  if (!selMes || !selAnio || !btnGen) return;

  // Meses 1-12
  if (!selMes.options.length) {
    const meses = [
      "01", "02", "03", "04", "05", "06",
      "07", "08", "09", "10", "11", "12",
    ];
    meses.forEach((m, idx) => {
      const opt = document.createElement("option");
      opt.value = idx + 1;
      opt.textContent = `${m}`;
      selMes.appendChild(opt);
    });

    // Opción "Todos"
    const optAllMes = document.createElement("option");
    optAllMes.value = "all";
    optAllMes.textContent = "Todos";
    selMes.appendChild(optAllMes);
  }

  // Años (por ejemplo 2023 -> año actual)
  const currentYear = new Date().getFullYear();
  if (!selAnio.options.length) {
    for (let y = currentYear; y >= 2023; y--) {
      const opt = document.createElement("option");
      opt.value = y;
      opt.textContent = y.toString();
      selAnio.appendChild(opt);
    }

    const optAllYear = document.createElement("option");
    optAllYear.value = "all";
    optAllYear.textContent = "Todos";
    selAnio.appendChild(optAllYear);
  }

  // Valores por defecto = mes y año actuales
  const now = new Date();
  selMes.value = (now.getMonth() + 1).toString();
  selAnio.value = currentYear.toString();

  // Botón generar
  btnGen.onclick = () => loadReportes();
}

/**
 * Cargar datos de /api/admin/reportes y dibujar gráficas/tablas
 */
async function loadReportes() {
  const selMes = document.getElementById("filtroMesReportes");
  const selAnio = document.getElementById("filtroAnioReportes");
  const btnGen = document.getElementById("btnGenerarReportes");
  const tbodyResumen = document.querySelector("#tblResumenReportes tbody");

  if (!selMes || !selAnio || !btnGen || !tbodyResumen) return;

  const mes = selMes.value;
  const anio = selAnio.value;

  tbodyResumen.innerHTML = `<tr><td colspan="2">Cargando...</td></tr>`;
  btnGen.disabled = true;

  try {
    const data = await api(
      `/api/admin/reportes?mes=${encodeURIComponent(mes)}&anio=${encodeURIComponent(anio)}`
    );

    // ===================
    //  RESUMEN TABLA
    // ===================
    const r = data.resumen || {};

    const filas = [
      ["Libros prestados", r.total_prestamos || 0],
      ["Préstamos activos", r.prestados || 0],
      ["Préstamos devueltos", r.devueltos || 0],
      ["Préstamos vencidos", r.vencidos || 0],
      ["Solicitudes registradas", r.total_solicitudes || 0],
      ["Solicitudes rechazadas", r.solicitudes_rechazadas || 0],
      ["Sanciones generadas (periodo)", r.total_sanciones || 0],
      ["Sanciones activas (hoy)", r.sanciones_activas || 0],
    ];

    tbodyResumen.innerHTML = "";
    filas.forEach(([label, val]) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${label}</td>
        <td><strong>${val}</strong></td>
      `;
      tbodyResumen.appendChild(tr);
    });

    // ===================
    //  GRÁFICA PRÉSTAMOS POR ESTADO
    // ===================
    const ctxPrestamos = document
      .getElementById("chartPrestamosEstado")
      ?.getContext("2d");

    if (ctxPrestamos) {
      if (chartPrestamosEstado) chartPrestamosEstado.destroy();

      const labelsP = (data.prestamosEstado || []).map((x) => x.estado);
      const valuesP = (data.prestamosEstado || []).map((x) => x.total);

      chartPrestamosEstado = new Chart(ctxPrestamos, {
        type: "bar",
        data: {
          labels: labelsP,
          datasets: [
            {
              label: "Préstamos por estado",
              data: valuesP,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
        },
      });
    }

    // ===================
    //  GRÁFICA LIBROS MÁS PRESTADOS
    // ===================
    const ctxLibros = document
      .getElementById("chartLibrosTop")
      ?.getContext("2d");

    if (ctxLibros) {
      if (chartLibrosTop) chartLibrosTop.destroy();

      const labelsL = (data.librosTop || []).map((x) => x.titulo);
      const valuesL = (data.librosTop || []).map((x) => x.total);

      chartLibrosTop = new Chart(ctxLibros, {
        type: "bar",
        data: {
          labels: labelsL,
          datasets: [
            {
              label: "Libros más prestados",
              data: valuesL,
            },
          ],
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
        },
      });
    }

    // ===================
    //  GRÁFICA ALUMNOS MÁS ACTIVOS
    // ===================
    const ctxAlumnos = document
      .getElementById("chartAlumnosTop")
      ?.getContext("2d");

    if (ctxAlumnos) {
      if (chartAlumnosTop) chartAlumnosTop.destroy();

      const labelsA = (data.alumnosTop || []).map((x) => x.nombre);
      const valuesA = (data.alumnosTop || []).map((x) => x.total);

      chartAlumnosTop = new Chart(ctxAlumnos, {
        type: "doughnut",
        data: {
          labels: labelsA,
          datasets: [
            {
              label: "Alumnos más activos",
              data: valuesA,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
        },
      });
    }

    // ===================
    //  GRÁFICA SANCIONES POR DÍA
    // ===================
    const ctxSanciones = document
      .getElementById("chartSanciones")
      ?.getContext("2d");

    if (ctxSanciones) {
      if (chartSanciones) chartSanciones.destroy();

      const labelsS = (data.sancionesPorDia || []).map((x) => x.dia);
      const valuesS = (data.sancionesPorDia || []).map((x) => x.total);

      chartSanciones = new Chart(ctxSanciones, {
        type: "bar",
        data: {
          labels: labelsS,
          datasets: [
            {
              label: "Sanciones por día",
              data: valuesS,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
        },
      });
    }
  } catch (e) {
    tbodyResumen.innerHTML = `<tr><td colspan="2">${e.message}</td></tr>`;
    showToast(e.message, "error");
  } finally {
    btnGen.disabled = false;
  }
}

// =====================================================
// 🔥 CARGAR CATEGORÍAS EN ALTA Y EDITAR
// =====================================================
async function loadCategorias() {
  try {
    const data = await api("/api/categorias");

    const sel = document.getElementById("selectCategoria");
    const selEdit = document.getElementById("selectCategoriaEdit");

    if (!sel || !selEdit) return;

    sel.innerHTML = "";
    selEdit.innerHTML = "";

    data.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c.id;
      opt.textContent = c.nombre;
      sel.appendChild(opt);

      const opt2 = document.createElement("option");
      opt2.value = c.id;
      opt2.textContent = c.nombre;
      selEdit.appendChild(opt2);
    });
  } catch (e) {
    console.error("Error cargando categorías:", e);
  }
}

// =====================================================
//  SOLICITUDES PENDIENTES
// =====================================================
async function loadPendientes() {
  const data = await api("/api/admin/solicitudes?estado=pendiente");
  const tb = document.querySelector("#tblPend tbody");
  tb.innerHTML = "";

  data.forEach((x) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${x.id}</td>
      <td>${x.alumno} (${x.matricula})</td>
      <td>${x.titulo}</td>
      <td>${fmtDate(x.fecha_solicitud)}</td>
      <td><button class="btn" data-id="${x.id}">Revisar</button></td>
    `;
    tb.appendChild(tr);
    tr.querySelector("button").onclick = () => abrirModalSolicitud(x);
  });

  document.getElementById("statPendientes").textContent = data.length;
}

// =====================================================
//  MODAL APROBAR SOLICITUD
// =====================================================
const modalAprob = document.getElementById("modalAprobSolicitud");
const btnCerrarAprob = document.getElementById("cerrarModalAprob");

const aprobAlumno = document.getElementById("aprobAlumno");
const aprobLibro = document.getElementById("aprobLibro");
const aprobFechaSolic = document.getElementById("aprobFechaSolicitada");
const aprobMotivo = document.getElementById("aprobMotivo");

const inputFechaDevol = document.getElementById("aprobFechaDevolucion");
const btnAprobar = document.getElementById("btnAprobarSolicitud");
const btnRechazar = document.getElementById("btnRechazarSolicitud");

let solicitudActual = null;

flatpickr(inputFechaDevol, {
  minDate: "today",
  dateFormat: "Y-m-d",
});

function abrirModalSolicitud(s) {
  solicitudActual = s;

  aprobAlumno.textContent = `👤 Alumno: ${s.alumno} (${s.matricula})`;
  aprobLibro.textContent = `📘 Libro: ${s.titulo}`;

  aprobFechaSolic.textContent =
    "📅 Fecha solicitada: " +
    (s.fecha_sugerida ? fmtDate(s.fecha_sugerida) : "No especificada");

  aprobMotivo.textContent =
    "📝 Motivo: " + (s.motivo_solicitud || s.motivo || "Sin motivo");

  inputFechaDevol.value = "";
  modalAprob.classList.remove("hidden");
}

btnCerrarAprob.onclick = () => modalAprob.classList.add("hidden");
modalAprob.onclick = (e) => {
  if (e.target === modalAprob) modalAprob.classList.add("hidden");
};

// ---- APROBAR ----
btnAprobar.onclick = async () => {
  if (!solicitudActual) return;

  const fecha = inputFechaDevol.value.trim();
  if (!fecha) return showToast("Selecciona la fecha de devolución", "error");

  try {
    await api(`/api/admin/solicitudes/${solicitudActual.id}/aprobar`, {
      method: "POST",
      body: JSON.stringify({ fecha_devolucion: fecha }),
    });

    showToast("Solicitud aprobada ✔");
    modalAprob.classList.add("hidden");
    loadPendientes();
  } catch (e) {
    showToast(e.message, "error");
  }
};

// ---- RECHAZAR ----
btnRechazar.onclick = async () => {
  if (!solicitudActual) return;

  try {
    await api(`/api/admin/solicitudes/${solicitudActual.id}/rechazar`, {
      method: "POST",
    });

    showToast("Solicitud rechazada", "ok");
    modalAprob.classList.add("hidden");
    loadPendientes();
  } catch (e) {
    showToast(e.message, "error");
  }
};

// =====================================================
//  QR — ENTREGAR / DEVOLVER
// =====================================================
async function qrAction(kind) {
  const token = document.getElementById("qr").value.trim();
  if (!token) return;

  const msg = document.getElementById("msg");
  msg.textContent = "Procesando...";

  try {
    const path =
      kind === "entregar"
        ? "/api/prestamos/entregar-qr"
        : "/api/prestamos/devolver-qr";

    const r = await api(path, {
      method: "POST",
      body: JSON.stringify({ token }),
    });

    msg.textContent = r.mensaje || "Listo";
    showToast(r.mensaje || "Operación realizada ✔");

    document.getElementById("qr").value = "";

    let n = parseInt(document.getElementById("statQR").textContent || "0", 10);
    document.getElementById("statQR").textContent = n + 1;
  } catch (e) {
    msg.textContent = e.message;
    showToast(e.message, "error");
  }
}

document.getElementById("entregar").onclick = () => qrAction("entregar");
document.getElementById("devolver").onclick = () => qrAction("devolver");

// =====================================================
//  ESCANEAR QR
// =====================================================
const scanBtn = document.getElementById("scanToggle");
const video = document.getElementById("video");
const canvas = document.getElementById("canvas");

let stream = null;
let scanning = false;

scanBtn.onclick = async () => {
  if (scanning) {
    stopScan();
    return;
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
    });

    video.srcObject = stream;
    video.play();
    video.style.display = "block";
    scanning = true;
    scanBtn.textContent = "Detener escaneo";
    requestAnimationFrame(tick);
  } catch (e) {
    const msg = document.getElementById("msg");
    if (msg) msg.textContent = "No se pudo acceder: " + e.message;
  }
};

function stopScan() {
  scanning = false;
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  video.style.display = "none";
  scanBtn.textContent = "Escanear con cámara";
}

function tick() {
  if (!scanning) return;
  if (video.readyState === video.HAVE_ENOUGH_DATA) {
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return requestAnimationFrame(tick);

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    ctx.drawImage(video, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const code = jsQR(imgData.data, imgData.width, imgData.height);

    if (code && code.data) {
      document.getElementById("qr").value = code.data;
      stopScan();
      return;
    }
  }
  requestAnimationFrame(tick);
}

// =====================================================
//  MODAL EDITAR LIBRO
// =====================================================
const modalEdit = document.getElementById("modalEdit");
const formEditLibro = document.getElementById("formEditLibro");
const btnCerrarModal = document.getElementById("btnCerrarModal");

btnCerrarModal.onclick = () => modalEdit.classList.add("hidden");
modalEdit.onclick = (e) => {
  if (e.target === modalEdit) modalEdit.classList.add("hidden");
};

function abrirModalEditar(l) {
  formEditLibro.titulo.value = l.titulo || "";
  formEditLibro.autor.value = l.autor || "";
  formEditLibro.editorial.value = l.editorial || "";
  formEditLibro.sinopsis.value = l.sinopsis || "";
  formEditLibro.estado_fisico.value = l.estado_fisico || "";
  formEditLibro.tags.value = l.tags || "";
  formEditLibro.dataset.id = l.id;

  const sel = document.getElementById("selectCategoriaEdit");
  if (sel) sel.value = l.categoria_id || "";

  modalEdit.classList.remove("hidden");
}

formEditLibro.onsubmit = async (ev) => {
  ev.preventDefault();
  const id = formEditLibro.dataset.id;

  const fd = new FormData(formEditLibro);

  try {
    const res = await fetch(window.API_BASE + `/api/libros/admin/${id}`, {
      method: "PUT",
      headers: { Authorization: "Bearer " + session.token },
      body: fd,
    });

    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      throw new Error(d.error || "Error al actualizar libro");
    }

    showToast("Libro actualizado ✔");
    modalEdit.classList.add("hidden");
    formEditLibro.reset();
    loadLibrosAdmin();
  } catch (e) {
    showToast(e.message, "error");
  }
};

// =====================================================
// 🔥 AGREGAR EJEMPLAR
// =====================================================
async function agregarEjemplar(libroId, titulo) {
  try {
    const res = await api(`/api/libros/${libroId}/ejemplar`, {
      method: "POST",
    });

    showToast((res.message || `Nuevo ejemplar agregado a "${titulo}"`) + " ✔");
    loadLibrosAdmin();
  } catch (e) {
    showToast(e.message, "error");
  }
}

// =====================================================
//  REGISTRAR NUEVO LIBRO — CON VALIDACIÓN
// =====================================================
const formLibro = document.getElementById("formLibro");
const msgLibro = document.getElementById("msgLibro");

if (formLibro) {
  formLibro.onsubmit = async (ev) => {
    ev.preventDefault();
    msgLibro.textContent = "Guardando...";

    const titulo = formLibro.titulo.value.trim();
    const autor = formLibro.autor.value.trim();
    const editorial = formLibro.editorial.value.trim();
    const categoria = document.getElementById("selectCategoria").value;
    const sinopsis = formLibro.sinopsis.value.trim();
    const estado_fisico = formLibro.estado_fisico.value.trim();

    if (!titulo || !autor || !editorial || !categoria || !sinopsis || !estado_fisico) {
      msgLibro.textContent = "⚠️ Completa todos los campos obligatorios";
      return;
    }

    const libros = await api(`/api/libros?q=${encodeURIComponent(titulo)}`);
    const existe = libros.some(
      (l) => l.titulo.toLowerCase() === titulo.toLowerCase()
    );

    if (existe) {
      msgLibro.textContent =
        "⚠️ Este libro ya existe. Usa el botón '➕ Ejemplar' en la tabla.";
      return;
    }

    try {
      const fd = new FormData(formLibro);
      fd.set("categoria_id", categoria);

      const res = await fetch(window.API_BASE + "/api/libros/admin", {
        method: "POST",
        headers: { Authorization: "Bearer " + session.token },
        body: fd,
      });

      const out = await res.json();

      if (!res.ok) throw new Error(out.error || "Error al registrar libro");

      msgLibro.textContent = "Libro registrado correctamente ✔";
      formLibro.reset();

      loadLibrosAdmin();
    } catch (e) {
      msgLibro.textContent = e.message;
    }
  };
}

// =====================================================
//  LISTA DE LIBROS — BOTÓN DE EJEMPLAR
// =====================================================
async function loadLibrosAdmin() {
  const data = await api("/api/libros");
  const tb = document.querySelector("#tblLibrosAdmin tbody");
  tb.innerHTML = "";

  document.getElementById("statLibros").textContent = data.length;

  data.forEach((l) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${l.id}</td>
      <td>${l.titulo}</td>
      <td>${l.autor || ""}</td>
      <td>${l.estado_catalogo}</td>
      <td>
        <button class="btn" data-action="edit">Editar</button>
        <button class="btn green" data-action="addEjemplar">➕ Ejemplar</button>
        <button class="btn ghost" data-action="baja">Baja</button>
      </td>
    `;
    tb.appendChild(tr);

    tr.querySelector("[data-action='edit']").onclick = () => abrirModalEditar(l);
    tr.querySelector("[data-action='addEjemplar']").onclick = () =>
      agregarEjemplar(l.id, l.titulo);
    tr.querySelector("[data-action='baja']").onclick = () =>
      darDeBajaLibro(l.id, l.titulo);
  });
}

// =====================================================
//  DAR DE BAJA LIBRO / EJEMPLAR
// =====================================================
async function darDeBajaLibro(id, titulo) {
  const motivo = await Swal.fire({
    title: `Dar de baja "${titulo}"`,
    input: "text",
    inputLabel: "Motivo de baja (opcional)",
    inputPlaceholder: "Escribe el motivo...",
    showCancelButton: true,
    confirmButtonText: "Confirmar baja",
    cancelButtonText: "Cancelar",
    background: "#1e1e1e",
    color: "#fff",
  });

  if (!motivo.isConfirmed) return;

  try {
    const resp = await api(`/api/libros/admin/${id}/baja`, {
      method: "PUT",
      body: JSON.stringify({ motivo: motivo.value || null }),
    });

    const title = resp.parcial ? "Ejemplar dado de baja" : "Libro dado de baja";

    const text =
      resp.message ||
      (resp.parcial
        ? `Se dio de baja un ejemplar de "${titulo}".`
        : `Se dio de baja el último ejemplar de "${titulo}" y el libro fue desactivado.`);

    Swal.fire({
      icon: "success",
      title,
      text,
      timer: 1500,
      showConfirmButton: false,
      background: "#1e1e1e",
      color: "#fff",
    });

    loadLibrosAdmin();
  } catch (e) {
    Swal.fire({
      icon: "error",
      title: "Error",
      text: e.message,
      background: "#1e1e1e",
      color: "#fff",
    });
  }
}

// =====================================================
//  PRÉSTAMOS ACTIVOS
// =====================================================
async function loadPrestamosActivos() {
  const tb = document.querySelector("#tblPrestamosActivos tbody");
  tb.innerHTML = '<tr><td colspan="7">Cargando...</td></tr>';

  try {
    const data = await api("/api/prestamos/admin/activos");
    tb.innerHTML = "";

    document.getElementById("countPrestamosActivos").textContent =
      `${data.length} activo${data.length !== 1 ? "s" : ""}`;

    data.forEach((p) => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>${p.id}</td>
        <td>${p.nombre} (${p.matricula})</td>
        <td>${p.titulo}</td>
        <td>${fmtDate(p.fecha_prestamo)}</td>
        <td>${fmtDate(p.fecha_devolucion)}</td>
        <td><span class="pill pill-green">A tiempo</span></td>
        <td><button class="btn btn-sm">Enviar recordatorio</button></td>
      `;
      tb.appendChild(tr);

      const btn = tr.querySelector("button");
      btn.onclick = async () => {
        try {
          await enviarRecordatorio(p.id);
          btn.disabled = true;
          btn.textContent = "Enviado";
        } catch (e) {
          showToast(e.message, "error");
        }
      };
    });

    if (!data.length) {
      tb.innerHTML = '<tr><td colspan="7">No hay préstamos activos.</td></tr>';
    }
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="7">${e.message}</td></tr>`;
  }
}

async function enviarRecordatorio(id) {
  return api(`/api/prestamos/admin/${id}/recordatorio`, {
    method: "POST",
  });
}

// =====================================================
//  HISTORIAL DE PRÉSTAMOS
// =====================================================
async function loadPrestamosHistorial() {
  const tb = document.querySelector("#tblPrestamosHistorial tbody");
  tb.innerHTML = '<tr><td colspan="7">Cargando...</td></tr>';

  try {
    const data = await api("/api/prestamos/admin/historial");
    tb.innerHTML = "";

    data.forEach((p) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${p.id}</td>
        <td>${(p.nombre || '') + " " + (p.apellidos || '')} (${p.matricula})</td>
        <td>${p.titulo}</td>
        <td>${fmtDate(p.fecha_prestamo)}</td>
        <td>${fmtDate(p.fecha_devolucion)}</td>
        <td>${p.fecha_devolucion_real ? fmtDate(p.fecha_devolucion_real) : "-"}</td>
        <td><span class="pill pill-gray">${p.estado}</span></td>
      `;
      tb.appendChild(tr);
    });

    if (!data.length) {
      tb.innerHTML = '<tr><td colspan="7">Sin registros.</td></tr>';
    }
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="7">${e.message}</td></tr>`;
  }
}

// =====================================================
//  ALUMNOS
// =====================================================
const modalAlumno = document.getElementById("modalAlumno");
const formAlumno = document.getElementById("formAlumno");
const btnNuevoAlumno = document.getElementById("btnNuevoAlumno");
const btnCerrarAlumno = document.getElementById("btnCerrarAlumno");
const titleAlumnoModal = document.getElementById("titleAlumnoModal");

let editandoID = null;

btnCerrarAlumno.onclick = () => {
  modalAlumno.classList.add("hidden");
  formAlumno.reset();
  editandoID = null;
};

modalAlumno.onclick = (e) => {
  if (e.target === modalAlumno) {
    modalAlumno.classList.add("hidden");
    formAlumno.reset();
    editandoID = null;
  }
};

btnNuevoAlumno.onclick = () => {
  editandoID = null;
  titleAlumnoModal.textContent = "Registrar alumno";
  formAlumno.reset();
  formAlumno.password.disabled = false;
  modalAlumno.classList.remove("hidden");
};

async function loadAlumnos() {
  const tb = document.querySelector("#tblAlumnos tbody");
  tb.innerHTML = `<tr><td colspan="6">Cargando...</td></tr>`;

  try {
    const data = await api("/api/admin/alumnos");
    tb.innerHTML = "";

    data.forEach((a) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${a.matricula}</td>
        <td>${a.nombre} ${a.apellidos || ""}</td>
        <td>${a.correo_institucional || ""}</td>
        <td>${a.numero || "-"}</td>
        <td>
          <span class="pill ${a.estado === "activo" ? "pill-green" : "pill-red"}">
            ${a.estado}
          </span>
        </td>
        <td>
          <button class="btn btn-sm" data-action="edit">Editar</button>
          <button class="btn ghost btn-sm" data-action="toggle">
            ${a.estado === "activo" ? "Suspender" : "Activar"}
          </button>
        </td>
      `;
      tb.appendChild(tr);

      tr.querySelector("[data-action='edit']").onclick = () => abrirEditarAlumno(a);
      tr.querySelector("[data-action='toggle']").onclick = () =>
        toggleEstadoAlumno(a.id, a.estado);
    });
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="6">${e.message}</td></tr>`;
  }
}

function abrirEditarAlumno(a) {
  editandoID = a.id;
  titleAlumnoModal.textContent = "Editar alumno";

  formAlumno.matricula.value = a.matricula;
  formAlumno.nombre.value = a.nombre;
  formAlumno.apellidos.value = a.apellidos || "";
  formAlumno.correo_institucional.value = a.correo_institucional || "";
  formAlumno.numero.value = a.numero || "";

  formAlumno.password.value = "";
  formAlumno.password.disabled = true;

  modalAlumno.classList.remove("hidden");
}

formAlumno.onsubmit = async (ev) => {
  ev.preventDefault();

  const fd = {
    matricula: formAlumno.matricula.value.trim(),
    nombre: formAlumno.nombre.value.trim(),
    apellidos: formAlumno.apellidos.value.trim(),
    correo_institucional: formAlumno.correo_institucional.value.trim(),
    numero: formAlumno.numero.value.trim(),
    password: formAlumno.password.disabled
      ? null
      : formAlumno.password.value.trim(),
  };

  try {
    if (!editandoID) {
      await api("/api/admin/alumnos", {
        method: "POST",
        body: JSON.stringify(fd),
      });
      showToast("Alumno registrado ✔");
    } else {
      await api(`/api/admin/alumnos/${editandoID}`, {
        method: "PUT",
        body: JSON.stringify(fd),
      });
      showToast("Alumno actualizado ✔");
    }

    modalAlumno.classList.add("hidden");
    formAlumno.reset();
    editandoID = null;
    loadAlumnos();
  } catch (e) {
    showToast(e.message, "error");
  }
};

async function toggleEstadoAlumno(id, estadoActual) {
  const nuevo = estadoActual === "activo" ? "suspendido" : "activo";
  if (!confirm(`¿Confirmas cambiar estado a ${nuevo}?`)) return;

  try {
    await api(`/api/admin/alumnos/${id}/toggle`, {
      method: "PUT",
    });
    showToast("Estado actualizado ✔");
    loadAlumnos();
  } catch (e) {
    showToast(e.message, "error");
  }
}

// =====================================================
//  BUSCAR ALUMNO
// =====================================================
document.getElementById("btnBuscarAlumno").onclick = async () => {
  const q = document.getElementById("buscarAlumno").value.trim();
  if (!q) return loadAlumnos();

  const tb = document.querySelector("#tblAlumnos tbody");
  tb.innerHTML = `<tr><td colspan="6">Buscando...</td></tr>`;

  try {
    const data = await api(`/api/admin/alumnos?q=${encodeURIComponent(q)}`);
    tb.innerHTML = "";

    if (!data.length) {
      tb.innerHTML = `<tr><td colspan="6">Sin resultados.</td></tr>`;
      return;
    }

    data.forEach((a) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${a.matricula}</td>
        <td>${a.nombre} ${a.apellidos || ""}</td>
        <td>${a.correo_institucional || ""}</td>
        <td>${a.numero || "-"}</td>
        <td>
          <span class="pill ${a.estado === "activo" ? "pill-green" : "pill-red"}">
            ${a.estado}
          </span>
        </td>
        <td>
          <button class="btn btn-sm" data-action="edit">Editar</button>
          <button class="btn ghost btn-sm" data-action="toggle">
            ${a.estado === "activo" ? "Suspender" : "Activar"}
          </button>
        </td>
      `;
      tb.appendChild(tr);

      tr.querySelector("[data-action='edit']").onclick = () => abrirEditarAlumno(a);
      tr.querySelector("[data-action='toggle']").onclick = () =>
        toggleEstadoAlumno(a.id, a.estado);
    });
  } catch (e) {
    tb.innerHTML = `<tr><td colspan="6">${e.message}</td></tr>`;
  }
};

// =====================================================
//  TOAST
// =====================================================
function showToast(msg, type = "ok") {
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  t.textContent = msg;

  t.style.position = "fixed";
  t.style.bottom = "16px";
  t.style.right = "16px";
  t.style.padding = "10px 14px";
  t.style.borderRadius = "10px";
  t.style.background = type === "error" ? "#b91c1c" : "#16a34a";
  t.style.color = "#fff";
  t.style.zIndex = "2000";
  t.style.opacity = "0";
  t.style.transition = "opacity .2s";

  document.body.appendChild(t);
  requestAnimationFrame(() => (t.style.opacity = "1"));

  setTimeout(() => {
    t.style.opacity = "0";
    setTimeout(() => t.remove(), 250);
  }, 2600);
}

// =====================================================
//  INICIAL
// =====================================================
loadPendientes();
loadLibrosAdmin();
loadCategorias();
initReportes(); // 🔥 inicializar filtros de reportes

document.getElementById("logoutBtn").onclick = () => {
  clearSession();
  location.href = "index.html";
};
