
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { crearServidor } = require('/workspace/softrank/peptidospty/registro-cadena-frio-lab/server.js');

let server, base;
test.before(async () => {
  server = crearServidor();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => new Promise(r => server.close(r)));

async function post(ruta, datos) {
  const r = await fetch(base + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
  return { status: r.status, body: await r.json() };
}
const l = (hora, temperaturaC) => ({ fecha: '2026-12-31T' + hora + ':00-05:00', temperaturaC });

test('sirve la interfaz y sus archivos', async () => {
  for (const p of ['/', '/app.js', '/styles.css', '/favicon.svg']) {
    const r = await fetch(base + p);
    assert.equal(r.status, 200, p);
  }
  const html = await (await fetch(base + '/')).text();
  assert.match(html, /Registro de Cadena de Frío/);
  assert.match(html, /Solo para uso en laboratorio e investigación/);
  assert.equal((await fetch(base + '/server.js')).status, 404);
  assert.equal((await fetch(base + '/api/salud')).status, 200);
});

test('detecta desviaciones y respeta límites inclusivos', async () => {
  const r = await post('/api/temperatura', { lecturas: [l('08:00',2), l('09:00',8), l('10:00',10), l('11:00',1), l('12:00',4)] });
  assert.equal(r.status, 200);
  assert.equal(r.body.lecturasFueraDeRango, 2);
  assert.equal(r.body.minutosFueraDeRangoEstimados, 120);
  assert.equal(r.body.gradosHoraFueraDeRango, 3);
  assert.deepEqual(r.body.excursiones.map(e => e.tipo), ['alta','baja']);
  assert.equal(r.body.excursiones[1].fin, '2026-12-31T17:00:00.000Z');
});

test('marca períodos sin registros', async () => {
  const r = await post('/api/temperatura', { intervaloMaximoHoras: 2, lecturas: [l('08:00',10), l('12:00',4)] });
  assert.equal(r.body.huecos.length, 1);
  assert.equal(r.body.minutosFueraDeRangoEstimados, 0);
  const c = await post('/api/temperatura', { lecturas: [l('08:00',5), l('09:00',5)] });
  assert.equal(c.body.temperaturaCineticaMediaC, 5);
  assert.equal(c.body.estado, 'en_rango');
});

test('calcula plazos de conservación', async () => {
  const r = await post('/api/soluciones', {
    ahora: '2026-12-31T08:00:00-05:00',
    soluciones: [
      { nombre:'A', fechaPreparacion:'2026-12-30T08:00:00-05:00', diasConservacion:14 },
      { nombre:'B', fechaPreparacion:'2026-12-29T08:00:00-05:00', diasConservacion:1 },
      { nombre:'C', fechaPreparacion:'2026-12-29T08:00:00-05:00', diasConservacion:3 },
    ],
  });
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.soluciones.map(s => s.estado), ['vencida','proxima_a_vencer','vigente']);
});

test('rechaza datos inválidos', async () => {
  assert.equal((await post('/api/temperatura', { minimoC:8, maximoC:2, lecturas:[] })).status, 400);
  assert.equal((await post('/api/temperatura', { lecturas:[l('08:00',null)] })).status, 400);
  assert.equal((await post('/api/temperatura', { lecturas:[l('08:00',4),l('08:00',5)] })).status, 400);
  assert.equal((await post('/api/temperatura', { lecturas:[{fecha:'2026-02-30T08:00:00Z',temperaturaC:4}] })).status, 400);
  const r = await fetch(base + '/api/temperatura', { method:'POST', headers:{'Content-Type':'application/json'}, body:'{' });
  assert.equal(r.status, 400);
  assert.equal((await fetch(base + '/api/temperatura')).status, 405);
});
