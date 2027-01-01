
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const dir = process.argv[2] || '/workspace/softrank/peptidospty/registro-cadena-frio-lab';
const port = Number(process.argv[3] || 18080);
const debug = 19222;
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'frio-chrome-'));
const server = spawn(process.execPath, [path.join(dir, 'server.js')], { env:{...process.env, PORT:String(port), HOST:'127.0.0.1'}, stdio:'inherit' });
let chrome;
const sleep = ms => new Promise(r=>setTimeout(r,ms));

(async()=>{
 let ws;
 try {
  for(let i=0;i<50;i++){try{await fetch('http://127.0.0.1:'+port+'/api/salud');break;}catch{await sleep(100);}}
  chrome=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars','--remote-debugging-port='+debug,'--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
  let targets;
  for(let i=0;i<50;i++){try{targets=await(await fetch('http://127.0.0.1:'+debug+'/json')).json();break;}catch{await sleep(100);}}
  const page=targets.find(t=>t.type==='page');
  ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let n=0;const pending=new Map();const errors=[];
  ws.onmessage=e=>{
   const m=JSON.parse(e.data);
   if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.j(new Error(JSON.stringify(m.error))):p.r(m.result);}
   if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
   if(m.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true});
  };
  function send(method,params={}){return new Promise((r,j)=>{const id=++n;pending.set(id,{r,j});ws.send(JSON.stringify({id,method,params}));});}
  async function ev(expression){const x=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(x.exceptionDetails)throw new Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value;}
  await send('Runtime.enable');await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:1400,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:'http://127.0.0.1:'+port+'/'});
  await sleep(1200);
  assert.equal(await ev("document.getElementById('estadoServicio').textContent"),'Servicio local activo');

  await ev("document.getElementById('temperaturaC').value='4.3';document.getElementById('formLectura').requestSubmit();");
  await sleep(400);
  assert.equal(await ev("document.querySelectorAll('#tablaLecturas .badge').length"),1);

  await ev("document.getElementById('csvTexto').value=document.getElementById('csvPlantilla').textContent;document.getElementById('csvTexto').value='fecha,temperaturaC,responsable,nota\\n2025-01-01T08:00:00-05:00,3.2,AB,\"prueba, con coma\"';document.getElementById('importarCsv').click();");
  await sleep(400);
  assert.equal(await ev("document.querySelectorAll('#tablaLecturas .badge').length"),2);

  await ev("document.getElementById('solNombre').value='<b>Solución</b>';document.getElementById('solDias').value='2';document.getElementById('formSolucion').requestSubmit();");
  await sleep(400);
  assert.equal(await ev("document.querySelector('#tablaSoluciones td').textContent"),'<b>Solución</b>');
  assert.equal(await ev("document.querySelectorAll('#tablaSoluciones b').length"),0);

  await ev("document.getElementById('ejemplo').click()");
  await sleep(600);
  assert.equal(await ev("document.getElementById('filtro').value"),'Equipo de ejemplo');
  assert.equal(await ev("document.querySelectorAll('#tablaLecturas .badge').length"),10);
  assert.equal(await ev("document.querySelectorAll('#grafico svg circle').length"),10);
  assert.equal(await ev("document.getElementById('error').hidden"),true);

  let shot=await send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync('/workspace/softrank/peptidospty/frio-desktop.png',Buffer.from(shot.data,'base64'));

  await ev("document.querySelector('[data-panel=soluciones]').click()");
  await sleep(200);
  assert.equal(await ev("document.querySelectorAll('#tablaSoluciones .badge').length"),3);

  await send('Page.reload');await sleep(1000);
  assert.equal(await ev("document.querySelectorAll('#tablaLecturas .badge').length"),10);
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await sleep(200);
  const overflow=await ev("document.documentElement.scrollWidth > window.innerWidth");
  assert.equal(overflow,false,'mobile horizontal overflow');
  assert.deepEqual(errors,[]);
  console.log('Browser test passed: add reading, CSV import, solutions, XSS escaping, example chart, reload persistence, mobile width.');
 } finally {
  try{ws&&ws.close();}catch{}
  if(chrome)chrome.kill('SIGTERM');
  server.kill('SIGTERM');
  await sleep(200);
  fs.rmSync(profile,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
