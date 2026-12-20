// Tests del registro de ingresos (Admin → Ingresos) con datos ficticios.
import assert from "node:assert/strict";
import { test } from "node:test";

import { mesAR, ordenarPorUltimo, resumirIngresos } from "../src/lib/ingresos.ts";

test("el mes va en hora de Argentina (UTC-3)", () => {
  assert.equal(mesAR(new Date("2026-12-01T02:59:00Z")), "2026-11");
  assert.equal(mesAR(new Date("2026-12-01T03:00:00Z")), "2026-12");
  assert.equal(mesAR(new Date("2027-01-01T02:00:00Z")), "2026-12");
});

const ahora = new Date("2026-12-19T15:00:00Z");
const dias = (n) => new Date(ahora.getTime() - n * 24 * 3600 * 1000);
const ing = (uid, ultimo, porMes) => ({ uid, email: `${uid}@ejemplo.com`, nombre: uid, total: 1, porMes, primero: ultimo, ultimo });

test("resumen: usuarios, activos 7/30 días e ingresos del mes", () => {
  const r = resumirIngresos([
    ing("a", dias(1), { "2026-12": 4 }),
    ing("b", dias(10), { "2026-12": 2, "2026-11": 5 }),
    ing("c", dias(40), { "2026-11": 1 }),
    ing("d", null, {}),
  ], ahora);
  assert.deepEqual(r, { usuarios: 4, activos7: 1, activos30: 2, ingresosMes: 6 });
});

test("orden: el más reciente primero, sin fecha al final", () => {
  const o = ordenarPorUltimo([ing("viejo", dias(9), {}), ing("nada", null, {}), ing("nuevo", dias(0), {})]);
  assert.deepEqual(o.map((i) => i.uid), ["nuevo", "viejo", "nada"]);
});
