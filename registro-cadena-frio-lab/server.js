'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { AVISO, ErrorDatos, analizarTemperatura, analizarSoluciones } = require('./core.js');

const archivos = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'application/javascript; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
]);
const contenido = new Map();
for (const [ruta, [archivo, tipo]] of archivos) {
  contenido.set(ruta, { datos: fs.readFileSync(path.join(__dirname, archivo)), tipo });
}

const comunes = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'",
  'Cache-Control': 'no-store',
};

function json(res, codigo, datos) {
  res.writeHead(codigo, { ...comunes, 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(datos));
}

function crearServidor() {
  return http.createServer((req, res) => {
    let ruta;
    try { ruta = new URL(req.url, 'http://localhost').pathname; }
    catch { return json(res, 400, { error: 'Solicitud inválida.' }); }

    if (req.method === 'GET' || req.method === 'HEAD') {
      if (contenido.has(ruta)) {
        const a = contenido.get(ruta);
        res.writeHead(200, { ...comunes, 'Content-Type': a.tipo, 'Content-Length': a.datos.length });
        return res.end(req.method === 'HEAD' ? undefined : a.datos);
      }
      if (ruta === '/api/salud') return json(res, 200, { estado: 'ok', servicio: 'registro-cadena-frio-lab', version: '1.0.0', aviso: AVISO });
      if (ruta === '/api') return json(res, 200, {
        servicio: 'Registro de Cadena de Frío de Laboratorio',
        endpoints: { 'GET /api/salud': 'Estado del servicio', 'POST /api/temperatura': 'Analiza lecturas de temperatura', 'POST /api/soluciones': 'Calcula plazos de conservación' },
        aviso: AVISO,
      });
      if (ruta === '/api/temperatura' || ruta === '/api/soluciones') {
        res.setHeader('Allow', 'POST');
        return json(res, 405, { error: 'Use POST.' });
      }
      return json(res, 404, { error: 'No encontrado.' });
    }

    if (req.method === 'POST' && (ruta === '/api/temperatura' || ruta === '/api/soluciones')) {
      const tipo = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      if (tipo !== 'application/json') {
        req.resume();
        return json(res, 415, { error: 'Use Content-Type: application/json.' });
      }
      let tamano = 0;
      let excedido = false;
      const partes = [];
      req.on('data', chunk => {
        tamano += chunk.length;
        if (tamano > 1024 * 1024) {
          excedido = true;
          partes.length = 0;
          if (!res.headersSent) {
            res.writeHead(413, { ...comunes, 'Content-Type': 'application/json; charset=utf-8', Connection: 'close' });
            res.end(JSON.stringify({ error: 'La solicitud supera el límite de 1 MB.' }));
          }
        } else if (!excedido) partes.push(chunk);
      });
      req.on('end', () => {
        if (excedido) return;
        let datos;
        try { datos = JSON.parse(Buffer.concat(partes).toString('utf8')); }
        catch { return json(res, 400, { error: 'El cuerpo no contiene JSON válido.' }); }
        try {
          const resultado = ruta === '/api/temperatura' ? analizarTemperatura(datos) : analizarSoluciones(datos);
          json(res, 200, resultado);
        } catch (e) {
          if (e instanceof ErrorDatos) return json(res, 400, { error: e.message });
          console.error(e);
          json(res, 500, { error: 'Error interno del servidor.' });
        }
      });
      req.on('error', () => { if (!res.headersSent) json(res, 400, { error: 'No se pudo leer la solicitud.' }); });
      return;
    }
    req.resume();
    json(res, 404, { error: 'No encontrado.' });
  });
}

if (require.main === module) {
  const puerto = Number(process.env.PORT || 8080);
  const host = process.env.HOST || '0.0.0.0';
  const servidor = crearServidor();
  servidor.listen(puerto, host, () => console.log('Registro de cadena de frío disponible en http://' + host + ':' + puerto));
  for (const senal of ['SIGTERM', 'SIGINT']) process.on(senal, () => servidor.close(() => process.exit(0)));
}

module.exports = { crearServidor };
