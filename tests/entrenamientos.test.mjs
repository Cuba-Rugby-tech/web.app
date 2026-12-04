// Tests unitarios del módulo Entrenamientos (datos ficticios)
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { filtrarEjerciciosCampo, nombreCategoria, validarEjercicioCampo, videoValido } from "../src/lib/entrenamientos.ts";

const base = { nombre: "Rondo 4 vs 2", categoria: "tecnica", objetivo: "Pase bajo presión", descripcion: "", minutos: 10, jugadores: "6", video: null };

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
    assert.ok(validarEjercicioCampo({ ...base, minutos: 0 }));
    assert.ok(validarEjercicioCampo({ ...base, video: "https://ejemplo.com" }));
  });
  test("filtrar por texto sin acentos y categoría, ordenado por nombre", () => {
    const l = [
      { ...base, id: "1", nombre: "Scrum vivo", categoria: "fijas", objetivo: "Empuje" },
      { ...base, id: "2", nombre: "Rondo 4 vs 2" },
      { ...base, id: "3", nombre: "Line de 5", categoria: "fijas", objetivo: "Salto y elevación" },
    ];
    assert.deepEqual(filtrarEjerciciosCampo(l, "", "fijas").map((e) => e.id), ["3", "1"]);
    assert.deepEqual(filtrarEjerciciosCampo(l, "elevacion", "").map((e) => e.id), ["3"]);
    assert.equal(nombreCategoria("fijas"), "Formaciones fijas");
  });
});

import { idPlan, kpisEntrenamiento, sesionesDelMes, planAnterior, resumenPlan, validarPlan } from "../src/lib/entrenamientos.ts";

const bloque = (extra = {}) => ({ ejercicioId: "e1", nombre: "Rondo", categoria: "tecnica", minutos: 10, nota: "", ...extra });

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
    const r = resumenPlan([bloque(), bloque({ minutos: 5 }), bloque({ ejercicioId: null, nombre: "Charla", categoria: "calma", minutos: 5 })]);
    assert.deepEqual(r, { minutos: { tecnica: 15, calma: 5 }, ejercicios: ["e1"] });
  });
  test("KPIs del mes: % planificados, minutos por categoría y más usados", () => {
    const planes = {
      "m19_2026-12-01_19-00": { minutos: { tecnica: 30, fijas: 20 }, ejercicios: ["e1", "e2"] },
      "m19_2026-12-03_19-00": { minutos: { fijas: 40 }, ejercicios: ["e2"] },
    };
    const k = kpisEntrenamiento(planes, ["m19_2026-12-01_19-00", "m19_2026-12-03_19-00", "m19_2026-12-08_19-00", "m19_2026-12-10_19-00"]);
    assert.equal(k.pct, 50);
    assert.deepEqual(k.minutos, [{ categoria: "fijas", minutos: 60 }, { categoria: "tecnica", minutos: 30 }]);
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
