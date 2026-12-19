// Tests de Nutrición (objetivos, hidratación y antropometría) con datos ficticios.
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  aguaIdealMl, aguaPorTipo, calcularMacros, estadoOrina, estadoPeriodo, idControl, kcalObjetivo, leerDecimal, leerEntero,
  OBJETIVOS_POR_DEFECTO, seriesPorTemporada, sumarDias, sumarMesesFecha, totalAgua, ultimoCon, validarControl, validarObjetivos,
  variaciones, semanasDesde, medidosPorSemana, planPorSemana, pesanEnCasaPorSemana, distanciaObjetivoPorSemana,
  pesosRecientesEnCasa, inicioPorDefecto,
} from "../src/lib/nutricion.ts";

const c = (fecha, pesoKg, adiposaG = null, muscularG = null, origen = "consultorio", divisionId = "plantel") => ({
  id: idControl(origen, fecha), fecha, origen, pesoKg, adiposaG, muscularG, divisionId, temporada: Number(fecha.slice(0, 4)),
});

test("kcal objetivo: manual o MTB + G.A.F.", () => {
  assert.equal(kcalObjetivo({ mtb: 2150, gaf: 1350, kcal: null }), 3500);
  assert.equal(kcalObjetivo({ mtb: 2150, gaf: 1350, kcal: 3800 }), 3800);
  assert.equal(kcalObjetivo({ mtb: 2150, gaf: null, kcal: null }), null);
});

test("macros: hidratos y proteínas por g/kg, grasas el resto", () => {
  const [h, p, g] = calcularMacros(93.8, 3500, 5, 2);
  assert.deepEqual([h.g, p.g, g.g], [469, 188, 97]);
  assert.equal(h.pct + p.pct + g.pct, 100);
  assert.equal(g.gkg, 1);
  // si hidratos y proteínas superan las kcal, las grasas quedan en 0
  assert.equal(calcularMacros(90, 2000, 8, 3)[2].g, 0);
});

test("validar objetivos", () => {
  assert.equal(validarObjetivos({ ...OBJETIVOS_POR_DEFECTO, mtb: 2150, gaf: 1350 }), null);
  assert.match(validarObjetivos({ ...OBJETIVOS_POR_DEFECTO, protGkg: 5 }), /Proteínas/);
  assert.match(validarObjetivos({ ...OBJETIVOS_POR_DEFECTO, adiposaMinG: 18000, adiposaMaxG: 15000 }), /invertido/);
  assert.match(validarObjetivos({ ...OBJETIVOS_POR_DEFECTO, minerales: { hierro: 30000 } }), /Minerales/);
});

test("agua: ideal por kg + extra si entrena; totales y por tipo", () => {
  assert.equal(aguaIdealMl(93.8, 35, 700, false), 3300);
  assert.equal(aguaIdealMl(93.8, 35, 700, true), 4000);
  const rs = [
    { hora: "08:00", ml: 500, tipo: "Agua", momento: "Durante el día" },
    { hora: "10:00", ml: 250, tipo: "Mate / infusión", momento: "Durante el día" },
    { hora: "13:00", ml: 500, tipo: "Agua", momento: "Durante el día" },
  ];
  assert.equal(totalAgua(rs), 1250);
  assert.deepEqual(aguaPorTipo(rs), [{ tipo: "Agua", ml: 1000 }, { tipo: "Mate / infusión", ml: 250 }]);
});

test("orina: 1–3 bien, 4–5 justa, 6–8 deshidratado", () => {
  assert.equal(estadoOrina(2).nivel, "bien");
  assert.equal(estadoOrina(5).nivel, "justa");
  assert.equal(estadoOrina(7).nivel, "deshidratado");
  assert.equal(estadoOrina(null), null);
});

test("controles: validar, variaciones y último", () => {
  assert.equal(validarControl({ pesoKg: 93.5, adiposaG: 17600, muscularG: 48500, origen: "consultorio" }), null);
  assert.match(validarControl({ pesoKg: 250, adiposaG: null, muscularG: null, origen: "casa" }), /Peso/);
  assert.match(validarControl({ pesoKg: 93, adiposaG: 17000, muscularG: null, origen: "casa" }), /solo se cargan el peso y la estatura/);
  assert.equal(validarControl({ pesoKg: 93, adiposaG: null, muscularG: null, estaturaM: 1.86, origen: "casa" }), null);
  assert.match(validarControl({ pesoKg: 93, adiposaG: null, muscularG: null, estaturaM: 2.5, origen: "consultorio" }), /Estatura/);
  const cs = [c("2026-03-10", 98.4, 21800, 46200), c("2026-06-30", 95.8, 19400, 47300), c("2026-09-20", 94.6, null, null, "casa"), c("2026-10-20", 94.2, 17900, 48300)];
  assert.deepEqual(variaciones(cs, cs[3], "pesoKg"), { anterior: -0.4, inicio: -4.2 });
  assert.deepEqual(variaciones(cs, cs[3], "adiposaG"), { anterior: -1500, inicio: -3900 });
  assert.deepEqual(variaciones(cs, cs[0], "pesoKg"), { anterior: null, inicio: null });
  assert.equal(ultimoCon(cs, "pesoKg").fecha, "2026-10-20");
  assert.equal(ultimoCon([...cs, c("2026-11-28", 93.8, null, null, "casa")], "pesoKg").origen, "casa");
  assert.equal(ultimoCon(cs, "adiposaG", "consultorio").fecha, "2026-10-20");
});

test("cómo estaba, cómo venía, cómo está", () => {
  const cs = [c("2025-11-01", 99), c("2026-03-10", 98.4), c("2026-06-30", 95.8), c("2026-08-25", 95), c("2026-10-20", 94.2), c("2026-11-28", 93.8, null, null, "casa")];
  const e = estadoPeriodo(cs, 2026);
  assert.equal(e.inicio.fecha, "2026-03-10");
  assert.equal(e.venia.fecha, "2026-06-30");
  assert.equal(e.hoy.fecha, "2026-10-20");
  assert.deepEqual(estadoPeriodo([], 2026), { inicio: null, venia: null, hoy: null });
});

test("línea de tiempo: una serie por año con la división de ese año (sin los de casa)", () => {
  const cs = [
    c("2025-04-12", 74, 11200, 35000, "consultorio", "m19"), c("2025-10-05", 75.8, 11100, 36100, "consultorio", "m19"),
    c("2026-03-01", 76.4, 11000, 36300, "consultorio", "m22"), c("2026-09-01", 77.6, 10800, 37100, "consultorio", "m22"),
    c("2026-10-01", 78, null, null, "casa", "m22"),
  ];
  const s = seriesPorTemporada(cs, "pesoKg");
  assert.deepEqual(s.map((x) => [x.temporada, x.divisionId, x.puntos.length]), [[2025, "m19", 2], [2026, "m22", 2]]);
  assert.equal(s[0].puntos[0].mes, 4 + 11 / 31);
});

test("fechas y números", () => {
  assert.equal(sumarDias("2026-12-01", -1), "2026-11-30");
  assert.equal(sumarMesesFecha("2026-02-15", -3), "2025-11-15");
  assert.equal(leerDecimal("93,5"), 93.5);
  assert.equal(leerDecimal("abc"), null);
  assert.equal(leerEntero("17.900"), 17900);
  assert.equal(idControl("casa", "2026-12-04"), "casa-2026-12-04");
});

test("KPIs del Inicio: semanas desde el 1 de febrero", () => {
  assert.equal(inicioPorDefecto(2027), "2027-02-01");
  assert.deepEqual(semanasDesde("2027-02-01", "2027-02-20"), ["2027-02-01", "2027-02-08", "2027-02-15"]);
  assert.deepEqual(semanasDesde("2027-02-01", "2027-01-20"), []);
});

test("KPIs del Inicio: medidos acumulados, plan lineal y pesos en casa", () => {
  const semanas = ["2027-02-01", "2027-02-08", "2027-02-15"];
  const controles = {
    a: [{ f: "2027-02-03", kg: 90 }, { f: "2027-02-16", kg: 89 }],
    b: [{ f: "2027-02-10", kg: 80 }],
    c: [{ f: "2027-01-20", kg: 70 }], // antes del inicio: no cuenta
  };
  assert.deepEqual(medidosPorSemana(controles, "2027-02-01", semanas), [1, 2, 2]);
  assert.deepEqual(planPorSemana(28, "2027-02-01", "2027-02-29", semanas), [7, 14, 21]);
  assert.deepEqual(planPorSemana(10, "2027-02-01", null, semanas), [10, 10, 10]);
  const casa = { a: [{ f: "2027-02-02", kg: 90 }, { f: "2027-02-04", kg: 89.5 }], b: [{ f: "2027-02-15", kg: 80 }] };
  assert.deepEqual(pesanEnCasaPorSemana(casa, semanas), [1, 0, 1]);
});

test("KPIs del Inicio: distancia al peso objetivo (±1 kg, 1 a 3 kg, más de 3 kg)", () => {
  const k = {
    inicio: "2027-02-01",
    controles: { a: [{ f: "2027-02-03", kg: 94 }, { f: "2027-02-16", kg: 92.5 }], b: [{ f: "2027-02-10", kg: 80 }], c: [{ f: "2027-02-02", kg: 70 }] },
    objetivos: { a: 92, b: 82, c: 76, d: 60 }, // d sin controles: no cuenta
  };
  const [s1, s2, s3] = distanciaObjetivoPorSemana(k, ["2027-02-01", "2027-02-08", "2027-02-15"]);
  assert.deepEqual(s1, { en: 0, cerca: 1, lejos: 1, promedioKg: 4 });
  assert.deepEqual(s2, { en: 0, cerca: 2, lejos: 1, promedioKg: 3.3 });
  assert.deepEqual(s3, { en: 1, cerca: 1, lejos: 1, promedioKg: 2.8 });
});

test("alertas: último peso en casa de los últimos días, con el anterior", () => {
  const casa = { a: [{ f: "2027-02-10", kg: 90 }, { f: "2027-02-02", kg: 91 }], b: [{ f: "2027-01-01", kg: 80 }] };
  assert.deepEqual(pesosRecientesEnCasa(casa, "2027-02-05"), [{ jugadorId: "a", f: "2027-02-10", kg: 90, anteriorKg: 91 }]);
});

test("peso objetivo: de 30 a 200 kg o vacío", () => {
  assert.equal(validarObjetivos({ ...OBJETIVOS_POR_DEFECTO, pesoObjetivoKg: 92 }), null);
  assert.match(validarObjetivos({ ...OBJETIVOS_POR_DEFECTO, pesoObjetivoKg: 10 }), /Peso objetivo/);
});
