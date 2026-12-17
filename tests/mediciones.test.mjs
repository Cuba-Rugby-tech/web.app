// Tests del perfil mensual (peso y altura) con datos ficticios.
import assert from "node:assert/strict";
import { test } from "node:test";

import { anterior, cambioGrande, cambioPeso, cmAMetros, evolucion, leerNumero, mesDe, metrosACm, conControles, nombreMes, sumarMeses, validarMedicion } from "../src/lib/mediciones.ts";

test("meses", () => {
  assert.equal(mesDe("2026-12-04"), "2026-12");
  assert.equal(sumarMeses("2026-12", 1), "2027-01");
  assert.equal(sumarMeses("2026-01", -1), "2025-12");
  assert.equal(sumarMeses("2026-12", -11), "2026-01");
  assert.equal(nombreMes("2026-03"), "mar 2026");
});

test("leerNumero y validarMedicion", () => {
  assert.equal(leerNumero("92,5"), 92.5);
  assert.equal(leerNumero(""), null);
  assert.equal(leerNumero("9a"), null);
  assert.equal(validarMedicion(92.5, 185), null);
  assert.equal(validarMedicion(92.5, null), null);
  assert.match(validarMedicion(null, null), /peso o la altura/);
  assert.match(validarMedicion(250, null), /Peso/);
  assert.match(validarMedicion(80, 1.85), /Altura/); // en cm, no en metros
  assert.equal(cmAMetros(185), 1.85);
  assert.equal(metrosACm(1.88), 188);
});

test("cambio de peso y aviso", () => {
  assert.equal(cambioPeso(100, 95), 5.3);
  assert.equal(cambioPeso(100, null), null);
  assert.equal(cambioGrande(5.3), true);
  assert.equal(cambioGrande(-4), false);
});

const ms = [
  { mes: "2026-10", pesoKg: 90, estaturaM: 1.85 },
  { mes: "2026-11", pesoKg: null, estaturaM: 1.86 },
  { mes: "2026-12", pesoKg: 92, estaturaM: null },
];

test("anterior y evolución", () => {
  assert.equal(anterior(ms, "2026-12").mes, "2026-10"); // la de noviembre no tiene peso
  assert.equal(anterior(ms, "2026-10"), null);
  const e = evolucion(ms, "2026-12", 4);
  assert.deepEqual(e.map((x) => x.mes), ["2026-09", "2026-10", "2026-11", "2026-12"]);
  assert.deepEqual(e.map((x) => x.pesoKg), [null, 90, null, 92]);
});

test("conControles: el control de Nutrición pisa el mes y mantiene la estatura si no trae", () => {
  const ms = [
    { mes: "2026-10", pesoKg: 90, estaturaM: 1.85 },
    { mes: "2026-11", pesoKg: 91, estaturaM: 1.85 },
  ];
  const r = conControles(ms, [
    { fecha: "2026-11-20", pesoKg: 92, estaturaM: null },
    { fecha: "2026-11-05", pesoKg: 93, estaturaM: 1.86 },
    { fecha: "2026-12-03", pesoKg: 94 },
  ]).sort((a, b) => a.mes.localeCompare(b.mes));
  assert.deepEqual(r, [
    { mes: "2026-10", pesoKg: 90, estaturaM: 1.85 },
    { mes: "2026-11", pesoKg: 92, estaturaM: 1.86 },
    { mes: "2026-12", pesoKg: 94, estaturaM: null },
  ]);
});
