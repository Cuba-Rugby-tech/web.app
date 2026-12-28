// Tests de gestión de usuarios con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { armarAutorizacion, emailValido, mapearPersonas, normalizarEmail, ordenarUsuarios, pendientes, personaExterna } from "../src/lib/usuarios.ts";

describe("directorio", () => {
  test("mapea la respuesta de People API", () => {
    const r = mapearPersonas({
      people: [
        {
          names: [{ displayName: "Ana Gómez" }],
          emailAddresses: [{ value: "ana.personal@gmail.com" }, { value: "Ana.Gomez@Club.org.ar" }],
          photos: [{ url: "https://foto/default", default: true }, { url: "https://foto/real" }],
          organizations: [{ title: "Preparadora física", department: "Rugby" }],
        },
        { names: [{ displayName: "Sin email" }] },
        { names: [{ displayName: "Externo" }], emailAddresses: [{ value: "externo@gmail.com" }] },
      ],
    }, "club.org.ar");
    assert.deepEqual(r, [
      { nombre: "Ana Gómez", email: "ana.gomez@club.org.ar", foto: "https://foto/real", cargo: "Preparadora física · Rugby" },
    ]);
  });
  test("respuesta vacía", () => assert.deepEqual(mapearPersonas({}, "club.org.ar"), []));
});

describe("autorización", () => {
  const persona = { nombre: "Ana", email: "Ana@Ejemplo.com" };
  test("staff sin divisiones → error", () => assert.ok("error" in armarAutorizacion(persona, "staff", [])));
  test("manager y AT sin divisiones → error", () => {
    assert.ok("error" in armarAutorizacion(persona, "manager", []));
    assert.ok("error" in armarAutorizacion(persona, "at", []));
  });
  test("AT con divisiones", () =>
    assert.deepEqual(armarAutorizacion(persona, "at", ["m19"]), { email: "ana@ejemplo.com", nombre: "Ana", rol: "at", divisiones: ["m19"] }));
  test("staff con divisiones ordenadas y email en minúsculas", () =>
    assert.deepEqual(armarAutorizacion(persona, "staff", ["m21", "mayores"]), {
      email: "ana@ejemplo.com", nombre: "Ana", rol: "staff", divisiones: ["m21", "mayores"],
    }));
  test("coordinación sin divisiones", () =>
    assert.deepEqual(armarAutorizacion(persona, "coordinacion", ["m21"]), {
      email: "ana@ejemplo.com", nombre: "Ana", rol: "coordinacion",
    }));
});

describe("listados", () => {
  const usuarios = [
    { uid: "1", email: "z@e.com", nombre: "Zoe", rol: "staff" },
    { uid: "2", email: "a@e.com", nombre: "Ana", rol: "jugador" },
    { uid: "3", email: "b@e.com", nombre: "Beto", rol: "admin" },
    { uid: "4", email: "c@e.com", nombre: "Carla", rol: "staff" },
  ];
  test("pendientes: autorizados que todavía no entraron", () =>
    assert.deepEqual(
      pendientes([{ email: "Z@e.com", nombre: "Zoe", rol: "staff" }, { email: "n@e.com", nombre: "N", rol: "coordinacion" }], usuarios)
        .map((a) => a.email),
      ["n@e.com"],
    ));
  test("ordena por rol y nombre", () =>
    assert.deepEqual(ordenarUsuarios(usuarios).map((u) => u.nombre), ["Beto", "Carla", "Zoe", "Ana"]));
});

describe("persona fuera del directorio", () => {
  test("normaliza y valida el email", () => {
    assert.equal(normalizarEmail("  Pepe.Ficticio@Gmail.COM "), "pepe.ficticio@gmail.com");
    assert.ok(emailValido(" pepe@ejemplo.com "));
    for (const e of ["", "pepe", "pepe@", "pepe@ejemplo", "pe pe@ejemplo.com"]) assert.equal(emailValido(e), false, e);
  });
  test("arma la persona con email normalizado y nombre", () =>
    assert.deepEqual(personaExterna(" Pepe@Gmail.com ", " Pepe Ficticio ", [], []), { nombre: "Pepe Ficticio", email: "pepe@gmail.com" }));
  test("email inválido o nombre vacío → error", () => {
    assert.ok("error" in personaExterna("pepe", "Pepe", [], []));
    assert.ok("error" in personaExterna("pepe@gmail.com", "   ", [], []));
  });
  test("ya es usuario o ya está autorizado → error", () => {
    assert.ok("error" in personaExterna("pepe@gmail.com", "Pepe", [{ email: "Pepe@Gmail.com" }], []));
    assert.ok("error" in personaExterna("pepe@gmail.com", "Pepe", [], [{ email: "pepe@gmail.com" }]));
  });
  test("se combina con armarAutorizacion", () => {
    const p = personaExterna("pepe@gmail.com", "Pepe", [], []);
    assert.deepEqual(armarAutorizacion(p, "medico", []), { email: "pepe@gmail.com", nombre: "Pepe", rol: "medico" });
  });
});
