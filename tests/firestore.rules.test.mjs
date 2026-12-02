// Tests de las Security Rules (corren contra el emulador, nunca contra la base real).
// Uso: npm run test:rules
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";

let env;

// Datos ficticios (regla de oro: nunca datos reales en tests)
const ADMIN = { uid: "u-admin", email: "sebastian.echavarria@cuba.org.ar" };
const COORD = { uid: "u-coord", email: "coord@ejemplo.com" };
const STAFF = { uid: "u-staff", email: "staff@ejemplo.com" };
const JUG = { uid: "u-jug", email: "jugador@ejemplo.com" };
const OTRO = { uid: "u-otro", email: "otro@ejemplo.com" };
const NUEVO = { uid: "u-nuevo", email: "nuevo@ejemplo.com" };

function db(u) {
  return env
    .authenticatedContext(u.uid, { email: u.email, email_verified: true })
    .firestore();
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-cuba-rugby",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});

after(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const d = ctx.firestore();
    await setDoc(doc(d, "users", ADMIN.uid), { email: ADMIN.email, nombre: "Admin", rol: "admin" });
    await setDoc(doc(d, "users", COORD.uid), { email: COORD.email, nombre: "Coord", rol: "coordinacion" });
    await setDoc(doc(d, "users", STAFF.uid), { email: STAFF.email, nombre: "Staff", rol: "staff", divisiones: ["mayores"] });
    await setDoc(doc(d, "users", JUG.uid), { email: JUG.email, nombre: "Jug", rol: "jugador", jugadorId: "11111111" });
    await setDoc(doc(d, "divisiones", "mayores"), { nombre: "Mayores", orden: 1 });
    await setDoc(doc(d, "jugadores", "11111111"), { apellido: "Uno", nombre: "Jug", divisionActual: "mayores" });
    await setDoc(doc(d, "jugadores", "11111111", "privado", "datos"), { email: JUG.email, obraSocial: { nombre: "X" } });
    await setDoc(doc(d, "jugadores", "22222222"), { apellido: "Dos", nombre: "Otro", divisionActual: "m21" });
    await setDoc(doc(d, "jugadores", "22222222", "privado", "datos"), { email: "dos@ejemplo.com" });
    await setDoc(doc(d, "invitaciones", NUEVO.email), { jugadorId: "33333333" });
  });
});

describe("sin login", () => {
  test("no puede leer nada", async () => {
    const d = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(d, "jugadores", "11111111")));
    await assertFails(getDoc(doc(d, "divisiones", "mayores")));
  });
});

describe("usuarios y roles", () => {
  test("cada uno lee su perfil, no el de otros", async () => {
    await assertSucceeds(getDoc(doc(db(JUG), "users", JUG.uid)));
    await assertFails(getDoc(doc(db(JUG), "users", STAFF.uid)));
  });

  test("un usuario no puede subirse el rol", async () => {
    await assertFails(updateDoc(doc(db(JUG), "users", JUG.uid), { rol: "admin" }));
  });

  test("admin inicial crea su propio perfil admin", async () => {
    const semilla = { uid: "u-diego", email: "diegocamps@cuba.org.ar" };
    await assertSucceeds(
      setDoc(doc(db(semilla), "users", semilla.uid), { email: semilla.email, nombre: "Diego", rol: "admin" }),
    );
  });

  test("otro email no puede autoasignarse admin", async () => {
    await assertFails(
      setDoc(doc(db(OTRO), "users", OTRO.uid), { email: OTRO.email, nombre: "X", rol: "admin" }),
    );
  });

  test("jugador con invitación crea su perfil", async () => {
    await assertSucceeds(
      setDoc(doc(db(NUEVO), "users", NUEVO.uid), {
        email: NUEVO.email, nombre: "Nuevo", rol: "jugador", jugadorId: "33333333",
      }),
    );
  });

  test("jugador con invitación no puede apuntar a otro jugador", async () => {
    await assertFails(
      setDoc(doc(db(NUEVO), "users", NUEVO.uid), {
        email: NUEVO.email, nombre: "Nuevo", rol: "jugador", jugadorId: "11111111",
      }),
    );
  });

  test("sin invitación no puede crear perfil de jugador", async () => {
    await assertFails(
      setDoc(doc(db(OTRO), "users", OTRO.uid), {
        email: OTRO.email, nombre: "X", rol: "jugador", jugadorId: "22222222",
      }),
    );
  });

  test("email no verificado no puede usar invitación", async () => {
    const d = env.authenticatedContext(NUEVO.uid, { email: NUEVO.email, email_verified: false }).firestore();
    await assertFails(
      setDoc(doc(d, "users", NUEVO.uid), { email: NUEVO.email, nombre: "N", rol: "jugador", jugadorId: "33333333" }),
    );
  });
});

describe("jugadores", () => {
  test("jugador ve solo lo suyo", async () => {
    await assertSucceeds(getDoc(doc(db(JUG), "jugadores", "11111111")));
    await assertSucceeds(getDoc(doc(db(JUG), "jugadores", "11111111", "privado", "datos")));
    await assertFails(getDoc(doc(db(JUG), "jugadores", "22222222")));
    await assertFails(getDoc(doc(db(JUG), "jugadores", "22222222", "privado", "datos")));
  });

  test("staff ve su división, no otras", async () => {
    await assertSucceeds(getDoc(doc(db(STAFF), "jugadores", "11111111")));
    await assertSucceeds(getDoc(doc(db(STAFF), "jugadores", "11111111", "privado", "datos")));
    await assertFails(getDoc(doc(db(STAFF), "jugadores", "22222222")));
    await assertFails(getDoc(doc(db(STAFF), "jugadores", "22222222", "privado", "datos")));
  });

  test("coordinación ve todo pero no escribe", async () => {
    await assertSucceeds(getDoc(doc(db(COORD), "jugadores", "22222222", "privado", "datos")));
    await assertFails(updateDoc(doc(db(COORD), "jugadores", "22222222"), { apellido: "Z" }));
  });

  test("admin escribe", async () => {
    await assertSucceeds(setDoc(doc(db(ADMIN), "jugadores", "44444444"), { apellido: "Cuatro", divisionActual: "m20" }));
  });

  test("jugador edita su contacto de emergencia pero no su obra social", async () => {
    const ref = doc(db(JUG), "jugadores", "11111111", "privado", "datos");
    await assertSucceeds(updateDoc(ref, { contactoEmergencia: { nombre: "M", telefono: "1", vinculo: "madre" } }));
    await assertFails(updateDoc(ref, { obraSocial: { nombre: "Y" } }));
  });

  test("jugador solo puede vincular su uid, no cambiar su división", async () => {
    const ref = doc(db(JUG), "jugadores", "11111111");
    await assertSucceeds(updateDoc(ref, { uid: JUG.uid }));
    await assertFails(updateDoc(ref, { divisionActual: "m18" }));
  });
});

describe("invitaciones", () => {
  test("solo el dueño del email o un admin la leen", async () => {
    await assertSucceeds(getDoc(doc(db(NUEVO), "invitaciones", NUEVO.email)));
    await assertFails(getDoc(doc(db(OTRO), "invitaciones", NUEVO.email)));
    await assertSucceeds(getDoc(doc(db(ADMIN), "invitaciones", NUEVO.email)));
  });

  test("solo admin crea invitaciones", async () => {
    await assertFails(setDoc(doc(db(STAFF), "invitaciones", "x@ejemplo.com"), { jugadorId: "1" }));
    await assertSucceeds(setDoc(doc(db(ADMIN), "invitaciones", "x@ejemplo.com"), { jugadorId: "1" }));
  });
});
