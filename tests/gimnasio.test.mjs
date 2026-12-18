// Tests de gimnasio con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { ejerciciosDelJugador, epley, lunesDe, resumenSemana, semanasDelJugador, sumarDias, totalesSemana, variacion, cargaInterna, catalogo, jugadoresDeRutina, planificado, resumenSesion, tonelaje, validarDuracion, validarRegistro, EJERCICIOS_BASE, idEjercicio, kgDesdePct, rutinasPara, textoLinea, validarEjercicio, validarRutina, totalesConAvisos, validarAviso, sesionesConAvisos, vigente, validarHasta, validarDetalle, estructura } from "../src/lib/gimnasio.ts";

test("idEjercicio arma un id sin tildes ni símbolos", () => {
  assert.equal(idEjercicio("Press inclinado c/ mancuernas"), "press-inclinado-c-mancuernas");
  assert.equal(idEjercicio("  Tracción  "), "traccion");
});

test("catalogo suma los propios, sin repetir los base, ordenado por grupo", () => {
  const c = catalogo([{ id: "sentadilla", nombre: "Otra", grupo: "core" }, { id: "abdominales", nombre: "Abdominales", grupo: "core" }]);
  assert.equal(c.length, EJERCICIOS_BASE.length + 1);
  assert.equal(c[0].grupo, "piernas");
  assert.equal(c.find((e) => e.id === "abdominales").base, false);
});

test("validarEjercicio", () => {
  assert.match(validarEjercicio("", []), /nombre/);
  assert.match(validarEjercicio("Sentadilla", EJERCICIOS_BASE), /Ya existe/);
  assert.equal(validarEjercicio("Face pull", EJERCICIOS_BASE), null);
});

const ok = { nombre: "Fuerza A", grupo: "forwards", dias: [1, 4], ejercicios: [{ ejercicioId: "sentadilla", series: 4, reps: 6, pct: 80 }] };

test("validarRutina", () => {
  assert.equal(validarRutina(ok), null);
  assert.match(validarRutina({ ...ok, nombre: " " }), /nombre/);
  assert.match(validarRutina({ ...ok, ejercicios: [] }), /al menos/);
  assert.match(validarRutina({ ...ok, dias: [1, 1] }), /días/);
  assert.match(validarRutina({ ...ok, ejercicios: [{ ejercicioId: "banca", series: 3, reps: 8, kg: 60, pct: 70 }] }), /no los dos/);
  assert.match(validarRutina({ ...ok, ejercicios: [{ ejercicioId: "banca", series: 0, reps: 8 }] }), /Series/);
  assert.match(validarRutina({ ...ok, ejercicios: [{ ejercicioId: "banca", series: 3, reps: 8, pct: 150 }] }), /Porcentaje/);
  assert.equal(validarRutina({ ...ok, ejercicios: [{ ejercicioId: "dominadas", series: 3, reps: 8 }] }), null);
});

test("kgDesdePct redondea a 2,5 kg", () => {
  assert.equal(kgDesdePct(80, 140), 112.5);
  assert.equal(kgDesdePct(75, 101), 75);
});

test("textoLinea", () => {
  assert.equal(textoLinea({ ejercicioId: "x", series: 4, reps: 6, pct: 80 }), "4 × 6 · 80%");
  assert.equal(textoLinea({ ejercicioId: "x", series: 3, reps: 10, kg: 42.5 }), "3 × 10 · 42,5 kg");
  assert.equal(textoLinea({ ejercicioId: "x", series: 3, reps: 12 }), "3 × 12");
});

test("rutinasPara filtra por forwards / backs", () => {
  const rs = [{ grupo: "todos" }, { grupo: "forwards" }, { grupo: "backs" }];
  assert.equal(rutinasPara(rs, "forward").length, 2);
  assert.equal(rutinasPara(rs, "back").length, 2);
  assert.equal(rutinasPara(rs, null).length, 3);
});

test("validarRutina: el % del 1RM solo en ejercicios con test", () => {
  const c = catalogo([]);
  assert.equal(validarRutina(ok, c), null);
  assert.match(validarRutina({ ...ok, ejercicios: [{ ejercicioId: "dominadas", series: 3, reps: 8, pct: 70 }] }, c), /Dominadas/);
});

test("planificado: kg fijo, % con el 1RM y sin carga", () => {
  const rutina = { ejercicios: [
    { ejercicioId: "sentadilla", series: 4, reps: 6, pct: 80 },
    { ejercicioId: "remo", series: 3, reps: 10, kg: 40 },
    { ejercicioId: "dominadas", series: 3, reps: 8 },
    { ejercicioId: "banca", series: 3, reps: 5, pct: 75 },
  ] };
  const ls = planificado(rutina, catalogo([]), (t) => (t === "sentadilla" ? 140 : null));
  assert.deepEqual(ls.map((l) => l.kg), [112.5, 40, null, null]);
});

test("tonelaje, carga interna y resumen de la sesión", () => {
  const r1 = { rpe: 7, ejercicios: [{ ejercicioId: "sentadilla", series: 4, reps: 6, kg: 100 }, { ejercicioId: "dominadas", series: 3, reps: 8, kg: null }] };
  const r2 = { rpe: null, ejercicios: [{ ejercicioId: "sentadilla", series: 3, reps: 5, kg: 80 }] };
  assert.equal(tonelaje(r1), 2400);
  assert.equal(cargaInterna(7, 60), 420);
  assert.equal(cargaInterna(null, 60), null);
  assert.deepEqual(resumenSesion({ registros: { a: r1, b: r2 }, duracion: 60 }), { jugadores: 2, rpe: 7, cargaInterna: 420, tonelaje: 3600 });
  assert.deepEqual(resumenSesion({ registros: {}, duracion: null }), { jugadores: 0, rpe: null, cargaInterna: null, tonelaje: 0 });
});

test("validarRegistro y validarDuracion", () => {
  const l = { ejercicioId: "x", series: 3, reps: 8, kg: 40 };
  assert.equal(validarRegistro({ rpe: 8, ejercicios: [l] }), null);
  assert.equal(validarRegistro({ rpe: null, ejercicios: [{ ...l, series: 0 }] }), null); // no lo hizo
  assert.match(validarRegistro({ rpe: 11, ejercicios: [l] }), /RPE/);
  assert.match(validarRegistro({ rpe: 5, ejercicios: [{ ...l, kg: 0 }] }), /Carga/);
  assert.equal(validarDuracion(60), null);
  assert.equal(validarDuracion(null), null);
  assert.match(validarDuracion(0), /Duración/);
});

test("jugadoresDeRutina filtra por puesto; sin puesto entran siempre", () => {
  const js = [{ t: "forward" }, { t: "back" }, { t: null }];
  assert.equal(jugadoresDeRutina(js, { grupo: "todos" }, (j) => j.t).length, 3);
  assert.deepEqual(jugadoresDeRutina(js, { grupo: "backs" }, (j) => j.t).map((j) => j.t), ["back", null]);
});

test("lunesDe y sumarDias", () => {
  assert.equal(lunesDe("2026-12-03"), "2026-11-30"); // jueves
  assert.equal(lunesDe("2026-11-30"), "2026-11-30"); // lunes
  assert.equal(lunesDe("2026-12-06"), "2026-11-30"); // domingo
  assert.equal(sumarDias("2026-11-30", -7), "2026-11-23");
});

const reg = (rpe, kg) => ({ rpe, ejercicios: [{ ejercicioId: "sentadilla", series: 3, reps: 5, kg }] });

test("totalesSemana suma sesiones, carga y carga interna por jugador", () => {
  const t = totalesSemana([
    { duracion: 60, registros: { a: reg(7, 100), b: reg(null, 80) } },
    { duracion: null, registros: { a: reg(8, 100) } },
  ]);
  assert.deepEqual(t.a, { sesiones: 2, carga: 3000, cargaInterna: 420, claves: [] });
  assert.deepEqual(t.b, { sesiones: 1, carga: 1200, cargaInterna: 0, claves: [] });
});

test("resumenSemana: objetivo por división (2 por defecto) y carga interna promedio", () => {
  const js = [{ id: "a", divisionId: "m19" }, { id: "b", divisionId: "m19" }, { id: "c", divisionId: "plantel" }];
  const semana = { a: { sesiones: 2, carga: 0, cargaInterna: 400 }, b: { sesiones: 1, carga: 0, cargaInterna: 200 }, c: { sesiones: 2, carga: 0, cargaInterna: 0 } };
  const r = resumenSemana(js, semana, { plantel: 3 });
  assert.equal(r.total, 3);
  assert.equal(r.cumplen, 1); // a (2/2); c no llega a 3
  assert.equal(r.cargaInterna, 300); // promedio de a y b (c sin carga interna)
  assert.equal(variacion(390, 300), 30);
  assert.equal(variacion(300, null), null);
});

test("epley y ejerciciosDelJugador", () => {
  assert.equal(epley(100, 5), 116.5);
  assert.equal(epley(100, 12), null);
  const ses = [
    { fecha: "2026-09-01", registros: { a: reg(7, 150) } }, // antes del período
    { fecha: "2026-11-02", registros: { a: { rpe: 7, ejercicios: [{ ejercicioId: "sentadilla", series: 4, reps: 6, kg: 110 }, { ejercicioId: "dominadas", series: 3, reps: 8, kg: null }] } } },
    { fecha: "2026-11-20", registros: { a: { rpe: 8, ejercicios: [{ ejercicioId: "sentadilla", series: 3, reps: 3, kg: 120 }] } } },
  ];
  const [s] = ejerciciosDelJugador(ses, "a", "2026-09-04");
  assert.deepEqual(s, { ejercicioId: "sentadilla", mejorKg: 120, reps: 3, fecha: "2026-11-20", rmEstimado: 132 }); // 110×1,2=132 vs 120×1,1=132
});

test("semanasDelJugador: últimas 4 semanas de la más vieja a la actual", () => {
  const ses = [
    { fecha: "2026-12-01", duracion: 60, registros: { a: reg(7, 100) } },
    { fecha: "2026-12-03", duracion: 60, registros: { a: reg(6, 100) } },
    { fecha: "2026-11-17", duracion: 60, registros: { a: reg(5, 100) } },
  ];
  const s = semanasDelJugador(ses, "a", "2026-12-04");
  assert.deepEqual(s.map((x) => x.lunes), ["2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
  assert.deepEqual(s.map((x) => x.sesiones), [0, 1, 0, 2]);
  assert.equal(s[3].cargaInterna, 780);
});

describe("avisos del jugador", () => {
  const aviso = (extra = {}) => ({
    id: "a", jugadorId: "j1", divisionId: "m19", rutinaId: "r1", rutinaNombre: "Fuerza", fecha: "2026-12-01",
    semana: "2026-11-30", rpe: 7, minutos: 60, ...extra,
  });
  test("suma la sesión y la carga interna; no cuenta dos veces lo que registró el PF", () => {
    const pf = totalesSemana([{ fecha: "2026-12-01", rutinaId: "r1", duracion: 60, registros: { j1: { rpe: 6, ejercicios: [] } } }]);
    const t = totalesConAvisos(pf, [aviso(), aviso({ id: "b", fecha: "2026-12-03" }), aviso({ id: "c", jugadorId: "j2", rpe: null })]);
    assert.equal(t.j1.sesiones, 2);
    assert.equal(t.j1.cargaInterna, 360 + 420);
    assert.equal(t.j2.sesiones, 1);
    assert.equal(t.j2.cargaInterna, 0);
    assert.equal(pf.j1.sesiones, 1); // no modifica los totales originales
  });
  test("valida fecha (hasta 7 días), RPE y minutos", () => {
    assert.equal(validarAviso({ fecha: "2026-12-04", rpe: null, minutos: null }, "2026-12-04"), null);
    assert.ok(validarAviso({ fecha: "2026-12-05", rpe: null, minutos: null }, "2026-12-04"));
    assert.ok(validarAviso({ fecha: "2026-11-26", rpe: null, minutos: null }, "2026-12-04"));
    assert.ok(validarAviso({ fecha: "2026-12-04", rpe: 11, minutos: null }, "2026-12-04"));
  });
  test("en la ficha, el aviso aparece como sesión si el PF no lo registró", () => {
    const xs = sesionesConAvisos([], [aviso()]);
    assert.equal(xs.length, 1);
    assert.equal(xs[0].registros.j1.rpe, 7);
  });
});

describe("rutinas individuales", () => {
  test("vigente: sin vencimiento o hasta hoy inclusive", () => {
    assert.equal(vigente({ hasta: null }, "2026-12-04"), true);
    assert.equal(vigente({ hasta: "2026-12-04" }, "2026-12-04"), true);
    assert.equal(vigente({ hasta: "2026-12-03" }, "2026-12-04"), false);
  });
  test("validarHasta: vacío o AAAA-MM-DD", () => {
    assert.equal(validarHasta(null), null);
    assert.equal(validarHasta("2026-12-31"), null);
    assert.ok(validarHasta("31/12/2026"));
  });
});

test("catálogo: suma el video y la nota de cada ejercicio (base o propio)", () => {
  const c = catalogo([{ id: "face-pull", nombre: "Face pull", grupo: "traccion" }], {
    sentadilla: { video: "https://youtu.be/abc123", nota: null },
    "face-pull": { video: null, nota: "Codos altos" },
  });
  assert.equal(c.find((e) => e.id === "sentadilla").video, "https://youtu.be/abc123");
  assert.equal(c.find((e) => e.id === "face-pull").nota, "Codos altos");
  assert.equal(c.find((e) => e.id === "banca").video, null);
});

test("validarDetalle: link de YouTube o Drive y nota de hasta 200", () => {
  assert.equal(validarDetalle({ video: "https://youtu.be/abc123", nota: "ok" }), null);
  assert.equal(validarDetalle({ video: null, nota: null }), null);
  assert.match(validarDetalle({ video: "https://vimeo.com/1", nota: null }), /YouTube/);
  assert.match(validarDetalle({ video: null, nota: "x".repeat(201) }), /200/);
});

test("estructura: bloques consecutivos y etiquetas de superseries (A, B1, B2, C)", () => {
  const l = (bloque, junto = false) => ({ ejercicioId: "x", series: 3, reps: 8, bloque, junto });
  const e = estructura([l("Entrada en calor"), l("Fuerza"), l("Fuerza", true), l("Accesorios"), l(null)]);
  assert.deepEqual(e.map((b) => b.bloque), ["Entrada en calor", "Fuerza", "Accesorios", null]);
  assert.deepEqual(e.flatMap((b) => b.lineas.map((x) => x.etiqueta)), ["A", "B1", "B2", "C", "D"]);
  // Rutinas viejas, sin bloques ni superseries
  assert.deepEqual(estructura([{ ejercicioId: "a", series: 3, reps: 8 }, { ejercicioId: "b", series: 3, reps: 8 }]).map((b) => b.lineas.length), [2]);
});

test("textoLinea: rango, segundos y por lado", () => {
  assert.equal(textoLinea({ ejercicioId: "x", series: 3, reps: 8, repsMax: 10, kg: 40 }), "3 × 8-10 · 40 kg");
  assert.equal(textoLinea({ ejercicioId: "x", series: 2, reps: 15, seg: true }), "2 × 15″");
  assert.equal(textoLinea({ ejercicioId: "x", series: 2, reps: 4, lado: true }), "2 × 4 por lado");
});

test("validarRutina: rango, segundos, bloque y superserie", () => {
  const r = (l, extra = []) => ({ nombre: "Full body", grupo: "todos", dias: [], ejercicios: [{ ejercicioId: "plancha", series: 3, reps: 8, ...l }, ...extra] });
  assert.equal(validarRutina(r({ repsMax: 10 })), null);
  assert.match(validarRutina(r({ repsMax: 8 })), /rango/);
  assert.equal(validarRutina(r({ reps: 60, seg: true })), null);
  assert.match(validarRutina(r({ reps: 60 })), /Repeticiones/);
  assert.match(validarRutina(r({ junto: true })), /primer ejercicio/);
  assert.match(validarRutina(r({ bloque: "x".repeat(25) })), /bloque/);
  assert.equal(validarRutina(r({}, Array(19).fill({ ejercicioId: "remo", series: 3, reps: 8, junto: true }))), null); // 20 ejercicios
});

test("planificado: con segundos no hay kg (no suma tonelaje)", () => {
  const [p] = planificado({ ejercicios: [{ ejercicioId: "plancha", series: 2, reps: 30, seg: true, kg: 10 }] }, catalogo([]), () => null);
  assert.equal(p.kg, null);
});
