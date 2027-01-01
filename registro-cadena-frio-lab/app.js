'use strict';

const $ = id => document.getElementById(id);
const CLAVE = 'registro-cadena-frio-lab-v1';
const inicial = () => ({
  version: 1,
  seleccionado: 'Refrigerador principal',
  equipos: [{ nombre: 'Refrigerador principal', minimoC: 2, maximoC: 8, intervaloMaximoHoras: 12, lecturas: [] }],
  soluciones: [],
});
let estado = inicial();
let secuenciaRender = 0;
let temporizador;

function localAhora(ms = Date.now()) {
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}
function isoLocal(valor, campo = 'Fecha') {
  const d = new Date(valor);
  if (!valor || !Number.isFinite(d.getTime())) throw new Error(campo + ': ingrese una fecha válida.');
  // Drop seconds so the minute-based form avoids duplicates that are hard to see.
  d.setSeconds(0, 0);
  return d.toISOString();
}
function formatoFecha(v) {
  if (!v) return '—';
  return new Date(v).toLocaleString('es-PA', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
}
function id() {
  return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
}
function mostrarError(e) {
  $('error').textContent = e && e.message ? e.message : String(e);
  $('error').hidden = false;
}
function notificar(msg) {
  $('error').hidden = true;
  $('mensaje').textContent = msg;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => { $('mensaje').textContent = ''; }, 3500);
}
function accion(fn) {
  return async ev => {
    if (ev && ev.type === 'submit') ev.preventDefault();
    try { $('error').hidden = true; await fn(ev); }
    catch (e) { mostrarError(e); }
  };
}
async function api(ruta, datos) {
  const opciones = datos === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(datos),
  };
  let r;
  try { r = await fetch(ruta, opciones); }
  catch { throw new Error('No se pudo conectar con el servidor local.'); }
  const cuerpo = await r.json();
  if (!r.ok) throw new Error(cuerpo.error || 'Error del servidor.');
  return cuerpo;
}
function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(estado)); }
  catch { throw new Error('No fue posible guardar en este navegador. Descargue un respaldo JSON.'); }
}
function equipo(nombre = estado.seleccionado) {
  return estado.equipos.find(e => e.nombre === nombre);
}
function asegurarEquipo(e) {
  if (!e || typeof e.nombre !== 'string' || !e.nombre.trim()) throw new Error('Respaldo inválido: equipo sin nombre.');
  return e;
}
async function analizarEquipo(e) {
  return api('/api/temperatura', {
    minimoC: e.minimoC,
    maximoC: e.maximoC,
    intervaloMaximoHoras: e.intervaloMaximoHoras,
    lecturas: e.lecturas,
  });
}
function el(tag, texto, clase) {
  const n = document.createElement(tag);
  if (texto !== undefined && texto !== null) n.textContent = String(texto);
  if (clase) n.className = clase;
  return n;
}
function fmt(v, unidad = '') {
  return v === null || v === undefined ? '—' : v.toLocaleString('es-PA', { maximumFractionDigits: 2 }) + unidad;
}
function duracion(min) {
  if (min < 60) return fmt(min, ' min');
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h + ' h' + (m ? ' ' + m + ' min' : '');
}
function filaVacia(tbody, cols, texto) {
  const tr = el('tr');
  const td = el('td', texto, 'vacio');
  td.colSpan = cols;
  tr.append(td);
  tbody.append(tr);
}
function botonEliminar(etiqueta, fn) {
  const b = el('button', 'Eliminar', 'eliminar');
  b.type = 'button';
  b.setAttribute('aria-label', etiqueta);
  b.addEventListener('click', accion(async () => {
    if (!confirm('¿Eliminar este registro?')) return;
    await fn();
  }));
  return b;
}
async function aplicar(nuevo, mensaje) {
  const anterior = estado;
  estado = nuevo;
  try { guardar(); }
  catch (e) { estado = anterior; throw e; }
  await render();
  if (mensaje) notificar(mensaje);
}

function grafico(r) {
  const cont = $('grafico');
  cont.replaceChildren();
  if (!r.lecturas.length) {
    cont.append(el('div', 'Agregue una lectura o cargue datos de ejemplo para ver la gráfica.', 'vacio'));
    return;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 260');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Gráfica de temperatura en grados Celsius');
  function s(tag, attrs, texto) {
    const n = document.createElementNS(ns, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (texto !== undefined) n.textContent = texto;
    svg.append(n);
    return n;
  }
  const ls = r.lecturas;
  const tiempos = ls.map(l => Date.parse(l.fecha));
  let t0 = tiempos[0], t1 = tiempos[tiempos.length - 1];
  if (t0 === t1) { t0 -= 1800000; t1 += 1800000; }
  const bajo = Math.floor(Math.min(r.minimoC, ...ls.map(l => l.temperaturaC)) - 1);
  const alto = Math.ceil(Math.max(r.maximoC, ...ls.map(l => l.temperaturaC)) + 1);
  const x = t => 58 + (t - t0) / (t1 - t0) * 914;
  const y = t => 220 - (t - bajo) / (alto - bajo) * 200;
  s('rect', { x: 58, y: y(r.maximoC), width: 914, height: y(r.minimoC) - y(r.maximoC), fill: '#dcfce7', opacity: .75 });
  for (let i = 0; i <= 4; i++) {
    const v = bajo + (alto - bajo) * i / 4;
    s('line', { x1: 58, x2: 972, y1: y(v), y2: y(v), stroke: '#e2e8f0' });
    s('text', { x: 48, y: y(v) + 4, 'text-anchor': 'end', fill: '#64748b', 'font-size': 12 }, fmt(Math.round(v * 10) / 10));
  }
  const marcas = Math.min(5, ls.length);
  for (let i = 0; i < marcas; i++) {
    const t = marcas === 1 ? tiempos[0] : t0 + (t1 - t0) * i / (marcas - 1);
    const txt = new Date(t).toLocaleString('es-PA', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
    s('text', { x: x(t), y: 246, 'text-anchor': i === 0 && marcas > 1 ? 'start' : i === marcas - 1 && marcas > 1 ? 'end' : 'middle', fill: '#64748b', 'font-size': 12 }, txt);
  }
  for (let i = 1; i < ls.length; i++) {
    const hueco = r.huecos.some(h => h.inicio === ls[i - 1].fecha && h.fin === ls[i].fecha);
    const attrs = { x1: x(tiempos[i - 1]), y1: y(ls[i - 1].temperaturaC), x2: x(tiempos[i]), y2: y(ls[i].temperaturaC), stroke: hueco ? '#94a3b8' : '#0284c7', 'stroke-width': 2.5 };
    if (hueco) attrs['stroke-dasharray'] = '6 6';
    s('line', attrs);
  }
  ls.forEach((l, i) => {
    const c = s('circle', { cx: x(tiempos[i]), cy: y(l.temperaturaC), r: ls.length > 200 ? 2.5 : 5, fill: l.estado === 'normal' ? '#0f766e' : '#e11d48', stroke: '#fff', 'stroke-width': 1.5 });
    const title = document.createElementNS(ns, 'title');
    title.textContent = formatoFecha(l.fecha) + ': ' + l.temperaturaC + ' °C';
    c.append(title);
  });
  cont.append(svg);
}

const nombresEstado = {
  normal: 'En rango', alta: 'Sobre el máximo', baja: 'Bajo el mínimo',
  vigente: 'Vigente', vencida: 'Vencida', proxima_a_vencer: 'Por vencer', futura: 'Preparación futura',
};

async function render() {
  const turno = ++secuenciaRender;
  const e = equipo() || estado.equipos[0];
  const [r, sol] = await Promise.all([
    analizarEquipo(e),
    api('/api/soluciones', { soluciones: estado.soluciones }),
  ]);
  if (turno !== secuenciaRender) return;

  $('filtro').replaceChildren(...estado.equipos.map(q => {
    const o = el('option', q.nombre);
    o.value = q.nombre;
    return o;
  }));
  $('filtro').value = e.nombre;
  $('equipos').replaceChildren(...estado.equipos.map(q => {
    const o = document.createElement('option'); o.value = q.nombre; return o;
  }));
  $('minimoC').value = e.minimoC;
  $('maximoC').value = e.maximoC;
  $('intervalo').value = e.intervaloMaximoHoras;
  $('tituloEquipo').textContent = e.nombre + ' · rango ' + fmt(e.minimoC) + ' a ' + fmt(e.maximoC) + ' °C';
  $('destinoCsv').textContent = e.nombre;

  const ultima = r.lecturas[r.lecturas.length - 1];
  const stats = [
    ['Última lectura', ultima ? fmt(ultima.temperaturaC, ' °C') : '—'],
    ['Mínimo / máximo', r.totalLecturas ? fmt(r.minimoRegistradoC) + ' / ' + fmt(r.maximoRegistradoC, ' °C') : '—'],
    ['Lecturas fuera de rango', r.lecturasFueraDeRango + ' de ' + r.totalLecturas],
    ['Tiempo fuera estimado', duracion(r.minutosFueraDeRangoEstimados)],
    ['Temperatura cinética media', fmt(r.temperaturaCineticaMediaC, ' °C')],
  ];
  $('resumen').replaceChildren(...stats.map(([k, v]) => {
    const d = el('div', null, 'stat');
    d.append(el('div', k, 'k'), el('div', v, 'v'));
    return d;
  }));
  grafico(r);

  const alertas = [];
  for (const ex of r.excursiones) {
    alertas.push(el('div',
      (ex.tipo === 'alta' ? 'Temperatura alta' : 'Temperatura baja') + ' desde ' + formatoFecha(ex.inicio) +
      (ex.fin ? ' hasta ' + formatoFecha(ex.fin) : ' (sin lectura posterior dentro del rango)') +
      '. Desviación máxima: ' + fmt(ex.maximoDesvioC, ' °C') + '. Duración estimada: ' + duracion(ex.minutosEstimados) + '.',
      'alerta'));
  }
  for (const h of r.huecos) {
    alertas.push(el('div', 'Sin registros durante ' + fmt(h.horas, ' h') + ': ' + formatoFecha(h.inicio) + ' a ' + formatoFecha(h.fin) + '.', 'alerta hueco'));
  }
  if (r.totalLecturas && !alertas.length) alertas.push(el('div', 'Todas las lecturas registradas están dentro del rango configurado.', 'alerta bien'));
  $('alertas').replaceChildren(...alertas);

  const tb = $('tablaLecturas');
  tb.replaceChildren();
  for (const l of [...r.lecturas].reverse()) {
    const tr = el('tr');
    const st = el('td');
    st.append(el('span', nombresEstado[l.estado], 'badge ' + l.estado));
    const ac = el('td');
    ac.append(botonEliminar('Eliminar lectura de ' + formatoFecha(l.fecha), async () => {
      const n = structuredClone(estado);
      const q = n.equipos.find(q => q.nombre === e.nombre);
      q.lecturas = q.lecturas.filter(a => Date.parse(a.fecha) !== Date.parse(l.fecha));
      await aplicar(n, 'Lectura eliminada.');
    }));
    tr.append(el('td', formatoFecha(l.fecha)), el('td', fmt(l.temperaturaC, ' °C')), st,
      el('td', l.responsable || '—'), el('td', l.nota || '—'), ac);
    tb.append(tr);
  }
  if (!r.lecturas.length) filaVacia(tb, 6, 'Todavía no hay lecturas para este equipo.');

  const ts = $('tablaSoluciones');
  ts.replaceChildren();
  // Match each API result to one stored record by content, allowing identical entries.
  const disponibles = [...estado.soluciones];
  for (const q of sol.soluciones) {
    const idx = disponibles.findIndex(a =>
      a.nombre.trim() === q.nombre && (a.lote || '').trim() === q.lote &&
      (a.ubicacion || '').trim() === q.ubicacion &&
      Date.parse(a.fechaPreparacion) === Date.parse(q.fechaPreparacion) &&
      Number(a.diasConservacion) === q.diasConservacion);
    const guardado = idx >= 0 ? disponibles.splice(idx, 1)[0] : null;
    const tr = el('tr');
    const st = el('td');
    st.append(el('span', nombresEstado[q.estado], 'badge ' + q.estado));
    const ac = el('td');
    if (guardado) ac.append(botonEliminar('Eliminar solución ' + q.nombre, async () => {
      const n = structuredClone(estado);
      n.soluciones = n.soluciones.filter(a => a.id !== guardado.id);
      await aplicar(n, 'Solución eliminada.');
    }));
    const restante = q.horasRestantes <= 0
      ? 'Venció hace ' + duracion(-q.horasRestantes * 60)
      : fmt(q.diasRestantes, ' días');
    tr.append(el('td', q.nombre), el('td', [q.lote || '—', q.ubicacion || '—'].join(' / ')),
      el('td', formatoFecha(q.fechaLimite)), el('td', restante), st, ac);
    ts.append(tr);
  }
  if (!sol.soluciones.length) filaVacia(ts, 6, 'Todavía no hay soluciones registradas.');
}

function nuevoEquipo(nombre) {
  return { nombre, minimoC: 2, maximoC: 8, intervaloMaximoHoras: 12, lecturas: [] };
}
function obtenerOCrear(n, nombre) {
  nombre = nombre.trim();
  if (!nombre) throw new Error('Indique el equipo o la ubicación.');
  let e = n.equipos.find(q => q.nombre === nombre);
  if (!e) {
    if (n.equipos.length >= 100) throw new Error('Se alcanzó el máximo de 100 equipos.');
    e = nuevoEquipo(nombre);
    n.equipos.push(e);
  }
  return e;
}

$('formLectura').addEventListener('submit', accion(async () => {
  const n = structuredClone(estado);
  const e = obtenerOCrear(n, $('equipo').value);
  const valor = $('temperaturaC').value;
  if (valor.trim() === '') throw new Error('Ingrese la temperatura.');
  e.lecturas.push({
    fecha: isoLocal($('fechaLectura').value),
    temperaturaC: Number(valor),
    nota: $('nota').value.trim(),
    responsable: $('responsable').value.trim(),
  });
  await analizarEquipo(e);
  n.seleccionado = e.nombre;
  await aplicar(n, 'Lectura guardada.');
  $('temperaturaC').value = '';
  $('nota').value = '';
  $('fechaLectura').value = localAhora();
}));

$('filtro').addEventListener('change', accion(async () => {
  const n = structuredClone(estado);
  n.seleccionado = $('filtro').value;
  $('equipo').value = n.seleccionado;
  await aplicar(n);
}));

$('formRango').addEventListener('submit', accion(async () => {
  const n = structuredClone(estado);
  const e = n.equipos.find(q => q.nombre === n.seleccionado);
  for (const k of ['minimoC', 'maximoC', 'intervalo']) {
    if ($(k).value.trim() === '') throw new Error('Complete todos los valores del rango.');
  }
  e.minimoC = Number($('minimoC').value);
  e.maximoC = Number($('maximoC').value);
  e.intervaloMaximoHoras = Number($('intervalo').value);
  await analizarEquipo(e);
  await aplicar(n, 'Rango actualizado.');
}));

$('formSolucion').addEventListener('submit', accion(async () => {
  const n = structuredClone(estado);
  n.soluciones.push({
    id: id(),
    nombre: $('solNombre').value.trim(),
    lote: $('solLote').value.trim(),
    ubicacion: $('solUbicacion').value.trim(),
    fechaPreparacion: isoLocal($('solFecha').value),
    diasConservacion: $('solDias').value.trim() === '' ? null : Number($('solDias').value),
  });
  await api('/api/soluciones', { soluciones: n.soluciones });
  await aplicar(n, 'Solución guardada.');
  $('solNombre').value = '';
  $('solLote').value = '';
  $('solDias').value = '';
  $('solFecha').value = localAhora();
}));

$('ejemplo').addEventListener('click', accion(async () => {
  const n = structuredClone(estado);
  if (n.equipos.some(e => e.nombre === 'Equipo de ejemplo')) {
    n.seleccionado = 'Equipo de ejemplo';
    $('equipo').value = n.seleccionado;
    await aplicar(n, 'Se muestra el equipo de ejemplo.');
    return;
  }
  const e = obtenerOCrear(n, 'Equipo de ejemplo');
  const base = new Date(); base.setSeconds(0, 0);
  [4.2, 4.8, 5.1, 9.4, 8.7, 6.0, 4.6, 1.6, 3.8, 4.4].forEach((t, i, a) => {
    e.lecturas.push({
      fecha: new Date(base.getTime() - (a.length - 1 - i) * 2 * 3600000).toISOString(),
      temperaturaC: t,
      responsable: 'Ejemplo',
      nota: t > 8 ? 'Puerta abierta durante la recepción de materiales' : '',
    });
  });
  n.seleccionado = e.nombre;
  $('equipo').value = e.nombre;
  n.soluciones.push(
    { id: id(), nombre: 'Solución de ejemplo A', lote: 'EJ-001', ubicacion: e.nombre, fechaPreparacion: new Date(base.getTime() - 12 * 86400000).toISOString(), diasConservacion: 14 },
    { id: id(), nombre: 'Solución de ejemplo B', lote: 'EJ-002', ubicacion: e.nombre, fechaPreparacion: new Date(base.getTime() - 2 * 86400000).toISOString(), diasConservacion: 14 }
  );
  await aplicar(n, 'Datos de ejemplo cargados en un equipo separado.');
}));

function celdaCsv(v) {
  let s = v === null || v === undefined ? '' : String(v);
  // Evita que una hoja de cálculo interprete texto como fórmula.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
function descargar(nombre, contenido, tipo) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  const a = document.createElement('a');
  a.href = url; a.download = nombre;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('exportarCsv').addEventListener('click', accion(async () => {
  const e = equipo();
  const filas = [['fecha', 'temperaturaC', 'responsable', 'nota'].join(',')];
  for (const l of [...e.lecturas].sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha))) {
    filas.push([l.fecha, l.temperaturaC, l.responsable || '', l.nota || ''].map(celdaCsv).join(','));
  }
  descargar('lecturas-cadena-frio.csv', '\uFEFF' + filas.join('\r\n') + '\r\n', 'text/csv;charset=utf-8');
  notificar('Archivo CSV descargado.');
}));
$('descargar').addEventListener('click', accion(() => {
  descargar('respaldo-cadena-frio.json', JSON.stringify(estado, null, 2), 'application/json');
  notificar('Respaldo descargado.');
}));

async function leerArchivo(input) {
  const f = input.files && input.files[0];
  if (!f) return null;
  if (f.size > 5 * 1024 * 1024) throw new Error('El archivo supera el límite de 5 MB.');
  return await f.text();
}
$('restaurar').addEventListener('change', accion(async ev => {
  try {
    const txt = await leerArchivo(ev.target);
    if (txt === null) return;
    let n;
    try { n = JSON.parse(txt); } catch { throw new Error('El respaldo no contiene JSON válido.'); }
    if (!n || n.version !== 1 || !Array.isArray(n.equipos) || !n.equipos.length || n.equipos.length > 100 || !Array.isArray(n.soluciones)) {
      throw new Error('El archivo no es un respaldo compatible.');
    }
    const nombres = new Set();
    for (const e of n.equipos) {
      asegurarEquipo(e);
      if (e.nombre.length > 120 || e.nombre !== e.nombre.trim() || nombres.has(e.nombre)) throw new Error('Respaldo inválido: nombre de equipo duplicado o demasiado largo.');
      if (![e.minimoC, e.maximoC, e.intervaloMaximoHoras].every(v => typeof v === 'number')) throw new Error('Respaldo inválido: falta el rango de un equipo.');
      nombres.add(e.nombre);
      await analizarEquipo(e);
    }
    await api('/api/soluciones', { soluciones: n.soluciones });
    n = {
      version: 1,
      seleccionado: nombres.has(n.seleccionado) ? n.seleccionado : n.equipos[0].nombre,
      equipos: n.equipos.map(e => ({
        nombre: e.nombre, minimoC: e.minimoC, maximoC: e.maximoC, intervaloMaximoHoras: e.intervaloMaximoHoras,
        lecturas: e.lecturas.map(l => ({ fecha: l.fecha, temperaturaC: Number(l.temperaturaC), nota: l.nota || '', responsable: l.responsable || '' })),
      })),
      soluciones: n.soluciones.map(s => ({
        id: id(), nombre: s.nombre, lote: s.lote || '', ubicacion: s.ubicacion || '',
        fechaPreparacion: s.fechaPreparacion, diasConservacion: Number(s.diasConservacion),
      })),
    };
    if (!confirm('¿Reemplazar los registros actuales por los del respaldo?')) return;
    $('equipo').value = n.seleccionado;
    await aplicar(n, 'Respaldo restaurado.');
  } finally { ev.target.value = ''; }
}));

function leerCsv(txt) {
  txt = txt.replace(/^\uFEFF/, '');
  const filas = [];
  let fila = [], campo = '', comillas = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (comillas) {
      if (c === '"' && txt[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') {
      if (campo !== '') throw new Error('CSV inválido: comillas en una posición inesperada.');
      comillas = true;
    } else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && txt[i + 1] === '\n') i++;
      fila.push(campo);
      if (fila.some(v => v.trim() !== '')) filas.push(fila);
      fila = []; campo = '';
    } else campo += c;
  }
  if (comillas) throw new Error('CSV inválido: faltan comillas de cierre.');
  fila.push(campo);
  if (fila.some(v => v.trim() !== '')) filas.push(fila);
  if (filas.length < 2) throw new Error('Ingrese el encabezado y al menos una lectura CSV.');
  const cab = filas.shift().map(c => c.trim());
  const permitidas = ['fecha', 'temperaturaC', 'responsable', 'nota'];
  if (!cab.includes('fecha') || !cab.includes('temperaturaC') || cab.some(c => !permitidas.includes(c)) || new Set(cab).size !== cab.length) {
    throw new Error('Use el encabezado: fecha,temperaturaC,responsable,nota');
  }
  return filas.map((f, i) => {
    if (f.length !== cab.length) throw new Error('CSV inválido: la fila ' + (i + 2) + ' tiene un número incorrecto de columnas.');
    const o = Object.fromEntries(cab.map((c, j) => [c, f[j].trim()]));
    const t = o.temperaturaC;
    return {
      fecha: o.fecha,
      temperaturaC: t === '' ? null : Number(t),
      responsable: o.responsable || '',
      nota: o.nota || '',
    };
  });
}
$('csvArchivo').addEventListener('change', accion(async ev => {
  try {
    const txt = await leerArchivo(ev.target);
    if (txt !== null) $('csvTexto').value = txt;
  } finally { ev.target.value = ''; }
}));
$('importarCsv').addEventListener('click', accion(async () => {
  const lecturas = leerCsv($('csvTexto').value);
  const n = structuredClone(estado);
  const e = n.equipos.find(q => q.nombre === n.seleccionado);
  e.lecturas.push(...lecturas);
  await analizarEquipo(e);
  await aplicar(n, lecturas.length + ' lecturas importadas.');
  $('csvTexto').value = '';
}));
$('borrarTodo').addEventListener('click', accion(async () => {
  if (!confirm('¿Borrar todos los registros de este navegador?')) return;
  $('equipo').value = 'Refrigerador principal';
  await aplicar(inicial(), 'Registros eliminados.');
}));

document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('activa', t === b);
    t.setAttribute('aria-selected', t === b ? 'true' : 'false');
  });
  document.querySelectorAll('.panel').forEach(p => { p.hidden = p.id !== b.dataset.panel; });
}));

$('csvPlantilla').textContent = 'fecha,temperaturaC,responsable,nota\n2026-12-31T08:00:00-05:00,4.5,AB,"Control de la mañana"\n2026-12-31T10:00:00-05:00,8.6,AB,"Puerta abierta"';

(async () => {
  $('fechaLectura').value = localAhora();
  $('solFecha').value = localAhora();
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado) {
      const n = JSON.parse(guardado);
      if (n && n.version === 1 && Array.isArray(n.equipos) && n.equipos.length && Array.isArray(n.soluciones)) estado = n;
    }
    if (!equipo()) estado.seleccionado = estado.equipos[0].nombre;
    $('equipo').value = estado.seleccionado;
    await api('/api/salud');
    $('estadoServicio').textContent = 'Servicio local activo';
    await render();
  } catch (e) {
    $('estadoServicio').textContent = 'Revise el servicio';
    mostrarError(e);
  }
})();
