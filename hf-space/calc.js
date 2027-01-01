export const AVISO_LABORATORIO = "Solo para uso en laboratorio e investigación. No es consejo médico.";

function validarPositivo(valor, nombre) {
  if (typeof valor !== "number" || !Number.isFinite(valor) || valor <= 0) {
    throw new RangeError(nombre + " debe ser un número positivo.");
  }
}

function red(n, d = 4) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

export function calcularReconstitucion({ masaMg, volumenMl, pesoMolecularDa, alicuotaUg }) {
  validarPositivo(masaMg, "La masa (mg)");
  validarPositivo(volumenMl, "El volumen de diluyente (mL)");

  const mgPorMl = masaMg / volumenMl;
  const ugPorMl = mgPorMl * 1000;

  const out = {
    masaMg: red(masaMg, 4),
    volumenMl: red(volumenMl, 4),
    concentracionMgPorMl: red(mgPorMl, 4),
    concentracionUgPorMl: red(ugPorMl, 2),
    ugPor001Ml: red(ugPorMl * 0.01, 2),
    ugPor010Ml: red(ugPorMl * 0.1, 2),
    tablaVolumenes: [0.01, 0.05, 0.1, 0.25, 0.5, 1.0].map((v) => ({
      ml: v,
      ul: Math.round(v * 1000),
      ug: red(ugPorMl * v, 2),
      mg: red(mgPorMl * v, 4),
    })),
    aviso: AVISO_LABORATORIO,
  };

  if (pesoMolecularDa !== undefined && pesoMolecularDa !== null && pesoMolecularDa !== "") {
    const mw = Number(pesoMolecularDa);
    validarPositivo(mw, "El peso molecular (Da)");
    const molaridadM = (masaMg / 1000) / mw / (volumenMl / 1000);
    out.molaridadMm = red(molaridadM * 1000, 4);
    out.molaridadUm = red(molaridadM * 1e6, 2);
  }

  if (alicuotaUg !== undefined && alicuotaUg !== null && alicuotaUg !== "") {
    const aq = Number(alicuotaUg);
    validarPositivo(aq, "La alícuota de referencia (µg)");
    const volMl = aq / ugPorMl;
    out.alicuota = {
      objetivoUg: red(aq, 2),
      volumenMl: red(volMl, 4),
      volumenUl: red(volMl * 1000, 2),
      alicuotasPorVial: Math.floor((masaMg * 1000) / aq),
    };
  }

  return out;
}

export function calcularDilucion({ c1, c2, v2Ml }) {
  validarPositivo(c1, "La concentración madre C1");
  validarPositivo(c2, "La concentración objetivo C2");
  validarPositivo(v2Ml, "El volumen final V2 (mL)");
  if (c2 > c1) {
    throw new RangeError("La concentración objetivo C2 no puede superar a C1.");
  }
  const v1Ml = (c2 * v2Ml) / c1;
  return {
    c1: red(c1, 4),
    c2: red(c2, 4),
    v2Ml: red(v2Ml, 4),
    v1Ml: red(v1Ml, 4),
    v1Ul: red(v1Ml * 1000, 2),
    diluyenteMl: red(v2Ml - v1Ml, 4),
    factorDilucion: red(c1 / c2, 4),
    aviso: AVISO_LABORATORIO,
  };
}
