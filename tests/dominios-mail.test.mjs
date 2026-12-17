// Tests del resumen de mails por dominio (mails ficticios)
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { dominioDe, esGoogle, resumirMails } from "../src/lib/dominiosMail.ts";

describe("dominiosMail", () => {
  test("dominio en minúsculas y sin espacios", () => {
    assert.equal(dominioDe(" Ana@GMAIL.com "), "gmail.com");
    assert.equal(dominioDe("sin-arroba"), "(sin dominio)");
    assert.equal(dominioDe("x@"), "(sin dominio)");
  });

  test("googlemail cuenta como Google", () => {
    assert.ok(esGoogle("googlemail.com"));
    assert.ok(!esGoogle("hotmail.com"));
  });

  test("resume por dominio y por división", () => {
    const div = { j1: "m19", j2: "plantel", j3: "m19" };
    const r = resumirMails(
      [
        { email: "a@gmail.com", jugadorId: "j1" },
        { email: "b@hotmail.com", jugadorId: "j2" },
        { email: "c@gmail.com", jugadorId: "j3" },
        { email: "d@yahoo.com.ar", jugadorId: "jx" },
      ],
      (id) => div[id],
      ["plantel", "m22", "m19"],
    );
    assert.equal(r.total, 4);
    assert.equal(r.google, 2);
    assert.equal(r.otros, 2);
    assert.deepEqual(r.dominios[0], { dominio: "gmail.com", cantidad: 2 });
    assert.deepEqual(
      r.divisiones.map((d) => [d.division, d.total, d.google]),
      [["plantel", 1, 0], ["m19", 2, 2], ["", 1, 0]],
    );
  });
});
