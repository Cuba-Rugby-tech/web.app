// Tests de los módulos del jugador por división.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { moduloActivo, visibilidadJugador } from "../src/lib/modulos.ts";

describe("módulos del jugador", () => {
  test("sin configurar: prendidos, salvo Infantiles", () => {
    assert.equal(moduloActivo("plantel", undefined, "gimnasio"), true);
    assert.equal(moduloActivo("m15", undefined, "tests"), true);
    assert.equal(moduloActivo("m14", undefined, "gimnasio"), false);
    assert.equal(moduloActivo("m6", {}, "nutricion"), false);
  });

  test("lo configurado manda", () => {
    assert.equal(moduloActivo("m19", { gimnasio: false }, "gimnasio"), false);
    assert.equal(moduloActivo("m12", { tests: true }, "tests"), true);
    assert.equal(moduloActivo("m12", { tests: true }, "gimnasio"), false);
  });

  test("el presente sigue el ajuste de QR de la división", () => {
    assert.equal(visibilidadJugador("m19", {}).presente, true);
    assert.equal(visibilidadJugador("m15", {}).presente, false);
    assert.equal(visibilidadJugador("m15", { qr: true }).presente, true);
    assert.deepEqual(visibilidadJugador("m10", undefined), { gimnasio: false, nutricion: false, tests: false, presente: false });
  });
});
