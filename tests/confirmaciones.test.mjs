// Tests de la confirmación de partido (datos ficticios).
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { abierto, chicosDelLink, cierreDe, citacionInicial, esperadoDelLink, idConvocatoria, limpiarMotivo, linkDesactualizado, LARGO_TOKEN, nombreEnLink, nuevoToken, resumenConfirmaciones } from "../src/lib/confirmaciones.ts";

describe("confirmaciones", () => {
  test("nombre en el link: nombre y apellido completos", () => {
    assert.equal(nombreEnLink(" Juan  Ignacio", "Pérez "), "Juan Ignacio Pérez");
    assert.equal(nombreEnLink("Tomás", ""), "Tomás");
  });

  const delDia = [
    { equipoId: "m15-b", fecha: "2026-12-20", hora: "10:00", rival: "SIC", rivalId: "sic", condicion: "visitante", lugar: "Boulogne", mapa: null },
    { equipoId: "m15-a", fecha: "2026-12-20", hora: "08:30", rival: "CASI", rivalId: "casi", condicion: "local", lugar: "VDM", mapa: "https://maps.app.goo.gl/x" },
  ];
  const nombreEquipo = (id) => ({ "m15-a": "M15-A", "m15-b": "M15-B" })[id];

  test("convocatoria: una por división y día; citación inicial del primer partido", () => {
    assert.equal(idConvocatoria("m15", "2026-12-20"), "m15_2026-12-20");
    assert.deepEqual(citacionInicial(delDia, "2026-12-20"), { fecha: "2026-12-20", hora: "08:30", lugar: "VDM", mapa: "https://maps.app.goo.gl/x" });
    assert.equal(citacionInicial([], "2026-12-20").fecha, "2026-12-20");
  });

  test("esperado: partidos del día por hora y toda la división, sin documento en los nombres visibles", () => {
    const e = esperadoDelLink(delDia, nombreEquipo, [{ id: "40111222", nombre: "Ana", apellido: "Bravo" }], "M15");
    assert.deepEqual(e.partidos.map((p) => `${p.hora} ${p.equipo} ${p.rival}`), ["08:30 M15-A CASI", "10:00 M15-B SIC"]);
    assert.deepEqual(e.nombres, { "40111222": "Ana Bravo" });
    assert.equal(e.division, "M15");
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

  test("desactualizado si cambian los partidos del día o la lista", () => {
    const esp = esperadoDelLink(delDia, nombreEquipo, [{ id: "1", nombre: "Ana", apellido: "B." }, { id: "2", nombre: "Beto", apellido: "C." }], "M15");
    const actual = { division: "M15", partidos: esp.partidos, chicos: { A2: "Beto C.", A1: "Ana B." } };
    const mapa = { A1: "1", A2: "2" };
    assert.equal(linkDesactualizado(actual, mapa, esp), false);
    assert.equal(linkDesactualizado(actual, mapa, { ...esp, nombres: { 1: "Ana B." } }), true);
    assert.equal(linkDesactualizado(actual, mapa, { ...esp, partidos: esp.partidos.slice(1) }), true);
  });

});

describe("quién vino y KPIs", async () => {
  const { asistenciaInicial, esInfantil, idConfirmacionesMes, kpisConfirmacion, resumenPartido, sumarResumenes } = await import("../src/lib/confirmaciones.ts");

  test("solo infantiles (M14 a M6)", () => {
    for (const d of ["m14", "m10", "m6"]) assert.equal(esInfantil(d), true);
    for (const d of ["m15", "m19", "plantel", "m5", "m22"]) assert.equal(esInfantil(d), false);
  });

  test("asistencia inicial: tildados los que dijeron Sí", () => {
    assert.deepEqual(asistenciaInicial({ a: "si", b: "no", c: undefined }), { a: true, b: false, c: false });
  });

  test("resumen: bajas = dijeron Sí y no vinieron; vino sin confirmar aparte", () => {
    const r = resumenPartido({ a: "si", b: "si", c: "no", d: "duda", e: undefined }, { a: true, b: false, d: true, e: true });
    assert.deepEqual(r, { total: 5, si: 2, no: 1, duda: 1, sinRespuesta: 1, vinieron: 3, bajas: 1, sinConfirmar: 2 });
    assert.deepEqual(kpisConfirmacion(r), { confirmados: 40, respuesta: 80, bajas: 1, pctBajas: 50 });
  });

  test("suma de partidos y KPIs sin datos", () => {
    const r = resumenPartido({ a: "si" }, { a: true });
    assert.equal(sumarResumenes([r, r]).si, 2);
    assert.deepEqual(kpisConfirmacion(sumarResumenes([])), { confirmados: null, respuesta: null, bajas: 0, pctBajas: null });
    assert.equal(idConfirmacionesMes("m12", "2026-12-20"), "m12_2026-12");
  });
});
