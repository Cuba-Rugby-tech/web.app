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
