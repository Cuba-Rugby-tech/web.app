// Tests de partidos con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { avisoPuntos, formacionAnterior, puntosPlanilla, resultado, resumenEquipo, resumenPorEquipo, statsJugador, validarPartido, validarPlanilla } from "../src/lib/partidos.ts";

const p = (id, fecha, pf, pc, extra = {}) => ({
  id, divisionId: "plantel", equipoId: "primera", temporada: "2026", fecha, hora: "15:30", rival: "Rival", condicion: "local",
  estado: pf === undefined ? "programado" : "jugado", puntosFavor: pf, puntosContra: pc, ...extra,
});

describe("partidos", () => {
  test("puntos de la planilla: try 5, conversión 2, penal 3, drop 3", () => {
    assert.equal(puntosPlanilla({ a: { camiseta: 10, tries: 1, conversiones: 2, penales: 3, drops: 1 }, b: { camiseta: 11, tries: 2 } }), 5 + 4 + 9 + 3 + 10);
    assert.equal(puntosPlanilla({}), 0);
  });

  test("resultado: G/E/P solo si está jugado", () => {
    assert.equal(resultado(p("1", "2026-04-01", 20, 10)), "G");
    assert.equal(resultado(p("1", "2026-04-01", 10, 10)), "E");
    assert.equal(resultado(p("1", "2026-04-01", 3, 10)), "P");
    assert.equal(resultado(p("1", "2026-04-01")), null);
    assert.equal(resultado(p("1", "2026-04-01", 3, 10, { estado: "suspendido" })), null);
  });

  test("validar partido", () => {
    const base = { fecha: "2026-04-01", hora: "15:30", rival: "Rival", condicion: "local", estado: "programado" };
    assert.equal(validarPartido(base), null);
    assert.match(validarPartido({ ...base, rival: " " }), /rival/);
    assert.match(validarPartido({ ...base, estado: "jugado" }), /resultado/);
    assert.equal(validarPartido({ ...base, estado: "jugado", puntosFavor: 0, puntosContra: 12 }), null);
  });

  test("validar planilla: camisetas 1–23 sin repetir, tarjetas", () => {
    assert.equal(validarPlanilla({ a: { camiseta: 1 }, b: { camiseta: 23, entro: true, tries: 1 } }), null);
    assert.match(validarPlanilla({ a: { camiseta: 1 }, b: { camiseta: 1 } }), /repetida/);
    assert.match(validarPlanilla({ a: { camiseta: 24 } }), /camisetas/i);
    assert.match(validarPlanilla({ a: { camiseta: 2, roja: 2 } }), /Roja/);
  });

  test("aviso si la planilla no coincide con el resultado", () => {
    const planilla = { a: { camiseta: 9, tries: 2 } };
    assert.equal(avisoPuntos({ estado: "jugado", puntosFavor: 10, planilla }), null);
    assert.match(avisoPuntos({ estado: "jugado", puntosFavor: 12, planilla }), /suma 10/);
    assert.equal(avisoPuntos({ estado: "jugado", puntosFavor: 12, planilla: {} }), null);
  });

  test("resumen por equipo: G/E/P, PF/PC, racha y próximo", () => {
    const ps = [
      p("1", "2026-04-01", 20, 10),
      p("2", "2026-04-08", 7, 15),
      p("3", "2026-04-15", 30, 0),
      p("4", "2026-04-22", 25, 24),
      p("5", "2026-05-06"),
      p("6", "2026-04-29"),
      p("x", "2026-04-01", 10, 50, { equipoId: "intermedia" }),
    ];
    const r = resumenEquipo("primera", ps, "2026-04-30");
    assert.deepEqual([r.jugados, r.g, r.e, r.p, r.pf, r.pc], [4, 3, 0, 1, 82, 49]);
    assert.equal(r.racha, "2G");
    assert.deepEqual(r.ultimos, ["G", "P", "G", "G"]);
    assert.equal(r.proximo.id, "5");
    assert.equal(r.jugadosLista[0].id, "4");
    assert.deepEqual(resumenPorEquipo(["primera", "pre-a", "intermedia"], ps, "2026-04-30").map((x) => x.clave), ["primera", "intermedia"]);
  });

  test("sin equipos: la clave es la división", () => {
    const r = resumenEquipo("m19", [p("1", "2026-04-01", 5, 0, { divisionId: "m19", equipoId: null })], "2026-04-30");
    assert.equal(r.g, 1);
  });

  test("stats del jugador: titular, suplente que entró, tries, puntos y tarjetas", () => {
    const ps = [
      p("1", "2026-04-01", 20, 10, { planilla: { j: { camiseta: 10, tries: 1, conversiones: 2, amarilla: 1 } } }),
      p("2", "2026-04-08", 7, 15, { planilla: { j: { camiseta: 22, entro: true, penales: 1 } } }),
      p("3", "2026-04-15", 30, 0, { planilla: { j: { camiseta: 20 } } }), // en el banco, no entró
      p("4", "2026-04-22", undefined, undefined, { planilla: { j: { camiseta: 10 } } }), // programado
    ];
    assert.deepEqual(statsJugador(ps, "j"), { partidos: 2, titular: 1, suplente: 1, tries: 1, puntos: 12, amarillas: 1, rojas: 0, minutos: null });
    assert.equal(statsJugador(ps, "otro").partidos, 0);
  });
});

describe("día de partido: formación", async () => {
  const { asignarCamiseta, quitarDePlanilla, jugadorEnCamiseta, conteoPlanilla, duracionPorDefecto, FILAS_CANCHA } = await import("../src/lib/partidos.ts");

  test("la cancha tiene las 15 posiciones una vez", () => {
    assert.deepEqual(FILAS_CANCHA.flat().sort((a, b) => a - b), Array.from({ length: 15 }, (_, i) => i + 1));
  });

  test("asignar: nuevo, mover, intercambiar y reemplazar", () => {
    let p = asignarCamiseta({}, "a", 10);
    assert.deepEqual(p, { a: { camiseta: 10 } });
    p = asignarCamiseta(p, "b", 9);
    p = asignarCamiseta(p, "a", 9); // a tenía la 10: intercambian
    assert.equal(jugadorEnCamiseta(p, 9), "a");
    assert.equal(jugadorEnCamiseta(p, 10), "b");
    p = asignarCamiseta(p, "c", 9); // c no tenía: a queda afuera
    assert.equal(p.a, undefined);
    assert.equal(jugadorEnCamiseta(p, 9), "c");
    p = asignarCamiseta(p, "c", 20); // mover a una vacía
    assert.equal(jugadorEnCamiseta(p, 9), null);
    assert.deepEqual(conteoPlanilla(p), { titulares: 1, suplentes: 1 });
    assert.deepEqual(quitarDePlanilla(p, "c"), { b: { camiseta: 10 } });
  });

  test("duración por defecto", () => {
    assert.equal(duracionPorDefecto("plantel"), 40);
    assert.equal(duracionPorDefecto("m22"), 40);
    assert.equal(duracionPorDefecto("m17"), 35);
  });
});

describe("formación precargada", () => {
  const activos = new Set(["j1", "j2", "j16"]);
  const actual = { id: "nuevo", divisionId: "plantel", equipoId: "primera", fecha: "2026-05-10", hora: "15:30" };
  test("toma la última planilla del mismo equipo, solo camisetas y solo activos", () => {
    const ps = [
      p("a", "2026-04-26", 20, 10, { planilla: { j1: { camiseta: 1, tries: 2 }, j2: { camiseta: 9 } } }),
      p("b", "2026-05-03", 30, 10, { planilla: { j1: { camiseta: 2 }, j16: { camiseta: 16, entro: true, minutos: 20 }, viejo: { camiseta: 3 } } }),
      p("c", "2026-05-17", 0, 0, { planilla: { j2: { camiseta: 1 } } }), // posterior
      p("d", "2026-05-09", 0, 0, { equipoId: "intermedia", planilla: { j2: { camiseta: 1 } } }), // otro equipo
      p("e", "2026-05-08", 0, 0, { planilla: {} }), // sin planilla
    ];
    const r = formacionAnterior(ps, actual, activos);
    assert.equal(r.desde.id, "b");
    assert.deepEqual(r.planilla, { j1: { camiseta: 2 }, j16: { camiseta: 16 } });
  });
  test("sin partido anterior con planilla: null", () => {
    assert.equal(formacionAnterior([p("x", "2026-05-03", 0, 0, { planilla: { viejo: { camiseta: 1 } } })], actual, activos), null);
    assert.equal(formacionAnterior([], actual, activos), null);
  });
});

describe("título del partido", async () => {
  const { tituloPartido } = await import("../src/lib/partidos.ts");
  test("el local va primero", () => {
    assert.equal(tituloPartido({ condicion: "local", rival: "CASI" }), "CUBA vs. CASI");
    assert.equal(tituloPartido({ condicion: "visitante", rival: "SIC" }), "SIC vs. CUBA");
  });
});

describe("ubicación en Google Maps", async () => {
  const { esLinkMapa, validarPartido } = await import("../src/lib/partidos.ts");
  test("acepta links de Maps y rechaza otros", () => {
    assert.ok(esLinkMapa("https://maps.app.goo.gl/AbC123"));
    assert.ok(esLinkMapa("https://www.google.com/maps/place/Villa+de+Mayo"));
    assert.ok(esLinkMapa("https://www.google.com.ar/maps/@-34.5,-58.6,15z"));
    assert.ok(!esLinkMapa("http://maps.app.goo.gl/AbC123"));
    assert.ok(!esLinkMapa("https://ejemplo.com/maps"));
    const d = { fecha: "2026-12-20", hora: "08:30", rival: "CASI", condicion: "local", estado: "programado" };
    assert.equal(validarPartido({ ...d, mapa: "" }), null);
    assert.match(validarPartido({ ...d, mapa: "https://ejemplo.com" }), /Google Maps/);
  });
});
