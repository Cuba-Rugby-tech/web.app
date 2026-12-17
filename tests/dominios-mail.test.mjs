// Tests del resumen de mails por dominio (mails ficticios)
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { dominioDe, dominiosAVerificar, esGmail, mxEsGoogle, resumirMails } from "../src/lib/dominiosMail.ts";

describe("dominiosMail", () => {
  test("dominio en minúsculas y sin espacios", () => {
    assert.equal(dominioDe(" Ana@GMAIL.com "), "gmail.com");
    assert.equal(dominioDe("sin-arroba"), "(sin dominio)");
    assert.equal(dominioDe("x@"), "(sin dominio)");
  });

  test("googlemail cuenta como Gmail", () => {
    assert.ok(esGmail("googlemail.com"));
    assert.ok(!esGmail("hotmail.com"));
  });

  test("detecta MX de Google", () => {
    assert.ok(mxEsGoogle(["1 aspmx.l.google.com.", "5 alt1.aspmx.l.google.com."]));
    assert.ok(mxEsGoogle(["10 ASPMX2.GOOGLEMAIL.COM."]));
    assert.ok(mxEsGoogle(["1 smtp.google.com."]));
    assert.ok(!mxEsGoogle(["0 ejemplo-com.mail.protection.outlook.com."]));
    assert.ok(!mxEsGoogle(["10 mx.notgoogle.com."]));
    assert.ok(!mxEsGoogle([]));
  });

  test("solo verifica dominios que no son Gmail, sin repetir", () => {
    assert.deepEqual(dominiosAVerificar(["gmail.com", "ej.com", "ej.com", "(sin dominio)", "otro.org"]), ["ej.com", "otro.org"]);
  });

  test("resume por dominio y por división, con Workspace", () => {
    const div = { j1: "m19", j2: "plantel", j3: "m19", j4: "plantel" };
    const r = resumirMails(
      [
        { email: "a@gmail.com", jugadorId: "j1" },
        { email: "b@hotmail.com", jugadorId: "j2" },
        { email: "c@gmail.com", jugadorId: "j3" },
        { email: "e@empresa.com", jugadorId: "j4" },
        { email: "d@yahoo.com.ar", jugadorId: "jx" },
      ],
      (id) => div[id],
      ["plantel", "m22", "m19"],
      new Set(["empresa.com"]),
    );
    assert.equal(r.total, 5);
    assert.equal(r.gmail, 2);
    assert.equal(r.workspace, 1);
    assert.equal(r.otros, 2);
    assert.deepEqual(r.dominios[0], { dominio: "gmail.com", cantidad: 2, tipo: "gmail" });
    assert.equal(r.dominios.find((d) => d.dominio === "empresa.com").tipo, "workspace");
    assert.deepEqual(
      r.divisiones.map((d) => [d.division, d.total, d.gmail, d.workspace]),
      [["plantel", 2, 0, 1], ["m19", 2, 2, 0], ["", 1, 0, 0]],
    );
  });
});
