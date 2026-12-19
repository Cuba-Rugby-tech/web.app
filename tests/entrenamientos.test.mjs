// Tests unitarios del módulo Entrenamientos (datos ficticios)
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { filtrarEjerciciosCampo, nombreCategoria, normalizarCategoria, validarEjercicioCampo, videoValido } from "../src/lib/entrenamientos.ts";

const base = { nombre: "Rondo 4 vs 2", categoria: "destrezas", objetivo: "Pase bajo presión", descripcion: "", minutos: 10, jugadores: "6", video: null };

describe("biblioteca de ejercicios", () => {
  test("video: solo YouTube o Drive con https", () => {
    assert.ok(videoValido("https://www.youtube.com/watch?v=abc"));
    assert.ok(videoValido("https://youtu.be/abc"));
    assert.ok(videoValido("https://drive.google.com/file/d/x/view"));
    assert.ok(!videoValido("http://youtu.be/abc"));
    assert.ok(!videoValido("https://vimeo.com/1"));
    assert.ok(!videoValido("https://youtube.com.ejemplo.com/x"));
  });
  test("validar", () => {
    assert.equal(validarEjercicioCampo(base), null);
    assert.ok(validarEjercicioCampo({ ...base, nombre: " " }));
    assert.ok(validarEjercicioCampo({ ...base, categoria: "otra" }));
    assert.ok(validarEjercicioCampo({ ...base, categoria: "tecnica" })); // las anteriores ya no se guardan
    assert.ok(validarEjercicioCampo({ ...base, minutos: 0 }));
    assert.ok(validarEjercicioCampo({ ...base, video: "https://ejemplo.com" }));
  });
  test("filtrar por texto sin acentos y categoría, ordenado por nombre", () => {
    const l = [
      { ...base, id: "1", nombre: "Scrum vivo", categoria: "scrum", objetivo: "Empuje" },
      { ...base, id: "2", nombre: "Rondo 4 vs 2" },
      { ...base, id: "3", nombre: "Line de 5", categoria: "line", objetivo: "Salto y elevación" },
      { ...base, id: "4", nombre: "Line de 7", categoria: "line" },
    ];
    assert.deepEqual(filtrarEjerciciosCampo(l, "", "line").map((e) => e.id), ["3", "4"]);
    assert.deepEqual(filtrarEjerciciosCampo(l, "elevacion", "").map((e) => e.id), ["3"]);
    assert.equal(nombreCategoria("mgj"), "MGJ");
  });
  test("categorías anteriores se traducen a las nuevas", () => {
    const t = { entrada: "fisica", tecnica: "destrezas", contacto: "defensa", ataque: "mgj", fijas: "scrum", juego: "juego", acondicionamiento: "fisica", calma: "fisica" };
    for (const [vieja, nueva] of Object.entries(t)) assert.equal(normalizarCategoria(vieja), nueva, vieja);
    assert.equal(normalizarCategoria("line"), "line");
    assert.equal(nombreCategoria("ataque"), "MGJ");
  });
});

import { idPlan, kpisEntrenamiento, sesionesDelMes, planAnterior, resumenPlan, validarPlan } from "../src/lib/entrenamientos.ts";

const bloque = (extra = {}) => ({ ejercicioId: "e1", nombre: "Rondo", categoria: "destrezas", minutos: 10, nota: "", ...extra });

describe("plan por sesión", () => {
  test("id igual al de la sesión de presentismo", () => assert.equal(idPlan("m19", "2026-12-08", "19:00"), "m19_2026-12-08_19-00"));
  test("validar", () => {
    assert.ok(validarPlan([]));
    assert.equal(validarPlan([bloque()]), null);
    assert.ok(validarPlan([bloque({ minutos: 0 })]));
    assert.ok(validarPlan([bloque({ nombre: " " })]));
    assert.ok(validarPlan([bloque({ categoria: "x" })]));
  });
  test("resumen: minutos por categoría y ejercicios sin repetir", () => {
    const r = resumenPlan([bloque(), bloque({ minutos: 5 }), bloque({ ejercicioId: null, nombre: "Charla", categoria: "fisica", minutos: 5 })]);
    assert.deepEqual(r, { minutos: { destrezas: 15, fisica: 5 }, ejercicios: ["e1"] });
  });
  test("KPIs del mes: % planificados, minutos por categoría y más usados", () => {
    const planes = {
      "m19_2026-12-01_19-00": { minutos: { tecnica: 30, fijas: 20 }, ejercicios: ["e1", "e2"] }, // categorías anteriores
      "m19_2026-12-03_19-00": { minutos: { scrum: 40 }, ejercicios: ["e2"] },
    };
    const k = kpisEntrenamiento(planes, ["m19_2026-12-01_19-00", "m19_2026-12-03_19-00", "m19_2026-12-08_19-00", "m19_2026-12-10_19-00"]);
    assert.equal(k.pct, 50);
    assert.deepEqual(k.minutos, [{ categoria: "scrum", minutos: 60 }, { categoria: "destrezas", minutos: 30 }]);
    assert.equal(k.total, 90);
    assert.deepEqual(k.masUsados, [{ ejercicioId: "e2", veces: 2 }, { ejercicioId: "e1", veces: 1 }]);
    assert.equal(kpisEntrenamiento({}, []).pct, null);
  });
  test("plan anterior", () => {
    assert.equal(planAnterior(["m19_2026-12-01_19-00", "m19_2026-12-03_19-00", "m19_2026-12-10_19-00"], "m19_2026-12-08_19-00"), "m19_2026-12-03_19-00");
    assert.equal(planAnterior(["m19_2026-12-10_19-00"], "m19_2026-12-08_19-00"), null);
  });
});

test("sesiones del mes desde los horarios, sin días libres y hasta una fecha", () => {
  const hs = [{ dia: 2, hora: "19:00", lugar: "Núñez" }, { dia: 4, hora: "19:00", lugar: "Núñez" }];
  // dic-2026: martes 1, 8, 15…; jueves 3, 10…
  const s = sesionesDelMes("m19", hs, { "2026-12-08": "Feriado" }, "2026-12", "2026-12-10");
  assert.deepEqual(s.map((x) => x.id), ["m19_2026-12-01_19-00", "m19_2026-12-03_19-00", "m19_2026-12-10_19-00"]);
});

import { cargaEjercicios, editaEjercicio, videoEmbebido } from "../src/lib/entrenamientos.ts";

describe("videoteca: links embebibles", () => {
  test("YouTube: watch, youtu.be, shorts, con minuto", () => {
    const yt = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
    assert.equal(videoEmbebido("https://www.youtube.com/watch?v=dQw4w9WgXcQ")?.embed, yt);
    assert.equal(videoEmbebido("https://youtu.be/dQw4w9WgXcQ")?.embed, yt);
    assert.equal(videoEmbebido("https://m.youtube.com/shorts/dQw4w9WgXcQ")?.embed, yt);
    assert.equal(videoEmbebido("https://youtu.be/dQw4w9WgXcQ?t=90")?.embed, `${yt}?start=90`);
    assert.equal(videoEmbebido("https://youtu.be/dQw4w9WgXcQ")?.miniatura, "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");
  });
  test("Drive: /file/d/ID/view y open?id=ID; sin miniatura", () => {
    const d = videoEmbebido("https://drive.google.com/file/d/1AbC_dEf-123/view?usp=sharing");
    assert.equal(d?.embed, "https://drive.google.com/file/d/1AbC_dEf-123/preview");
    assert.equal(d?.miniatura, null);
    assert.equal(videoEmbebido("https://drive.google.com/open?id=1AbC_dEf-123")?.fuente, "drive");
  });
  test("links que no se reconocen", () => {
    assert.equal(videoEmbebido("https://www.youtube.com/@canal"), null);
    assert.equal(videoEmbebido("https://drive.google.com/drive/folders"), null);
    assert.equal(videoEmbebido("https://ejemplo.com/v.mp4"), null);
    assert.equal(videoEmbebido("no es un link"), null);
  });
});

describe("videoteca: permisos", () => {
  test("cargan AT, staff, manager, Capitanía y admin", () => {
    for (const rol of ["at", "staff", "manager", "coordinacion", "admin"]) assert.ok(cargaEjercicios({ rol }), rol);
    for (const rol of ["preparador", "medico", "jugador"]) assert.ok(!cargaEjercicios({ rol }), rol);
  });
  test("staff y manager editan solo lo suyo", () => {
    assert.ok(editaEjercicio({ rol: "staff" }, "u1", { creadoPor: "u1" }));
    assert.ok(!editaEjercicio({ rol: "manager" }, "u1", { creadoPor: "u2" }));
    assert.ok(!editaEjercicio({ rol: "staff" }, "u1", { creadoPor: null }));
    assert.ok(editaEjercicio({ rol: "coordinacion" }, "u1", { creadoPor: "u2" }));
  });
});

import { agendaAT, mesesAgenda, sinPlan } from "../src/lib/inicioAT.ts";

describe("agenda del AT", () => {
  // 2026-12-14 es lunes: martes 15 y jueves 17
  const div = (id, planificadas = []) => ({ id, horarios: [{ dia: 2, hora: "19:00", lugar: "Núñez" }, { dia: 4, hora: "19:00", lugar: "Núñez" }], planificadas: new Set(planificadas) });
  const partido = (x) => ({ divisionId: "m19", fecha: "2026-12-19", hora: "15:30", rival: "CASI", condicion: "local", estado: "programado", lugar: null, ...x });

  test("entrenamientos con estado del plan, partidos y citas, ordenados", () => {
    const a = agendaAT({
      hoy: "2026-12-14", dias: 7,
      divisiones: [div("m19", ["m19_2026-12-15_19-00"])],
      partidos: [partido(), partido({ fecha: "2026-12-30" }), partido({ fecha: "2026-12-18", estado: "suspendido" })],
      citas: [{ divisionId: "m19", fecha: "2026-12-16", hora: "18:00", lugar: "Club", jugadorNombre: "Uno, Jug" }, { divisionId: "m19", fecha: "2026-12-10", hora: "18:00", lugar: "Club", jugadorNombre: null }],
    });
    assert.deepEqual(a.map((x) => `${x.fecha} ${x.tipo}`), ["2026-12-15 entrenamiento", "2026-12-16 cita", "2026-12-17 entrenamiento", "2026-12-19 partido"]);
    assert.equal(a[0].planificado, true);
    assert.equal(a[0].planId, "m19_2026-12-15_19-00");
    assert.equal(a[2].planificado, false);
    assert.equal(a[1].texto, "Video · Uno, Jug");
    assert.equal(sinPlan(a), 1);
  });

  test("días libres y meses que cubre", () => {
    const a = agendaAT({ hoy: "2026-12-14", dias: 7, divisiones: [{ ...div("m19"), libres: { "2026-12-17": "" } }], partidos: [], citas: [] });
    assert.deepEqual(a.map((x) => x.fecha), ["2026-12-15"]);
    assert.deepEqual(mesesAgenda("2026-12-25"), ["2026-12", "2027-01"]);
    assert.deepEqual(mesesAgenda("2026-12-01"), ["2026-12"]);
  });
});
