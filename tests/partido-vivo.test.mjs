// Tests del partido en vivo con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { amarillasActivas, bonus, enCancha, estadoReloj, marcador, minutosJugados, planillaFinal, reloj, tiempoDeJuego } from "../src/lib/partidoVivo.ts";

const M = 60000;
const ev = (tipo, extra = {}) => ({ id: Math.random().toString(), tipo, equipo: "propio", periodo: 1, minuto: 0, ...extra });
const planilla = { a: { camiseta: 1 }, b: { camiseta: 10 }, c: { camiseta: 16 }, d: { camiseta: 17 } };

describe("partido en vivo", () => {
  test("reloj: previa, jugando, entretiempo y terminado; el 2T sigue contando", () => {
    assert.deepEqual(estadoReloj(null), { estado: "previa", periodo: 1 });
    const r = { duracion: 40, marcas: [0] };
    assert.deepEqual(estadoReloj(r), { estado: "jugando", periodo: 1 });
    assert.equal(tiempoDeJuego(r, 12 * M + 30000).minuto, 12);
    r.marcas.push(41 * M);
    assert.equal(estadoReloj(r).estado, "entretiempo");
    assert.equal(tiempoDeJuego(r, 50 * M).minuto, 41);
    r.marcas.push(55 * M);
    assert.deepEqual(tiempoDeJuego(r, 60 * M), { periodo: 2, ms: 5 * M, minuto: 45 });
    r.marcas.push(96 * M);
    assert.equal(estadoReloj(r).estado, "terminado");
    assert.equal(reloj(5 * M + 7000), "05:07");
  });

  test("marcador y bonus URBA", () => {
    const es = [ev("tries"), ev("conversiones"), ev("tries"), ev("tries"), ev("tries"), ev("penales", { equipo: "rival" }), ev("tries", { equipo: "rival" })];
    const m = marcador(es);
    assert.deepEqual(m, { propio: 22, rival: 8, triesPropio: 4, triesRival: 1 });
    assert.deepEqual(bonus(m), { ofensivo: true, defensivo: false });
    assert.deepEqual(bonus({ propio: 20, rival: 25, triesPropio: 2, triesRival: 3 }), { ofensivo: false, defensivo: true });
    assert.deepEqual(bonus({ propio: 10, rival: 25, triesPropio: 2, triesRival: 3 }), { ofensivo: false, defensivo: false });
  });

  test("en cancha: titulares, cambios y rojas", () => {
    const es = [ev("cambio", { jugadorId: "b", entraId: "c", minuto: 50 }), ev("roja", { jugadorId: "a", minuto: 60 })];
    assert.deepEqual([...enCancha(planilla, es)].sort(), ["c"]);
  });

  test("amarillas activas: 10 minutos", () => {
    const es = [ev("amarilla", { jugadorId: "a", minuto: 20 })];
    assert.deepEqual(amarillasActivas(es, 25), [{ jugadorId: "a", vuelve: 30 }]);
    assert.deepEqual(amarillasActivas(es, 30), []);
  });

  test("minutos jugados con cambios, vuelta a la cancha y roja", () => {
    const es = [
      ev("cambio", { jugadorId: "b", entraId: "c", minuto: 50 }),
      ev("cambio", { jugadorId: "c", entraId: "b", minuto: 60 }), // vuelve b (cambio de sangre)
      ev("roja", { jugadorId: "a", minuto: 70 }),
    ];
    assert.deepEqual(minutosJugados(planilla, es, 40), { a: 70, b: 70, c: 10 });
  });

  test("planilla final: estadísticas, entró y minutos", () => {
    const es = [ev("tries", { jugadorId: "b" }), ev("conversiones", { jugadorId: "b" }), ev("amarilla", { jugadorId: "a" }), ev("cambio", { jugadorId: "a", entraId: "c", minuto: 60 })];
    assert.deepEqual(planillaFinal(planilla, es, 40), {
      a: { camiseta: 1, amarilla: 1, minutos: 60 },
      b: { camiseta: 10, tries: 1, conversiones: 1, minutos: 80 },
      c: { camiseta: 16, entro: true, minutos: 20 },
      d: { camiseta: 17, entro: false, minutos: 0 },
    });
  });
});
