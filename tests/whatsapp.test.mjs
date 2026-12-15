// Tests del link a WhatsApp (números ficticios)
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { linkWhatsApp, numeroWhatsApp } from "../src/lib/whatsapp.ts";

describe("whatsapp: número internacional", () => {
  for (const [entrada, esperado] of [
    ["+54 9 11 5555-0000", "5491155550000"],
    ["+541155550000", "5491155550000"],
    ["11 5555-0000", "5491155550000"],
    ["011 15 5555-0000", "5491155550000"],
    ["15 5555-0000", "5491155550000"],
    ["5555-0000", "5491155550000"],
    ["(0221) 15 555-0000", "5492215550000"],
    ["0351 155 550000", "5493515550000"],
    ["+598 99 555 000", "59899555000"],
    ["0054 9 11 5555 0000", "5491155550000"],
  ]) {
    test(`"${entrada}" → ${esperado}`, () => assert.equal(numeroWhatsApp(entrada), esperado));
  }
  test("vacío o inválido → null", () => {
    for (const x of ["", null, undefined, "123", "abc"]) assert.equal(numeroWhatsApp(x), null);
  });
  test("link wa.me sin texto", () => assert.equal(linkWhatsApp("11 5555-0000"), "https://wa.me/5491155550000"));
});
