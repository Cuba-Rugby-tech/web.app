// Tests de gestión de usuarios con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { armarAutorizacion, mapearPersonas, ordenarUsuarios, pendientes } from "../src/lib/usuarios.ts";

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
