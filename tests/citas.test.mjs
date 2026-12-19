// Tests de las citas con datos ficticios.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { proximasActividades } from "../src/lib/agenda.ts";
import { gestionaCitas, proximas, tiposDe, validarCita } from "../src/lib/citas.ts";

const cita = (x = {}) => ({
  tipo: "test", divisionId: "m19", jugadorId: null, jugadorNombre: null, fecha: "2026-12-20", hora: "18:00", lugar: "Gimnasio", nota: "", ...x,
});

describe("citas", () => {
  test("cada rol gestiona su tipo; el admin, todos", () => {
    assert.deepEqual(tiposDe("preparador"), ["test"]);
    assert.deepEqual(tiposDe("medico"), ["medica"]);
    assert.deepEqual(tiposDe("nutricionista"), ["nutricion"]);
    assert.deepEqual(tiposDe("admin"), ["test", "medica", "nutricion"]);
    assert.equal(gestionaCitas({ rol: "staff" }), false);
    assert.equal(gestionaCitas({ rol: "jugador" }), false);
  });

  test("valida fecha, hora, lugar y nota", () => {
    const hoy = "2026-12-18";
    assert.equal(validarCita(cita(), hoy), null);
    assert.match(validarCita(cita({ fecha: "2026-12-17" }), hoy), /pasada/);
    assert.match(validarCita(cita({ hora: "25:00" }), hoy), /Hora/);
    assert.match(validarCita(cita({ lugar: "  " }), hoy), /lugar/);
    assert.match(validarCita(cita({ nota: "x".repeat(101) }), hoy), /nota/);
  });

  test("próximas, ordenadas por fecha y hora", () => {
    const cs = [cita({ fecha: "2026-12-21" }), cita({ fecha: "2026-12-10" }), cita({ fecha: "2026-12-20", hora: "09:00" })];
    assert.deepEqual(proximas(cs, "2026-12-18").map((c) => `${c.fecha} ${c.hora}`), ["2026-12-20 09:00", "2026-12-21 18:00"]);
  });

  test("entran en la agenda del jugador dentro del rango", () => {
    const a = proximasActividades({
      hoy: "2026-12-18", dias: 7, horarios: [], partidos: [],
      citas: [cita({ tipo: "medica", nota: "Venir en ayunas" }), cita({ fecha: "2026-12-30" })],
    });
    assert.equal(a.length, 1);
    assert.equal(a[0].tipo, "cita");
    assert.equal(a[0].texto, "Control médico / análisis");
    assert.equal(a[0].nota, "Venir en ayunas");
  });
});
