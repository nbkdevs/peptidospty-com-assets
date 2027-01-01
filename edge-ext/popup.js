import { analizarSecuencia, AVISO_LABORATORIO } from "./engine.js";

const seqEl = document.getElementById("seq");
const phEl = document.getElementById("ph");
const phValEl = document.getElementById("phVal");
const errEl = document.getElementById("err");
const resEl = document.getElementById("res");
const btnCopy = document.getElementById("btnCopy");

let lastReport = "";

function render() {
  const ph = Number(phEl.value);
  phValEl.textContent = "pH " + ph.toFixed(1);
  try {
    const r = analizarSecuencia(seqEl.value, ph);
    errEl.style.display = "none";
    resEl.innerHTML = [
      { k: "Peso promedio", v: r.pesoPromedioDa + " Da", accent: true },
      { k: "Monoisotópico", v: r.pesoMonoisotopicoDa + " Da", accent: true },
      { k: "Fórmula elemental", v: r.formula, wide: true },
      { k: "Punto isoeléctrico (pI)", v: String(r.puntoIsoelectrico) },
      { k: "Carga neta (pH " + ph.toFixed(1) + ")", v: (r.cargaNeta > 0 ? "+" : "") + r.cargaNeta },
      { k: "Índice GRAVY", v: r.gravy + " (" + r.perfilSolubilidad + ")", wide: true },
      { k: "Extinción 280 nm (M⁻¹cm⁻¹)", v: r.extincion280Reducida + " red. / " + r.extincion280Oxidada + " ox.", wide: true },
    ].map(c =>
      '<div class="card ' + (c.wide ? "wide" : "") + '"><div class="k">' + c.k + '</div><div class="v ' + (c.accent ? "accent" : "") + '">' + c.v + '</div></div>'
    ).join("");

    lastReport = "Secuencia: " + r.secuencia + " (" + r.longitud + " aa) | MW: " + r.pesoPromedioDa +
      " Da | Fórmula: " + r.formula + " | pI: " + r.puntoIsoelectrico +
      " | Carga (pH " + ph.toFixed(1) + "): " + r.cargaNeta + " | GRAVY: " + r.gravy + ". " + AVISO_LABORATORIO;
  } catch (e) {
    errEl.textContent = e.message;
    errEl.style.display = "block";
    resEl.innerHTML = "";
    lastReport = "";
  }
}

document.querySelectorAll(".chip").forEach((c) => {
  c.addEventListener("click", () => {
    seqEl.value = c.dataset.seq;
    render();
  });
});

seqEl.addEventListener("input", render);
phEl.addEventListener("input", render);

btnCopy.addEventListener("click", async () => {
  if (!lastReport) return;
  try {
    await navigator.clipboard.writeText(lastReport);
    btnCopy.textContent = "Resumen copiado";
    setTimeout(() => { btnCopy.textContent = "Copiar resumen de laboratorio"; }, 1800);
  } catch {
    btnCopy.textContent = "Listo para copiar";
  }
});

render();
