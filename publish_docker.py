
import json, os, subprocess, sys, time, urllib.request, urllib.error
from pathlib import Path

name = "registro-cadena-frio-lab"
d = Path("/workspace/softrank/peptidospty") / name
api = "https://hub.docker.com/v2/repositories/iamnazzal/" + name + "/"

try:
    with urllib.request.urlopen(api, timeout=20) as r:
        print("Repository already exists; stopping to avoid overwriting.")
        sys.exit(1)
except urllib.error.HTTPError as e:
    if e.code != 404:
        raise

env = dict(os.environ)
env["DOCKERHUB_USER"] = "iamnazzal"
labels = {
 "org.opencontainers.image.title": "Registro de Cadena de Frío de Laboratorio",
 "org.opencontainers.image.description": "Registro de temperatura de laboratorio 2–8 °C con alertas de desviación y plazos de conservación",
 "org.opencontainers.image.url": "https://www.peptidospty.com/",
 "org.opencontainers.image.licenses": "MIT",
 "org.opencontainers.image.version": "1.0.0",
}
cmd = [
 "/workspace/softrank/tools/ocipush/ocipush",
 "-base", "node:22-alpine",
 "-dir", str(d),
 "-dest", "iamnazzal/" + name,
 "-tags", "1.0.0,latest",
 "-cmd", "node /app/server.js",
 "-user", "node",
 "-port", "8080/tcp",
 "-env", "NODE_ENV=production;PORT=8080",
 "-health", "wget -q -O /dev/null http://127.0.0.1:8080/api/salud || exit 1",
 "-labels", ";".join(k+"="+v for k,v in labels.items()),
]
p = subprocess.run(cmd, env=env, text=True, capture_output=True, timeout=300)
print(p.stdout)
if p.returncode:
    print(p.stderr[-2000:])
    sys.exit(p.returncode)

def req(url, data, method="POST", token=None):
    h = {"Content-Type":"application/json"}
    if token: h["Authorization"] = "JWT " + token
    r = urllib.request.Request(url, data=json.dumps(data).encode(), headers=h, method=method)
    with urllib.request.urlopen(r, timeout=30) as resp:
        return resp.status, resp.read()

_, body = req("https://hub.docker.com/v2/users/login/", {"username":"iamnazzal","password":os.environ["DOCKERHUB_TOKEN"]})
jwt = json.loads(body)["token"]
readme = (d/"README.md").read_text(encoding="utf-8")
status, _ = req(api, {
 "description":"Registro de cadena de frío de laboratorio 2–8 °C con interfaz web y API JSON",
 "full_description":readme
}, "PATCH", jwt)
print("README PATCH:", status)
