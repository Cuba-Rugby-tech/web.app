// Tests de la lista de clubes rivales (URBA).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { describe, test } from "node:test";

import { buscarClubes, CLUBES, clubDelRival, logoClub } from "../src/lib/clubes.ts";

describe("clubes", () => {
  test("ids únicos, sin C.U.B.A. y cada uno con su escudo", () => {
    assert.equal(new Set(CLUBES.map((c) => c.id)).size, CLUBES.length);
    assert.ok(!CLUBES.some((c) => c.nombre === "C.U.B.A."));
    for (const c of CLUBES) assert.ok(existsSync(`public${logoClub(c.id)}`), c.id);
  });

  test("rival: por id o, en partidos viejos, por nombre exacto", () => {
    assert.equal(clubDelRival({ rivalId: "sic", rival: "lo que sea" })?.nombre, "SIC");
    assert.equal(clubDelRival({ rival: "casi" })?.id, "casi");
    assert.equal(clubDelRival({ rival: "Hindu" })?.id, "hindu");
    assert.equal(clubDelRival({ rival: "Seleccion de Chile" }), undefined);
    assert.equal(clubDelRival({ rivalId: null, rival: "" }), undefined);
  });

  test("buscador: sin tildes y por parte del nombre", () => {
    assert.ok(buscarClubes("belgr").some((c) => c.id === "belgrano-athletic-club"));
    assert.ok(buscarClubes("hindú").some((c) => c.id === "hindu"));
    assert.deepEqual(buscarClubes("  "), []);
  });
});
