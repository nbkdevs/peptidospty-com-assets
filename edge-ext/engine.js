export const AVISO_LABORATORIO = "Solo para uso en laboratorio e investigación. No es consejo médico.";

const TABLA = {
  A: [71.0779, 71.03711, 3, 5, 1, 1, 0, 1.8],
  R: [156.1857, 156.10111, 6, 12, 4, 1, 0, -4.5],
  N: [114.1026, 114.04293, 4, 6, 2, 2, 0, -3.5],
  D: [115.0874, 115.02694, 4, 5, 1, 3, 0, -3.5],
  C: [103.1429, 103.00919, 3, 5, 1, 1, 1, 2.5],
  E: [129.1140, 129.04259, 5, 7, 1, 3, 0, -3.5],
  Q: [128.1292, 128.05858, 5, 8, 2, 2, 0, -3.5],
  G: [57.0513, 57.02146, 2, 3, 1, 1, 0, -0.4],
  H: [137.1393, 137.05891, 6, 7, 3, 1, 0, -3.2],
  I: [113.1576, 113.08406, 6, 11, 1, 1, 0, 4.5],
  L: [113.1576, 113.08406, 6, 11, 1, 1, 0, 3.8],
  K: [128.1723, 128.09496, 6, 12, 2, 1, 0, -3.9],
  M: [131.1961, 131.04049, 5, 9, 1, 1, 1, 1.9],
  F: [147.1739, 147.06841, 9, 9, 1, 1, 0, 2.8],
  P: [97.1152, 97.05276, 5, 7, 1, 1, 0, -1.6],
  S: [87.0773, 87.03203, 3, 5, 1, 2, 0, -0.8],
  T: [101.1039, 101.04768, 4, 7, 1, 2, 0, -0.7],
  W: [186.2099, 186.07931, 11, 10, 2, 1, 0, -0.9],
  Y: [163.1733, 163.06333, 9, 9, 1, 2, 0, -1.3],
  V: [99.1311, 99.06841, 5, 9, 1, 1, 0, 4.2],
};

export function cargaNetaAPh(seq, ph) {
  let pos = 1 / (1 + 10 ** (ph - 9.69));
  let neg = 1 / (1 + 10 ** (2.34 - ph));
  for (const ch of seq) {
    if (ch === "K") pos += 1 / (1 + 10 ** (ph - 10.54));
    else if (ch === "R") pos += 1 / (1 + 10 ** (ph - 12.48));
    else if (ch === "H") pos += 1 / (1 + 10 ** (ph - 6.04));
    else if (ch === "D") neg += 1 / (1 + 10 ** (3.9 - ph));
    else if (ch === "E") neg += 1 / (1 + 10 ** (4.07 - ph));
    else if (ch === "C") neg += 1 / (1 + 10 ** (8.37 - ph));
    else if (ch === "Y") neg += 1 / (1 + 10 ** (10.46 - ph));
  }
  return pos - neg;
}

export function analizarSecuencia(entrada, ph = 7.4) {
  const seq = String(entrada || "").replace(/[\s-]/g, "").toUpperCase();
  if (!seq) throw new Error("Ingrese una secuencia en código IUPAC de 1 letra.");
  if (!Number.isFinite(ph) || ph < 0 || ph > 14) throw new RangeError("El pH debe estar entre 0 y 14.");

  let avg = 18.01528, mono = 18.01056;
  let c = 0, h = 2, n = 0, o = 1, s = 0, kd = 0;
  let trp = 0, tyr = 0, cys = 0;

  for (const ch of seq) {
    const r = TABLA[ch];
    if (!r) throw new Error("Residuo no estándar encontrado: '" + ch + "'. Use los 20 aminoácidos IUPAC.");
    avg += r[0]; mono += r[1];
    c += r[2]; h += r[3]; n += r[4]; o += r[5]; s += r[6];
    kd += r[7];
    if (ch === "W") trp++;
    if (ch === "Y") tyr++;
    if (ch === "C") cys++;
  }

  let lo = 0, hi = 14;
  for (let i = 0; i < 48; i++) {
    const mid = (lo + hi) / 2;
    if (cargaNetaAPh(seq, mid) > 0) lo = mid; else hi = mid;
  }

  const pi = Math.round(((lo + hi) / 2) * 100) / 100;
  const carga = Math.round(cargaNetaAPh(seq, ph) * 100) / 100;
  const gravy = Math.round((kd / seq.length) * 1000) / 1000;
  const extRed = trp * 5500 + tyr * 1490;
  const extOx = extRed + Math.floor(cys / 2) * 125;
  const formula = s > 0 ? ("C" + c + "H" + h + "N" + n + "O" + o + "S" + s) : ("C" + c + "H" + h + "N" + n + "O" + o);
  const perfil = gravy > 0.2 ? "Hidrofóbico" : gravy < -0.2 ? "Hidrofílico" : "Equilibrado";

  return {
    secuencia: seq,
    longitud: seq.length,
    pesoPromedioDa: Math.round(avg * 100) / 100,
    pesoMonoisotopicoDa: Math.round(mono * 1000) / 1000,
    formula,
    puntoIsoelectrico: pi,
    cargaNeta: carga,
    phEvaluado: ph,
    gravy,
    perfilSolubilidad: perfil,
    extincion280Reducida: extRed,
    extincion280Oxidada: extOx,
    aviso: AVISO_LABORATORIO,
  };
}
