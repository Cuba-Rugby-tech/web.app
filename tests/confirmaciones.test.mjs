// Tests de la confirmación de partido (datos ficticios).
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { abierto, chicosDelLink, cierreDe, esperadoDelLink, limpiarMotivo, linkDesactualizado, LARGO_TOKEN, nombreEnLink, nuevoToken, resumenConfirmaciones } from "../src/lib/confirmaciones.ts";

describe("confirmaciones", () => {
  test("nombre en el link: nombre y apellido completos", () => {
    assert.equal(nombreEnLink(" Juan  Ignacio", "Pérez "), "Juan Ignacio Pérez");
    assert.equal(nombreEnLink("Tomás", ""), "Tomás");
  });

  test("esperado: toda la división, sin documento en los nombres visibles", () => {
    const e = esperadoDelLink(
      { fecha: "2026-12-20", hora: "08:30", rival: "CASI", condicion: "local", lugar: "VDM" },
      [{ id: "40111222", nombre: "Ana", apellido: "Bravo" }],
      "M15",
    );
    assert.deepEqual(e.nombres, { "40111222": "Ana Bravo" });
    assert.equal(e.partido.torneo, null);
    assert.equal(e.cierre.toISOString(), "2026-12-19T11:30:00.000Z");
  });

  test("cierre: 24 h antes, hora de Argentina", () => {
    assert.equal(cierreDe("2026-05-10", "10:30").toISOString(), "2026-05-09T13:30:00.000Z");
  });

  test("abierto hasta el cierre y si el staff no lo cerró", () => {
    const cierre = new Date("2026-05-09T13:30:00Z");
    assert.equal(abierto({ cierre, cerrado: false }, new Date("2026-05-09T13:29:00Z")), true);
    assert.equal(abierto({ cierre, cerrado: false }, new Date("2026-05-09T13:30:00Z")), false);
    assert.equal(abierto({ cierre, cerrado: true }, new Date("2026-05-01T00:00:00Z")), false);
  });

  test("token: largo fijo y solo letras y números", () => {
    const t = nuevoToken();
    assert.equal(t.length, LARGO_TOKEN);
    assert.match(t, /^[A-Za-z0-9]+$/);
    assert.notEqual(nuevoToken(), t);
  });

  test("motivo: recorta y vacío es null", () => {
    assert.equal(limpiarMotivo("  viaje  "), "viaje");
    assert.equal(limpiarMotivo("   "), null);
    assert.equal(limpiarMotivo("x".repeat(150)).length, 100);
  });

  test("resumen: cuenta solo a los chicos de la lista", () => {
    const r = resumenConfirmaciones(
      { a: "A", b: "B", c: "C", d: "D" },
      { a: { estado: "si" }, b: { estado: "no" }, c: { estado: "duda" }, z: { estado: "si" } },
    );
    assert.deepEqual(r, { si: 1, no: 1, duda: 1, sinRespuesta: 1, total: 4 });
  });

  test("alias: el documento no va en el link y cada chico conserva su alias", () => {
    let n = 0;
    const alias = () => `A${++n}`;
    const r1 = chicosDelLink({ "40111222": "Ana B.", "40333444": "Beto C." }, {}, alias);
    assert.deepEqual(r1.chicos, { A1: "Ana B.", A2: "Beto C." });
    assert.ok(!JSON.stringify(r1.chicos).includes("40111222"));
    const r2 = chicosDelLink({ "40333444": "Beto C.", "40555666": "Caro D." }, r1.mapa, alias);
    assert.deepEqual(r2.chicos, { A2: "Beto C.", A3: "Caro D." });
    assert.deepEqual(r2.mapa, { A1: "40111222", A2: "40333444", A3: "40555666" }); // Ana se conserva en el mapa
  });

  test("desactualizado si cambia el partido o la lista", () => {
    const partido = { fecha: "2026-05-10", hora: "10:30", rival: "SIC", condicion: "local", lugar: null, torneo: null };
    const actual = { equipo: "M12", cierre: new Date("2026-05-09T13:30:00Z"), chicos: { A1: "Ana B.", A2: "Beto C." }, partido };
    const mapa = { A1: "1", A2: "2" };
    const esp = { equipo: "M12", cierre: actual.cierre, partido: { ...partido }, nombres: { 2: "Beto C.", 1: "Ana B." } };
    assert.equal(linkDesactualizado(actual, mapa, esp), false);
    assert.equal(linkDesactualizado(actual, mapa, { ...esp, nombres: { 1: "Ana B." } }), true);
    assert.equal(linkDesactualizado(actual, mapa, { ...esp, partido: { ...partido, hora: "11:00" } }), true);
  });
});
