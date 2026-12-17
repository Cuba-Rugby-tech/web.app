// Tests de normalización de BD.UAR con datos ficticios (regla de oro: nunca datos reales).
// Uso: npm run test:unit
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  capitalizarNombre,
  comparar,
  divisionDesdeCategoria,
  normalizarDocumento,
  normalizarEstatura,
  normalizarFecha,
  normalizarFilas,
  normalizarObraSocial,
  normalizarPeso,
  normalizarPuesto,
  respetarEdicionesDelJugador,
} from "../src/lib/importacion/bduar.ts";

const filaBase = {
  Union: "URBA", Club: "C.U.B.A.", Documento: "12345678", Apellido: " PÉREZ ", Nombre: "juan",
  "Fecha Nac.": "2000-01-31", "Jug/Ref": "Jugador", Categoria: "Mayores", Sexo: "M",
  "O.Social": "OSDE 123 456", Peso: "95kg", Estatura: "1,88", Puesto: "12 - Centro",
  Email: "Juan.Perez@Ejemplo.com", "Tel.Emergencia": "", Celular: "11 2233-4455", "Ult.fichaje": "2026",
};

describe("documento", () => {
  test("DNI con o sin puntos", () => {
    assert.deepEqual(normalizarDocumento("12345678"), { id: "12345678", tipo: "DNI" });
    assert.deepEqual(normalizarDocumento("12.345.678"), { id: "12345678", tipo: "DNI" });
  });
  test("pasaporte con prefijo PAS-", () => {
    assert.deepEqual(normalizarDocumento("ab 123456"), { id: "PAS-AB123456", tipo: "PAS" });
    assert.deepEqual(normalizarDocumento("PAS-XY98765"), { id: "PAS-XY98765", tipo: "PAS" });
  });
  test("inválidos", () => {
    assert.equal(normalizarDocumento(""), null);
    assert.equal(normalizarDocumento("123"), null);
    assert.equal(normalizarDocumento("12$45678"), null);
  });
});

describe("peso", () => {
  for (const [entrada, esperado] of [
    ["95", 95], ["95kg", 95], ["95 KG", 95], ["85,3", 85.3], ["85.3 Kg", 85.3], ["110 km", 110], ["95k", 95],
  ]) {
    test(`"${entrada}" → ${esperado}`, () => assert.equal(normalizarPeso(entrada).valor, esperado));
  }
  test("fuera de rango o vacío → advertencia", () => {
    assert.equal(normalizarPeso("1,85").valor, null);
    assert.ok(normalizarPeso("1,85").advertencia);
    assert.ok(normalizarPeso("").advertencia);
  });
});

describe("estatura (en metros)", () => {
  for (const [entrada, esperado] of [
    ["1.88", 1.88], ["1,88", 1.88], ["188", 1.88], ["188 cm", 1.88], ["1,88 mts", 1.88],
    ["1:88", 1.88], ["1'88", 1.88], ["1 88", 1.88], ["1;88", 1.88], ["1-88", 1.88], ["1, 88", 1.88],
    ["1,9m", 1.9], ["185.5", 1.86],
  ]) {
    test(`"${entrada}" → ${esperado}`, () => assert.equal(normalizarEstatura(entrada).valor, esperado));
  }
  test("ilegible o fuera de rango → advertencia", () => {
    assert.ok(normalizarEstatura("").advertencia);
    assert.ok(normalizarEstatura("18").advertencia);
  });
});

describe("nombres", () => {
  for (const [entrada, esperado] of [
    ["ACRICH PERALTA ALVEAR", "Acrich Peralta Alvear"],
    ["nicanor", "Nicanor"],
    ["  juan   MARTÍN ", "Juan Martín"],
    ["DE LA FUENTE", "De la Fuente"],
    ["garcía del río", "García del Río"],
    ["o'farrell", "O'Farrell"],
    ["pérez-alvear", "Pérez-Alvear"],
    ["ÑANCO", "Ñanco"],
  ]) {
    test(`"${entrada}" → "${esperado}"`, () => assert.equal(capitalizarNombre(entrada), esperado));
  }
});

describe("otros campos", () => {
  test("puesto", () => {
    assert.deepEqual(normalizarPuesto("12 - Centro"), { numero: 12, nombre: "Centro" });
    assert.deepEqual(normalizarPuesto("01 - Pilar izquierdo"), { numero: 1, nombre: "Pilar izquierdo" });
    assert.deepEqual(normalizarPuesto("Primera linea"), { numero: null, nombre: "Primera línea" });
  });
  test("categoría UAR → división del club", () => {
    assert.equal(divisionDesdeCategoria("Mayores"), "plantel");
    for (const c of ["M22", "M21", "M20"]) assert.equal(divisionDesdeCategoria(c), "m22");
    for (const c of ["M19", "M18"]) assert.equal(divisionDesdeCategoria(c), "m19");
    assert.equal(divisionDesdeCategoria("M17"), "m17");
    assert.equal(divisionDesdeCategoria("M15"), "m15");
    for (const c of ["M14", "M10", "M6"]) assert.equal(divisionDesdeCategoria(c), c.toLowerCase());
    assert.equal(divisionDesdeCategoria("M5"), null);
  });
  test("fecha", () => {
    assert.equal(normalizarFecha("2000-01-31"), "2000-01-31");
    assert.equal(normalizarFecha("31/1/2000"), "2000-01-31");
    assert.equal(normalizarFecha("cualquier cosa"), null);
  });
  test("obra social", () => {
    assert.deepEqual(normalizarObraSocial("Osde  123 456"), { nombre: "OSDE", numero: "123456" });
    assert.deepEqual(normalizarObraSocial("Swiss Medical PON"), { nombre: "SWISS MEDICAL PON", numero: "" });
  });
});

describe("fila completa", () => {
  test("normaliza todos los campos", () => {
    const [r] = normalizarFilas([filaBase]);
    assert.equal(r.errores.length, 0);
    assert.equal(r.jugador.id, "12345678");
    assert.equal(r.jugador.apellido, "Pérez");
    assert.equal(r.jugador.nombre, "Juan");
    assert.equal(r.jugador.divisionActual, "plantel");
    assert.equal(r.jugador.categoriaUAR, "Mayores");
    assert.equal(r.privado.email, "juan.perez@ejemplo.com");
    assert.equal(r.privado.celular, "1122334455");
    assert.deepEqual(r.medicion, { pesoKg: 95, estaturaM: 1.88 });
    assert.ok(r.advertencias.includes("Sin teléfono de emergencia"));
  });

  test("documento inválido o categoría desconocida → error", () => {
    const [a, b] = normalizarFilas([{ ...filaBase, Documento: "x" }, { ...filaBase, Categoria: "M5" }]);
    assert.equal(a.jugador, null);
    assert.ok(a.errores.length > 0);
    assert.ok(b.errores.some((e) => e.startsWith("Categoría")));
  });

  test("documento repetido → error; email compartido → advertencia", () => {
    const res = normalizarFilas([
      filaBase,
      { ...filaBase },
      { ...filaBase, Documento: "87654321" },
    ]);
    assert.ok(res[0].errores.includes("Documento repetido en el archivo"));
    assert.ok(res[2].advertencias.some((a) => a.startsWith("Email compartido")));
    assert.equal(res[2].emailCompartido, true);
  });
});

describe("comparación", () => {
  const [r] = normalizarFilas([filaBase]);
  test("nuevo", () => assert.equal(comparar(r, undefined).estado, "nuevo"));
  test("sin cambios", () => {
    const { id, ...jugador } = r.jugador; void id;
    assert.equal(comparar(r, { jugador, privado: r.privado }).estado, "sinCambios");
  });
  test("actualizado con detalle de campos", () => {
    const { id, ...jugador } = r.jugador; void id;
    const res = comparar(r, { jugador: { ...jugador, divisionActual: "m22" }, privado: r.privado });
    assert.equal(res.estado, "actualizado");
    assert.deepEqual(res.cambios, ["divisionActual"]);
  });

  test("si el jugador editó su celular, BD.UAR no lo pisa", () => {
    const { id, ...jugador } = r.jugador; void id;
    const existente = { jugador, privado: { ...r.privado, celular: "1199998888", celularPropio: true } };
    const g = respetarEdicionesDelJugador(r, existente);
    assert.equal(g.privado.celular, "1199998888");
    assert.equal(comparar(g, existente).estado, "sinCambios");
    // sin la marca, gana BD.UAR
    const sinMarca = { jugador, privado: { ...r.privado, celular: "1199998888" } };
    assert.deepEqual(comparar(respetarEdicionesDelJugador(r, sinMarca), sinMarca).cambios, ["celular"]);
  });
});

describe("migración de estructura", async () => {
  const { MIGRACION_DIVISIONES, equipoMigrado, EQUIPOS_INICIALES, slug } = await import("../src/lib/estructura.ts");
  test("divisiones viejas → nuevas", () => {
    assert.equal(MIGRACION_DIVISIONES.mayores, "plantel");
    assert.equal(MIGRACION_DIVISIONES.m20, "m22");
    assert.equal(MIGRACION_DIVISIONES.m18, "m19");
  });
  test("equipos de Mayores pasan al Plantel", () => {
    assert.equal(equipoMigrado("mayores-pre-a"), "plantel-pre-a");
    assert.equal(equipoMigrado(null), null);
    assert.equal(equipoMigrado("m19-a"), "m19-a");
  });
  test("equipos iniciales del Plantel: Primera, Intermedia y Pre A a F", () => {
    assert.deepEqual(EQUIPOS_INICIALES.plantel.map((e) => e.id), [
      "plantel-primera", "plantel-intermedia", "plantel-pre-a", "plantel-pre-b",
      "plantel-pre-c", "plantel-pre-d", "plantel-pre-e", "plantel-pre-f",
    ]);
    assert.equal(slug("M17 Á  B"), "m17-a-b");
  });
});

describe("ramas", async () => {
  const { RAMAS, DIVISIONES, ramaDeDivision } = await import("../src/lib/estructura.ts");
  test("cada división está en una sola rama", () => {
    const todas = RAMAS.flatMap((r) => r.divisiones);
    assert.deepEqual([...todas].sort(), DIVISIONES.map((d) => d.id).sort());
    assert.equal(new Set(todas).size, todas.length);
  });
  test("M22 en Plantel; M19 a M15 en Juveniles; M14 a M6 en Infantiles", () => {
    assert.equal(ramaDeDivision("m22").id, "plantel");
    assert.equal(ramaDeDivision("m15").id, "juveniles");
    assert.equal(ramaDeDivision("m14").id, "infantiles");
    assert.equal(ramaDeDivision("m6").id, "infantiles");
  });
});
