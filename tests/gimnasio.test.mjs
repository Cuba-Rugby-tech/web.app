// Tests de gimnasio con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { ejerciciosDelJugador, epley, lunesDe, resumenSemana, semanasDelJugador, sumarDias, totalesSemana, variacion, cargaInterna, catalogo, jugadoresDeRutina, planificado, resumenSesion, tonelaje, validarDuracion, validarRegistro, EJERCICIOS_BASE, idEjercicio, kgDesdePct, rutinasPara, textoLinea, validarEjercicio, validarRutina, totalesConAvisos, validarAviso, sesionesConAvisos, vigente, validarHasta, validarDetalle, adherencia, promedioWellness, maximosDelJugador, validarEjerciciosHechos, lineasDeAviso, pctDe1RM, semanaDelPlan, rutinaDeSemana, textoProgresion, validarPlan, abreEnSemanaActual, videoteca, faltanVideo, busquedaYoutube } from "../src/lib/gimnasio.ts";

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
  assert.equal(validarEjercicio("Sentadilla zercher", EJERCICIOS_BASE), null);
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

test("wellness: promedios de los avisos que respondieron y validación de 1 a 5", () => {
  const w = promedioWellness([
    { sueno: 2, energia: 4, estres: null },
    { sueno: 3, energia: null, estres: null },
    { sueno: null, energia: null, estres: null }, // no respondió
    {}, // aviso viejo
  ]);
  assert.deepEqual(w, { sueno: 2.5, energia: 4, estres: null, n: 2 });
  const hoy = "2026-12-18";
  assert.equal(validarAviso({ fecha: hoy, rpe: null, minutos: null, sueno: 5, energia: 1, estres: null }, hoy), null);
  assert.match(validarAviso({ fecha: hoy, rpe: null, minutos: null, sueno: 6 }, hoy), /1 a 5/);
});

test("adherencia: 4 semanas completas, con tope en el objetivo de cada semana", () => {
  const hoy = "2026-12-18"; // viernes; semana actual desde el lunes 14 (no cuenta)
  const fechas = [
    "2026-12-15", "2026-12-16", "2026-12-17", // semana actual: no cuenta
    "2026-12-07", "2026-12-09", "2026-12-11", // 3 sesiones, tope 2
    "2026-11-30", "2026-12-02", // 2
    "2026-11-24", // 1
    // semana del 16/11: 0
    "2026-11-10", // fuera de las 4 semanas
  ];
  assert.deepEqual(adherencia(fechas, 2, hoy), { pct: 63, hechas: 5, esperadas: 8 });
  assert.deepEqual(adherencia([], 0, hoy), { pct: null, hechas: 0, esperadas: 0 });
});

test("registro serie por serie: validación, líneas, tonelaje en los totales y máximos", () => {
  const sent = (series) => ({ ejercicioId: "sentadilla", series });
  assert.equal(validarEjerciciosHechos([sent([{ reps: 5, kg: 100, rir: 2 }])]), null);
  assert.match(validarEjerciciosHechos([sent([{ reps: 0, kg: 100 }])]), /Repeticiones/);
  assert.match(validarEjerciciosHechos([sent([{ reps: 5, kg: 100, rir: 6 }])]), /RIR/);
  assert.match(validarEjerciciosHechos([sent([])]), /series/);
  assert.equal(validarEjerciciosHechos([{ ejercicioId: "plancha", seg: true, series: [{ reps: 60, kg: null }] }]), null);

  const a1 = { id: "a1", jugadorId: "J1", divisionId: "plantel", rutinaId: "r1", rutinaNombre: "F", fecha: "2026-12-14", semana: "2026-12-14", rpe: 8, minutos: 60,
    ejercicios: [sent([{ reps: 5, kg: 100 }, { reps: 5, kg: 105 }]), { ejercicioId: "plancha", seg: true, series: [{ reps: 60, kg: 20 }] }] };
  const a2 = { ...a1, id: "a2", fecha: "2026-12-16", ejercicios: [sent([{ reps: 3, kg: 110 }])] };
  assert.equal(lineasDeAviso(a1).length, 3);
  assert.equal(lineasDeAviso(a1)[2].kg, null); // por tiempo: sin tonelaje
  const t = totalesConAvisos({}, [a1]);
  assert.equal(t.J1.carga, 5 * 100 + 5 * 105);
  assert.equal(t.J1.cargaInterna, 480);

  const [m] = maximosDelJugador([a2, a1]);
  assert.equal(m.ejercicioId, "sentadilla");
  assert.equal(m.mejorKg, 110);
  assert.equal(m.fecha, "2026-12-16");
  assert.equal(m.delta, 5);
  assert.deepEqual(m.historial.map((h) => h.kg), [105, 110]);
  assert.equal(maximosDelJugador([a1]).length, 1); // la plancha (por tiempo) no entra
  assert.equal(pctDe1RM(80, 100), 80);
  assert.equal(pctDe1RM(null, 100), null);
});

test("plan en varias semanas: semana actual, rutina de la semana, texto y validación", () => {
  const plan = { semanas: 4, inicio: "2027-03-01" }; // lunes
  assert.equal(semanaDelPlan({}, "2027-03-10"), null);
  assert.deepEqual(semanaDelPlan(plan, "2027-02-20"), { n: 1, total: 4, estado: "antes" });
  assert.deepEqual(semanaDelPlan(plan, "2027-03-07"), { n: 1, total: 4, estado: "en curso" }); // domingo
  assert.deepEqual(semanaDelPlan(plan, "2027-03-10"), { n: 2, total: 4, estado: "en curso" });
  assert.deepEqual(semanaDelPlan(plan, "2027-04-20"), { n: 4, total: 4, estado: "terminado" });
  const l = { ejercicioId: "sentadilla", series: 4, reps: 8, repsMax: 10, pct: 70, kg: null,
    prog: [{ series: 4, reps: 8, carga: 70 }, { series: 4, reps: 6, carga: 75 }, { series: 3, reps: 5, carga: 80 }, { series: 3, reps: 3, carga: 85 }] };
  const sinProg = { ejercicioId: "remo", series: 3, reps: 10, kg: 40, pct: null };
  const r = rutinaDeSemana({ ...plan, ejercicios: [l, sinProg] }, "2027-03-17");
  assert.deepEqual([r.ejercicios[0].series, r.ejercicios[0].reps, r.ejercicios[0].pct, r.ejercicios[0].repsMax], [3, 5, 80, null]);
  assert.equal(r.ejercicios[1], sinProg);
  assert.equal(textoProgresion(l), "4×8 70% → 4×6 75% → 3×5 80% → 3×3 85%");
  assert.equal(validarPlan({ ...plan, ejercicios: [l, sinProg] }), null);
  assert.match(validarPlan({ semanas: 4, inicio: "2027-03-02", ejercicios: [l] }), /lunes/);
  assert.match(validarPlan({ semanas: 3, inicio: "2027-03-01", ejercicios: [l] }), /todas las semanas/);
  assert.match(validarPlan({ ...plan, ejercicios: [{ ...l, prog: [...l.prog.slice(0, 3), { series: 3, reps: 3, carga: 120 }] }] }), /30 a 110/);
  assert.match(validarPlan({ ejercicios: [l] }), /semanas/);
});

describe("catálogo y buscador de ejercicios", async () => {
  const { buscarEjercicios, catalogo, EJERCICIOS_BASE, idEjercicio } = await import("../src/lib/gimnasio.ts");
  test("57 ejercicios base, sin ids repetidos; los nuevos usan idEjercicio(nombre)", () => {
    assert.equal(EJERCICIOS_BASE.length, 57);
    assert.equal(new Set(EJERCICIOS_BASE.map((e) => e.id)).size, 57);
    for (const e of EJERCICIOS_BASE.slice(10)) assert.equal(e.id, idEjercicio(e.nombre));
  });
  test("un propio con el mismo id que uno base no se duplica", () => {
    const c = catalogo([{ id: "sentadilla-bulgara", nombre: "Sentadilla búlgara", grupo: "piernas", test: null }]);
    assert.equal(c.filter((e) => e.id === "sentadilla-bulgara").length, 1);
  });
  test("busca sin tildes, por palabras, primero los que empiezan así", () => {
    const c = catalogo([]);
    assert.deepEqual(buscarEjercicios(c, "bulgara").map((e) => e.nombre), ["Sentadilla búlgara"]);
    assert.ok(buscarEjercicios(c, "press manc").every((e) => /Press.*mancuernas/.test(e.nombre)));
    assert.equal(buscarEjercicios(c, "sent")[0].nombre.startsWith("Sentadilla"), true);
    assert.equal(buscarEjercicios(c, "").length, c.length);
  });
});

// ---------- Pasadas / acondicionamiento y pausa (12/2026) ----------
import { maxReps, pausaDeSerie, textoSegundos, lineaDeSemana } from "../src/lib/gimnasio.ts";

describe("pasadas", () => {
  const base = { nombre: "Día 1", grupo: "todos", dias: [1] };
  const pTiempo = { ejercicioId: "pasadas", series: 4, reps: 150, seg: true, int: 60, pausa: 60 };
  const pMetros = { ejercicioId: "pasadas", series: 6, reps: 100, m: true, int: 75, pausaDoble: true };

  test("el catálogo trae Pasadas", () => {
    assert.ok(EJERCICIOS_BASE.some((e) => e.id === "pasadas"));
  });

  test("textoSegundos", () => {
    assert.equal(textoSegundos(15), "15″");
    assert.equal(textoSegundos(60), "1′");
    assert.equal(textoSegundos(150), "2′30″");
    assert.equal(textoSegundos(65), "1′05″");
  });

  test("textoLinea de pasadas y pausa", () => {
    assert.equal(textoLinea(pTiempo), "4 × 2′30″ · al 60% · pausa 1′");
    assert.equal(textoLinea(pMetros), "6 × 100 m · al 75% · pausa: el doble");
    assert.equal(textoLinea({ ejercicioId: "x", series: 3, reps: 8, kg: 40, pausa: 90 }), "3 × 8 · 40 kg · pausa 1′30″");
    assert.equal(textoLinea({ ejercicioId: "x", series: 2, reps: 15, seg: true }), "2 × 15″");
  });

  test("validarRutina acepta pasadas por tiempo y por metros", () => {
    assert.equal(validarRutina({ ...base, ejercicios: [pTiempo, pMetros] }), null);
    assert.equal(maxReps({ m: true }), 5000);
    assert.match(validarRutina({ ...base, ejercicios: [{ ...pMetros, reps: 6000 }] }), /Metros/);
    assert.match(validarRutina({ ...base, ejercicios: [{ ...pTiempo, int: 120 }] }), /Intensidad/);
    assert.match(validarRutina({ ...base, ejercicios: [{ ...pTiempo, kg: 10 }] }), /uno solo/);
    assert.match(validarRutina({ ...base, ejercicios: [{ ...pMetros, int: null, kg: 10 }] }), /sin kg/);
    assert.match(validarRutina({ ...base, ejercicios: [{ ...pTiempo, pausa: 2 }] }), /Pausa/);
    assert.match(validarRutina({ ...base, ejercicios: [{ ...pTiempo, pausaDoble: true }] }), /no los dos/);
    assert.match(validarRutina({ ...base, ejercicios: [{ ejercicioId: "remo", series: 3, reps: 8, pausaDoble: true }] }), /doble/);
    assert.match(validarRutina({ ...base, ejercicios: [{ ...pTiempo, m: true }] }), /segundos o en metros/);
  });

  test("progresión de series por semana (4/5/6) con la intensidad", () => {
    const l = { ...pTiempo, prog: [4, 5, 6].map((series) => ({ series, reps: 150, carga: 60 })) };
    assert.equal(validarPlan({ semanas: 3, inicio: "2026-12-28", ejercicios: [l] }), null);
    assert.equal(lineaDeSemana(l, 3).series, 6);
    assert.equal(lineaDeSemana(l, 3).int, 60);
    assert.equal(textoProgresion(l), "4×2′30″ 60% → 5×2′30″ 60% → 6×2′30″ 60%");
    const mal = { ...l, prog: l.prog.map((w) => ({ ...w, carga: 20 })) };
    assert.match(validarPlan({ semanas: 3, inicio: "2026-12-28", ejercicios: [mal] }), /Intensidad/);
  });

  test("pausaDeSerie: fija, el doble de la pasada por tiempo o nada", () => {
    assert.equal(pausaDeSerie(pTiempo, 150), 60);
    assert.equal(pausaDeSerie({ ...pTiempo, pausa: null, pausaDoble: true }, 150), 300);
    assert.equal(pausaDeSerie(pMetros, 100), null); // por metros no se sabe el tiempo: queda el descanso elegido
    assert.equal(pausaDeSerie({ ejercicioId: "x", series: 3, reps: 8 }, 8), null);
  });

  test("planificado y aviso de pasadas: sin kg ni tonelaje ni máximos", () => {
    assert.equal(planificado({ ejercicios: [pMetros] }, EJERCICIOS_BASE, () => 100)[0].kg, null);
    const hecho = { ejercicioId: "pasadas", m: true, series: [{ reps: 100, kg: null }, { reps: 100, kg: null }] };
    assert.equal(validarEjerciciosHechos([hecho]), null);
    assert.match(validarEjerciciosHechos([{ ...hecho, series: [{ reps: 100, kg: 10 }] }]), /sin kg/);
    assert.match(validarEjerciciosHechos([{ ...hecho, series: [{ reps: 9000, kg: null }] }]), /Metros/);
    assert.equal(validarEjerciciosHechos([{ ejercicioId: "pasadas", seg: true, series: [{ reps: 150, kg: null }] }]), null);
    assert.deepEqual(lineasDeAviso({ ejercicios: [hecho] }).map((l) => l.kg), [null, null]);
    assert.deepEqual(maximosDelJugador([{ fecha: "2026-12-28", ejercicios: [hecho] }]), []);
    // La planilla del PF acepta los metros (sin kg)
    assert.equal(validarRegistro({ rpe: 6, ejercicios: [{ ejercicioId: "pasadas", series: 6, reps: 100, kg: null }] }), null);
  });
});

test("con plan, el rango de reps queda si esa semana no cambian las reps", () => {
  const l = { ejercicioId: "remo", series: 3, reps: 8, repsMax: 10, prog: [{ series: 3, reps: 8, carga: null }, { series: 4, reps: 8, carga: null }, { series: 3, reps: 6, carga: null }] };
  assert.equal(textoLinea(lineaDeSemana(l, 2)), "4 × 8-10");
  assert.equal(textoLinea(lineaDeSemana(l, 3)), "3 × 6");
});

test("tablero: los lunes abre en la semana actual si ya hay sesiones", () => {
  assert.equal(abreEnSemanaActual("2026-12-28", { j1: {} }), true); // lunes con sesiones
  assert.equal(abreEnSemanaActual("2026-12-28", {}), false); // lunes sin sesiones
  assert.equal(abreEnSemanaActual("2026-12-28", undefined), false);
  assert.equal(abreEnSemanaActual("2026-12-29", { j1: {} }), false); // martes: semana pasada
});

test("videoteca: busca, filtra por grupo y pone primero los que tienen video o nota", () => {
  const c = catalogo([], {
    plancha: { video: "https://youtu.be/abcdefghijk", nota: null },
    "dead-bug": { video: null, nota: "Lumbar apoyada" },
  });
  assert.deepEqual(videoteca(c, "", "").slice(0, 2).map((e) => e.id), ["plancha", "dead-bug"]);
  assert.equal(videoteca(c, "", "").length, c.length);
  assert.ok(videoteca(c, "", "core").every((e) => e.grupo === "core"));
  assert.deepEqual(videoteca(c, "BULGARA", "").map((e) => e.id), ["sentadilla-bulgara"]);
  assert.equal(videoteca(c, "bulgara", "core").length, 0);
});

test("faltanVideo separa los que se usan en rutinas", () => {
  const c = catalogo([], { banca: { video: "https://youtu.be/abcdefghijk", nota: null }, remo: { video: null, nota: "Espalda neutra" } });
  const linea = (ejercicioId) => ({ ejercicioId, series: 3, reps: 8 });
  const f = faltanVideo(c, [{ ejercicios: [linea("banca"), linea("remo")] }, { ejercicios: [linea("remo")] }]);
  assert.deepEqual(f.enRutinas.map((e) => e.id), ["remo"]);
  assert.equal(f.enRutinas.length + f.resto.length, c.length - 1);
});

test("busquedaYoutube codifica el nombre", () => {
  const u = new URL(busquedaYoutube("Subidas & 1/4"));
  assert.equal(u.hostname, "www.youtube.com");
  assert.match(u.searchParams.get("search_query"), /^Subidas & 1\/4 /);
});
