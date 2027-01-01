'use strict';

const AVISO = 'Solo para uso en laboratorio e investigación. No es consejo médico.';

class ErrorDatos extends Error {}

function fallar(msg) { throw new ErrorDatos(msg); }

function numero(v, campo, min, max) {
  if (v === null || v === undefined || v === '' || (typeof v !== 'number' && typeof v !== 'string') || (typeof v === 'string' && v.trim() === '')) {
    fallar(campo + ': ingrese un número válido.');
  }
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) fallar(campo + ': debe estar entre ' + min + ' y ' + max + '.');
  return n;
}

function fecha(v, campo) {
  if (typeof v !== 'string') fallar(campo + ': use una fecha ISO 8601 con zona horaria.');
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.exec(v);
  if (!m) fallar(campo + ': use una fecha ISO 8601 con zona horaria, por ejemplo 2026-12-31T08:00:00-05:00.');
  const [y, mo, d, h, mi, s] = m.slice(1, 7).map(x => Number(x || 0));
  const check = new Date(Date.UTC(y, mo - 1, d));
  const t = Date.parse(v);
  if (!Number.isFinite(t) || check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d || h > 23 || mi > 59 || s > 59) {
    fallar(campo + ': la fecha no existe.');
  }
  return t;
}

function texto(v, campo, max = 120, obligatorio = false) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') fallar(campo + ': debe ser texto.');
  const s = v.trim();
  if (obligatorio && !s) fallar(campo + ': es obligatorio.');
  if (s.length > max) fallar(campo + ': máximo ' + max + ' caracteres.');
  return s;
}

const red = (n, d = 2) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;

function validarLecturas(lecturas) {
  if (!Array.isArray(lecturas)) fallar('lecturas: debe ser una lista.');
  if (lecturas.length > 2000) fallar('lecturas: máximo 2000 registros.');
  return lecturas.map((l, i) => {
    if (!l || typeof l !== 'object' || Array.isArray(l)) fallar('Lectura ' + (i + 1) + ': formato inválido.');
    return {
      ms: fecha(l.fecha, 'Lectura ' + (i + 1)),
      temperaturaC: numero(l.temperaturaC, 'Temperatura de la lectura ' + (i + 1), -100, 100),
      nota: texto(l.nota, 'Nota de la lectura ' + (i + 1), 300),
      responsable: texto(l.responsable, 'Responsable de la lectura ' + (i + 1)),
    };
  }).sort((a, b) => a.ms - b.ms);
}

function analizarTemperatura(datos) {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) fallar('Se requiere un objeto JSON.');
  const minimoC = datos.minimoC === undefined ? 2 : numero(datos.minimoC, 'Temperatura mínima', -100, 100);
  const maximoC = datos.maximoC === undefined ? 8 : numero(datos.maximoC, 'Temperatura máxima', -100, 100);
  if (minimoC >= maximoC) fallar('La temperatura mínima debe ser menor que la máxima.');
  const intervaloMaximoHoras = datos.intervaloMaximoHoras === undefined ? 12 : numero(datos.intervaloMaximoHoras, 'Intervalo máximo', 0.1, 720);
  const lecturas = validarLecturas(datos.lecturas);
  for (let i = 1; i < lecturas.length; i++) {
    if (lecturas[i].ms === lecturas[i - 1].ms) fallar('Hay dos lecturas con la misma fecha y hora.');
  }

  let suma = 0, minutosFuera = 0, gradosHora = 0;
  const excursiones = [];
  const huecos = [];
  let actual = null;

  const salida = lecturas.map((l, i) => {
    const estado = l.temperaturaC < minimoC ? 'baja' : l.temperaturaC > maximoC ? 'alta' : 'normal';
    const desvio = estado === 'baja' ? minimoC - l.temperaturaC : estado === 'alta' ? l.temperaturaC - maximoC : 0;
    suma += l.temperaturaC;
    if (estado !== 'normal') {
      if (!actual || actual.tipo !== estado) {
        if (actual) excursiones.push(actual);
        actual = { tipo: estado, inicio: new Date(l.ms).toISOString(), fin: null, minutosEstimados: 0, maximoDesvioC: 0, lecturas: 0 };
      }
      actual.lecturas++;
      actual.maximoDesvioC = Math.max(actual.maximoDesvioC, desvio);
    } else if (actual) {
      actual.fin = new Date(l.ms).toISOString();
      excursiones.push(actual);
      actual = null;
    }

    const sig = lecturas[i + 1];
    if (sig) {
      const horas = (sig.ms - l.ms) / 3600000;
      if (horas > intervaloMaximoHoras) {
        huecos.push({ inicio: new Date(l.ms).toISOString(), fin: new Date(sig.ms).toISOString(), horas: red(horas) });
        if (actual) {
          excursiones.push(actual);
          actual = null;
        }
      } else if (estado !== 'normal') {
        minutosFuera += horas * 60;
        gradosHora += desvio * horas;
        actual.minutosEstimados += horas * 60;
      }
    }
    return {
      fecha: new Date(l.ms).toISOString(),
      temperaturaC: l.temperaturaC,
      estado,
      desvioC: red(desvio),
      nota: l.nota,
      responsable: l.responsable,
    };
  });
  if (actual) excursiones.push(actual);

  const temps = lecturas.map(l => l.temperaturaC);
  let tcm = null;
  if (temps.length) {
    // Temperatura cinética media, con energía de activación / R = 10000 K.
    const k = 10000;
    const prom = temps.reduce((a, t) => a + Math.exp(-k / (t + 273.15)), 0) / temps.length;
    tcm = red(-k / Math.log(prom) - 273.15);
  }
  const fuera = salida.filter(l => l.estado !== 'normal').length;
  return {
    minimoC,
    maximoC,
    totalLecturas: salida.length,
    lecturasFueraDeRango: fuera,
    minimoRegistradoC: temps.length ? Math.min(...temps) : null,
    maximoRegistradoC: temps.length ? Math.max(...temps) : null,
    promedioC: temps.length ? red(suma / temps.length) : null,
    temperaturaCineticaMediaC: tcm,
    minutosFueraDeRangoEstimados: red(minutosFuera),
    gradosHoraFueraDeRango: red(gradosHora),
    estado: !salida.length ? 'sin_datos' : fuera ? 'con_excursiones' : 'en_rango',
    excursiones: excursiones.map(e => ({ ...e, minutosEstimados: red(e.minutosEstimados), maximoDesvioC: red(e.maximoDesvioC) })),
    huecos,
    lecturas: salida,
    notaCalculo: 'La duración se estima manteniendo cada lectura hasta la siguiente. No se extrapolan los intervalos sin registros ni el tiempo posterior a la última lectura.',
    aviso: AVISO,
  };
}

function analizarSoluciones(datos) {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) fallar('Se requiere un objeto JSON.');
  if (!Array.isArray(datos.soluciones)) fallar('soluciones: debe ser una lista.');
  if (datos.soluciones.length > 500) fallar('soluciones: máximo 500 registros.');
  const ahora = datos.ahora === undefined ? Date.now() : fecha(datos.ahora, 'ahora');
  const soluciones = datos.soluciones.map((s, i) => {
    if (!s || typeof s !== 'object' || Array.isArray(s)) fallar('Solución ' + (i + 1) + ': formato inválido.');
    const nombre = texto(s.nombre, 'Nombre de la solución', 120, true);
    const lote = texto(s.lote, 'Lote');
    const ubicacion = texto(s.ubicacion, 'Ubicación');
    const prep = fecha(s.fechaPreparacion, 'Fecha de preparación');
    const dias = numero(s.diasConservacion, 'Días de conservación', 0.01, 3650);
    const limite = prep + Math.round(dias * 86400000);
    const restanteHoras = (limite - ahora) / 3600000;
    let estado = 'vigente';
    if (prep > ahora) estado = 'futura';
    else if (limite <= ahora) estado = 'vencida';
    else if (restanteHoras <= 72) estado = 'proxima_a_vencer';
    return {
      nombre, lote, ubicacion,
      fechaPreparacion: new Date(prep).toISOString(),
      diasConservacion: dias,
      fechaLimite: new Date(limite).toISOString(),
      horasRestantes: red(restanteHoras),
      diasRestantes: red(restanteHoras / 24),
      porcentajeConsumido: red(Math.max(0, Math.min(100, (ahora - prep) / (limite - prep) * 100)), 1),
      estado,
    };
  }).sort((a, b) => Date.parse(a.fechaLimite) - Date.parse(b.fechaLimite));
  return { ahora: new Date(ahora).toISOString(), soluciones, aviso: AVISO };
}

module.exports = { AVISO, ErrorDatos, analizarTemperatura, analizarSoluciones };
