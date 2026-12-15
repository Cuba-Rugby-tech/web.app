import assert from "node:assert/strict";
import { test } from "node:test";

import { marcaDemo, partidosDemo, sesionesDemo, sesionesGimnasioDemo, sumarMeses } from "../src/lib/demo.ts";

const hoy = "2026-12-09"; // miércoles

test("sesionesDemo usa los horarios de la división, sin hoy ni días libres", () => {
  const s = sesionesDemo([{ dia: 3, hora: "20:00", lugar: "Núñez" }], { "2026-12-02": "" }, hoy, 2);
  assert.deepEqual(s.map((x) => x.fecha), ["2026-11-25"]);
});

test("sesionesDemo sin horarios usa martes y jueves 19:30", () => {
  const s = sesionesDemo(undefined, undefined, hoy, 1);
  assert.deepEqual(s.map((x) => `${x.fecha} ${x.hora}`), ["2026-12-03 19:30", "2026-12-08 19:30"]);
});

test("Diego queda justificado por lesión desde la lesión", () => {
  assert.deepEqual(marcaDemo("DEMO0002", 0, "2026-12-04", hoy), { estado: "justificado", motivo: "Lesión", lesion: true });
  assert.equal(marcaDemo("DEMO0002", 0, "2026-11-20", hoy).estado, "presente");
});

test("fechas en el pasado y meses", () => {
  assert.ok(sesionesGimnasioDemo(hoy).every((s) => s.fecha < hoy));
  assert.ok(partidosDemo(hoy).every((p) => p.fecha < hoy && p.rival.startsWith("DEMO ·")));
  assert.equal(sumarMeses("2026-01", -3), "2025-10");
});
