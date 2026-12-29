// Tests de las Security Rules (corren contra el emulador, nunca contra la base real).
// Uso: npm run test:rules
import { readFileSync } from "node:fs";
import { after, before, beforeEach, describe, test } from "node:test";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection, deleteDoc, deleteField, doc, getDoc, getDocs, increment, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from "firebase/firestore";

// Temporada en curso (firestore.rules la calcula con la fecha del servidor)
const T = String(new Date().getFullYear());

let env;

// Datos ficticios (regla de oro: nunca datos reales en tests)
const ADMIN = { uid: "u-admin", email: "sebastian.echavarria@cuba.org.ar" };
const COORD = { uid: "u-coord", email: "coord@ejemplo.com" };
const STAFF = { uid: "u-staff", email: "staff@ejemplo.com" };
const JUG = { uid: "u-jug", email: "jugador@ejemplo.com" };
const OTRO = { uid: "u-otro", email: "otro@ejemplo.com" };
const MED = { uid: "u-med", email: "medico@ejemplo.com" };
const PF = { uid: "u-pf", email: "pf@ejemplo.com" };
const NUEVO = { uid: "u-nuevo", email: "nuevo@ejemplo.com" };
const MAN = { uid: "u-man", email: "manager@ejemplo.com" };
const AT = { uid: "u-at", email: "at@ejemplo.com" };
const NUT = { uid: "u-nut", email: "nutri@ejemplo.com" };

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
    await setDoc(doc(d, "users", STAFF.uid), { email: STAFF.email, nombre: "Staff", rol: "staff", divisiones: ["plantel"] });
    await setDoc(doc(d, "users", MAN.uid), { email: MAN.email, nombre: "Man", rol: "manager", divisiones: ["plantel"] });
    await setDoc(doc(d, "users", AT.uid), { email: AT.email, nombre: "AT", rol: "at", divisiones: ["plantel"] });
    await setDoc(doc(d, "users", MED.uid), { email: MED.email, nombre: "Med", rol: "medico" });
    await setDoc(doc(d, "users", PF.uid), { email: PF.email, nombre: "PF", rol: "preparador" });
    await setDoc(doc(d, "users", NUT.uid), { email: NUT.email, nombre: "Nut", rol: "nutricionista" });
    await setDoc(doc(d, "users", JUG.uid), { email: JUG.email, nombre: "Jug", rol: "jugador", jugadorId: "11111111" });
    await setDoc(doc(d, "divisiones", "plantel"), { nombre: "Plantel", orden: 1 });
    await setDoc(doc(d, "jugadores", "11111111"), { apellido: "Uno", nombre: "Jug", divisionActual: "plantel" });
    await setDoc(doc(d, "jugadores", "11111111", "privado", "datos"), { email: JUG.email, obraSocial: { nombre: "X" } });
    await setDoc(doc(d, "jugadores", "22222222"), { apellido: "Dos", nombre: "Otro", divisionActual: "m19" });
    await setDoc(doc(d, "jugadores", "22222222", "privado", "datos"), { email: "dos@ejemplo.com" });
    await setDoc(doc(d, "invitaciones", NUEVO.email), { jugadorId: "33333333", habilitada: true });
  });
});

describe("sin login", () => {
  test("no puede leer nada", async () => {
    const d = env.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(d, "jugadores", "11111111")));
    await assertFails(getDoc(doc(d, "divisiones", "plantel")));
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

  test("invitación sin habilitar (importada) no da acceso", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "invitaciones", OTRO.email), { jugadorId: "22222222" }),
    );
    await assertFails(
      setDoc(doc(db(OTRO), "users", OTRO.uid), {
        email: OTRO.email, nombre: "X", rol: "jugador", jugadorId: "22222222",
      }),
    );
  });

  test("jugador con perfil vincula su cuenta (uid) en su ficha", async () => {
    await setDoc(doc(db(NUEVO), "users", NUEVO.uid), {
      email: NUEVO.email, nombre: "Nuevo", rol: "jugador", jugadorId: "33333333",
    });
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "jugadores", "33333333"), { apellido: "Tres", nombre: "N", divisionActual: "plantel" }),
    );
    await assertSucceeds(updateDoc(doc(db(NUEVO), "jugadores", "33333333"), { uid: NUEVO.uid }));
    await assertFails(updateDoc(doc(db(NUEVO), "jugadores", "33333333"), { apellido: "Otro" }));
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
    await assertFails(updateDoc(ref, { divisionActual: "m19" }));
  });
});

describe("gestión de usuarios", () => {
  const PERSONA = { uid: "u-persona", email: "persona@cuba.org.ar" };
  const DIEGO = { uid: "u-diego", email: "diegocamps@cuba.org.ar" };

  test("solo admin autoriza staff/coordinación; nunca admin; staff necesita divisiones", async () => {
    const ref = (u) => doc(db(u), "autorizaciones", PERSONA.email);
    await assertFails(setDoc(ref(STAFF), { email: PERSONA.email, rol: "staff", divisiones: ["plantel"] }));
    await assertFails(setDoc(ref(ADMIN), { email: PERSONA.email, rol: "admin" }));
    await assertFails(setDoc(ref(ADMIN), { email: PERSONA.email, rol: "staff", divisiones: [] }));
    await assertFails(setDoc(ref(ADMIN), { email: "otro@cuba.org.ar", rol: "staff", divisiones: ["m19"] }));
    await assertSucceeds(setDoc(ref(ADMIN), { email: PERSONA.email, nombre: "P", rol: "staff", divisiones: ["m19"] }));
    await assertSucceeds(setDoc(doc(db(ADMIN), "autorizaciones", "c@cuba.org.ar"), { email: "c@cuba.org.ar", rol: "coordinacion" }));
  });

  test("la persona autorizada crea su perfil con el rol y divisiones autorizados", async () => {
    await setDoc(doc(db(ADMIN), "autorizaciones", PERSONA.email), { email: PERSONA.email, rol: "staff", divisiones: ["m19"] });
    const ref = doc(db(PERSONA), "users", PERSONA.uid);
    await assertFails(setDoc(ref, { email: PERSONA.email, nombre: "P", rol: "staff", divisiones: ["plantel"] }));
    await assertFails(setDoc(ref, { email: PERSONA.email, nombre: "P", rol: "coordinacion" }));
    await assertSucceeds(setDoc(ref, { email: PERSONA.email, nombre: "P", rol: "staff", divisiones: ["m19"] }));
  });

  test("admin autoriza una cuenta de Google fuera del club, que crea su perfil", async () => {
    const EXT = { uid: "u-externo", email: "externo.ficticio@gmail.com" };
    await assertSucceeds(setDoc(doc(db(ADMIN), "autorizaciones", EXT.email), { email: EXT.email, nombre: "Externo", rol: "staff", divisiones: ["m19"] }));
    await assertFails(setDoc(doc(db(OTRO), "users", OTRO.uid), { email: OTRO.email, nombre: "O", rol: "staff", divisiones: ["m19"] }));
    await assertSucceeds(setDoc(doc(db(EXT), "users", EXT.uid), { email: EXT.email, nombre: "Externo", rol: "staff", divisiones: ["m19"] }));
  });

  test("autorizado lee su autorización; otros no", async () => {
    await setDoc(doc(db(ADMIN), "autorizaciones", PERSONA.email), { email: PERSONA.email, rol: "coordinacion" });
    await assertSucceeds(getDoc(doc(db(PERSONA), "autorizaciones", PERSONA.email)));
    await assertFails(getDoc(doc(db(OTRO), "autorizaciones", PERSONA.email)));
  });

  test("admin cambia rol y divisiones de otros, pero nunca a admin", async () => {
    await assertSucceeds(updateDoc(doc(db(ADMIN), "users", STAFF.uid), { divisiones: ["plantel", "m22"] }));
    await assertSucceeds(updateDoc(doc(db(ADMIN), "users", STAFF.uid), { rol: "coordinacion" }));
    await assertFails(updateDoc(doc(db(ADMIN), "users", COORD.uid), { rol: "admin" }));
  });

  test("nadie toca el rol de un admin (ni el propio)", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users", DIEGO.uid), { email: DIEGO.email, nombre: "Diego", rol: "admin" });
    });
    await assertFails(updateDoc(doc(db(ADMIN), "users", ADMIN.uid), { rol: "staff" }));
    await assertFails(updateDoc(doc(db(ADMIN), "users", DIEGO.uid), { rol: "staff" }));
    await assertFails(deleteDoc(doc(db(ADMIN), "users", DIEGO.uid)));
    await assertFails(deleteDoc(doc(db(ADMIN), "users", ADMIN.uid)));
  });

  test("admin quita acceso a staff; staff no puede quitar a nadie", async () => {
    await assertFails(deleteDoc(doc(db(STAFF), "users", JUG.uid)));
    await assertSucceeds(deleteDoc(doc(db(ADMIN), "users", STAFF.uid)));
  });

  test("admin lista todos los usuarios; staff no", async () => {
    await assertSucceeds(getDocs(collection(db(ADMIN), "users")));
    await assertFails(getDocs(collection(db(STAFF), "users")));
  });
});

describe("equipos por división", () => {
  const STAFF_M21 = { uid: "u-staff21", email: "staff21@ejemplo.com" };

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const d = ctx.firestore();
      await setDoc(doc(d, "temporadas", T, "equipos", "plantel-primera"), { divisionId: "plantel", nombre: "Primera" });
      await setDoc(doc(d, "jugadores", "11111111", "temporadas", T), { divisionId: "plantel" });
      await setDoc(doc(d, "users", STAFF_M21.uid), { email: STAFF_M21.email, nombre: "S21", rol: "staff", divisiones: ["m19"] });
    });
  });

  test("coordinación y staff de la división asignan equipo", async () => {
    await assertSucceeds(updateDoc(doc(db(COORD), "jugadores", "11111111"), { equipoActual: "plantel-primera" }));
    await assertSucceeds(updateDoc(doc(db(STAFF), "jugadores", "11111111"), { equipoActual: null }));
    await assertSucceeds(updateDoc(doc(db(STAFF), "jugadores", "11111111", "temporadas", T), { equipoId: "plantel-primera" }));
  });

  test("sin ficha de la temporada, quien asigna la crea (solo división y equipo)", async () => {
    const ref = (u) => doc(db(u), "jugadores", "33333333", "temporadas", T);
    await env.withSecurityRulesDisabled((c) =>
      setDoc(doc(c.firestore(), "jugadores", "33333333"), { divisionActual: "plantel", nombre: "Ficticio" }),
    );
    await assertFails(setDoc(ref(STAFF), { divisionId: "plantel", equipoId: "plantel-primera", extra: 1 }));
    await assertFails(setDoc(ref(STAFF), { divisionId: "m19", equipoId: "plantel-primera" }));
    await assertFails(setDoc(ref(STAFF_M21), { divisionId: "plantel", equipoId: "plantel-primera" }));
    await assertFails(setDoc(doc(db(STAFF), "jugadores", "33333333", "temporadas", String(Number(T) + 1)), { divisionId: "plantel", equipoId: null }));
    await assertSucceeds(setDoc(ref(STAFF), { divisionId: "plantel", equipoId: "plantel-primera" }, { merge: true }));
    await assertSucceeds(setDoc(ref(STAFF), { divisionId: "plantel", equipoId: null }, { merge: true }));
  });

  test("coordinación copia los equipos al año próximo", async () => {
    await assertSucceeds(setDoc(doc(db(COORD), "temporadas", String(Number(T) + 1), "equipos", "plantel-primera"), { divisionId: "plantel", nombre: "Primera", orden: 1 }));
    await assertFails(setDoc(doc(db(STAFF), "temporadas", String(Number(T) + 1), "equipos", "plantel-primera"), { divisionId: "plantel", nombre: "Primera", orden: 1 }));
  });

  test("equipo inexistente → rechazado", async () => {
    await assertFails(updateDoc(doc(db(COORD), "jugadores", "11111111"), { equipoActual: "plantel-inventado" }));
  });

  test("no se puede cambiar otro campo al asignar", async () => {
    await assertFails(updateDoc(doc(db(STAFF), "jugadores", "11111111"), { equipoActual: "plantel-primera", divisionActual: "m19" }));
  });

  test("staff de otra división no asigna", async () => {
    await assertFails(updateDoc(doc(db(STAFF_M21), "jugadores", "11111111"), { equipoActual: "plantel-primera" }));
  });

  test("no se asigna un equipo de otra división", async () => {
    await assertFails(updateDoc(doc(db(COORD), "jugadores", "22222222"), { equipoActual: "plantel-primera" }));
  });

  test("el jugador no se asigna a sí mismo", async () => {
    await assertFails(updateDoc(doc(db(JUG), "jugadores", "11111111"), { equipoActual: "plantel-primera" }));
  });

  test("staff de M19 arma equipos de M19", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "temporadas", T, "equipos", "m19-a"), { divisionId: "m19", nombre: "M19 A" });
    });
    await assertSucceeds(updateDoc(doc(db(STAFF_M21), "jugadores", "22222222"), { equipoActual: "m19-a" }));
    await assertFails(updateDoc(doc(db(STAFF_M21), "jugadores", "22222222"), { equipoActual: "plantel-primera" }));
  });

  test("equipos: los crean admin y coordinación, no el staff", async () => {
    const ref = (u) => doc(db(u), "temporadas", T, "equipos", "m17-a");
    await assertFails(setDoc(ref(STAFF), { divisionId: "m17", nombre: "M17 A", orden: 1 }));
    await assertSucceeds(setDoc(ref(COORD), { divisionId: "m17", nombre: "M17 A", orden: 1 }));
    await assertSucceeds(setDoc(ref(ADMIN), { divisionId: "m17", nombre: "M17 A", orden: 1 }));
  });

  test("temporada pasada: solo admin", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "jugadores", "11111111", "temporadas", "2025"), { divisionId: "plantel" });
    });
    await assertFails(updateDoc(doc(db(COORD), "jugadores", "11111111", "temporadas", "2025"), { equipoId: "plantel-primera" }));
  });

  test("pase de año: la marca no se puede poner para un año futuro (aunque el dispositivo tenga la fecha adelantada)", async () => {
    const futuro = String(Number(T) + 1);
    await assertSucceeds(setDoc(doc(db(ADMIN), "temporadas", T), { paseJugadores: null }, { merge: true }));
    await assertFails(setDoc(doc(db(ADMIN), "temporadas", futuro), { paseJugadores: null }, { merge: true }));
    await assertSucceeds(setDoc(doc(db(ADMIN), "temporadas", futuro), { anio: Number(futuro), activa: true }, { merge: true }));
    await assertFails(setDoc(doc(db(ADMIN), "temporadas", futuro), { paseJugadores: 1 }, { merge: true }));
    await assertFails(setDoc(doc(db(COORD), "temporadas", T), { paseJugadores: null }, { merge: true }));
  });
});

describe("horarios de entrenamiento", () => {
  const H = [{ dia: 2, hora: "19:30", lugar: "Villa de Mayo" }];
  test("admin y coordinación editan horarios; staff no", async () => {
    await assertSucceeds(updateDoc(doc(db(ADMIN), "divisiones", "plantel"), { horarios: H }));
    await assertSucceeds(updateDoc(doc(db(COORD), "divisiones", "plantel"), { horarios: H }));
    await assertFails(updateDoc(doc(db(STAFF), "divisiones", "plantel"), { horarios: [{ dia: 4, hora: "20:00", lugar: "Núñez" }] }));
  });
  test("coordinación no cambia el nombre de la división", async () => {
    await assertFails(updateDoc(doc(db(COORD), "divisiones", "plantel"), { nombre: "Otro" }));
  });
});

describe("presentismo", () => {
  const base = { divisionId: "plantel", fecha: "2026-12-08", hora: "19:30", lugar: "VDM", temporada: "2026" };
  const ID = "plantel_2026-12-08_19-30";
  const STAFF_M19 = { uid: "u-staffm19", email: "staffm19@ejemplo.com" };

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users", STAFF_M19.uid), { email: STAFF_M19.email, nombre: "S", rol: "staff", divisiones: ["m19"] });
    });
  });

  test("staff de la división crea y actualiza la sesión; otro staff no", async () => {
    await assertFails(setDoc(doc(db(STAFF_M19), "sesiones", ID), base));
    await assertSucceeds(setDoc(doc(db(STAFF), "sesiones", ID), base));
    await assertSucceeds(updateDoc(doc(db(STAFF), "sesiones", ID), { "asistencia.11111111": { estado: "presente" } }));
    await assertFails(updateDoc(doc(db(STAFF_M19), "sesiones", ID), { "asistencia.11111111": { estado: "ausente" } }));
    await assertFails(getDoc(doc(db(STAFF_M19), "sesiones", ID)));
    await assertSucceeds(getDoc(doc(db(COORD), "sesiones", ID)));
  });

  test("staff comprueba si la sesión existe antes de crearla", async () => {
    await assertSucceeds(getDoc(doc(db(STAFF), "sesiones", ID)));
  });

  test("el id tiene que coincidir con división, fecha y hora", async () => {
    await assertFails(setDoc(doc(db(STAFF), "sesiones", "plantel_2026-12-09_19-30"), base));
  });

  test("no se puede cambiar la división ni la fecha de una sesión", async () => {
    await setDoc(doc(db(STAFF), "sesiones", ID), base);
    await assertFails(updateDoc(doc(db(STAFF), "sesiones", ID), { fecha: "2026-12-09" }));
  });

  test("borran la sesión staff y manager de la división, Capitanía y admin; AT, PF y otro staff no", async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "sesiones", ID), base));
    for (const u of [STAFF_M19, AT, PF, MED, JUG]) await assertFails(deleteDoc(doc(db(u), "sesiones", ID)));
    for (const u of [STAFF, MAN, COORD, ADMIN]) {
      await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "sesiones", ID), base));
      await assertSucceeds(deleteDoc(doc(db(u), "sesiones", ID)));
    }
  });

  test("jugador no toma lista ni ve sesiones", async () => {
    await assertFails(setDoc(doc(db(JUG), "sesiones", ID), base));
    await setDoc(doc(db(ADMIN), "sesiones", ID), base);
    await assertFails(getDoc(doc(db(JUG), "sesiones", ID)));
  });

  test("totales por división: staff de la división escribe, otro no", async () => {
    const t = { divisionId: "plantel", temporada: "2026", jugadores: { 11111111: { sesiones: 1, presentes: 1, justificados: 0 } } };
    await assertFails(setDoc(doc(db(STAFF_M19), "presentismoTotales", "2026_plantel"), t));
    await assertFails(setDoc(doc(db(STAFF), "presentismoTotales", "2026_m19"), t));
    await assertSucceeds(setDoc(doc(db(STAFF), "presentismoTotales", "2026_plantel"), t));
    await assertSucceeds(updateDoc(doc(db(STAFF), "presentismoTotales", "2026_plantel"), { "jugadores.11111111.sesiones": 2 }));
    await assertFails(updateDoc(doc(db(STAFF), "presentismoTotales", "2026_plantel"), { divisionId: "m19" }));
  });
});

describe("listado del plantel", () => {
  test("coordinación lista todos los jugadores", async () => {
    await assertSucceeds(getDocs(query(collection(db(COORD), "jugadores"), where("activo", "==", true))));
    await assertSucceeds(getDocs(collection(db(COORD), "jugadores")));
  });

  test("staff lista solo sus divisiones", async () => {
    const col = collection(db(STAFF), "jugadores");
    await assertSucceeds(getDocs(query(col, where("divisionActual", "in", ["plantel"]))));
    await assertFails(getDocs(query(col, where("divisionActual", "in", ["plantel", "m19"]))));
    await assertFails(getDocs(col));
  });

  test("jugador no puede listar el plantel", async () => {
    await assertFails(getDocs(collection(db(JUG), "jugadores")));
  });

  test("subcolecciones de la ficha: staff de su división", async () => {
    await assertSucceeds(getDocs(collection(db(STAFF), "jugadores", "11111111", "mediciones")));
    await assertSucceeds(getDocs(collection(db(STAFF), "jugadores", "11111111", "temporadas")));
    await assertFails(getDocs(collection(db(STAFF), "jugadores", "22222222", "mediciones")));
  });
});

describe("mediciones e importaciones", () => {
  test("mediciones: jugador ve las suyas, staff de otra división no, solo admin escribe", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const d = ctx.firestore();
      await setDoc(doc(d, "jugadores", "11111111", "mediciones", "m1"), { pesoKg: 90 });
      await setDoc(doc(d, "jugadores", "22222222", "mediciones", "m1"), { pesoKg: 80 });
    });
    await assertSucceeds(getDoc(doc(db(JUG), "jugadores", "11111111", "mediciones", "m1")));
    await assertFails(getDoc(doc(db(JUG), "jugadores", "22222222", "mediciones", "m1")));
    await assertSucceeds(getDoc(doc(db(STAFF), "jugadores", "11111111", "mediciones", "m1")));
    await assertFails(getDoc(doc(db(STAFF), "jugadores", "22222222", "mediciones", "m1")));
    await assertFails(setDoc(doc(db(JUG), "jugadores", "11111111", "mediciones", "m2"), { pesoKg: 1 }));
    await assertSucceeds(setDoc(doc(db(ADMIN), "jugadores", "11111111", "mediciones", "m2"), { pesoKg: 91 }));
  });

  test("importaciones: solo admin crea y lee; nadie modifica", async () => {
    await assertFails(setDoc(doc(db(COORD), "importaciones", "i1"), { archivo: "x" }));
    await assertSucceeds(setDoc(doc(db(ADMIN), "importaciones", "i1"), { archivo: "x" }));
    await assertSucceeds(getDoc(doc(db(ADMIN), "importaciones", "i1")));
    await assertFails(getDoc(doc(db(STAFF), "importaciones", "i1")));
    await assertFails(updateDoc(doc(db(ADMIN), "importaciones", "i1"), { archivo: "y" }));
  });
});

describe("importación completa", () => {
  test("admin guarda todo en un lote (como la página de importación)", async () => {
    const d = db(ADMIN);
    const b = writeBatch(d);
    b.set(doc(d, "divisiones", "m22"), { nombre: "M22", orden: 2 }, { merge: true });
    b.set(doc(d, "temporadas", T), { anio: Number(T), activa: true }, { merge: true });
    b.set(doc(d, "temporadas", T, "equipos", "plantel-primera"), { divisionId: "plantel", nombre: "Primera" }, { merge: true });
    b.set(doc(d, "jugadores", "55555555"), { apellido: "Cinco", nombre: "Test", divisionActual: "plantel", activo: true }, { merge: true });
    b.set(doc(d, "jugadores", "55555555", "privado", "datos"), { email: "cinco@ejemplo.com" }, { merge: true });
    b.set(doc(d, "jugadores", "55555555", "temporadas", T), { divisionId: "plantel" }, { merge: true });
    b.set(doc(d, "jugadores", "55555555", "mediciones", "bduar-2026"), { pesoKg: 90, fecha: serverTimestamp() }, { merge: true });
    b.set(doc(d, "invitaciones", "cinco@ejemplo.com"), { jugadorId: "55555555", creada: serverTimestamp() }, { merge: true });
    b.set(doc(collection(d, "importaciones")), { archivo: "x.xls", fecha: serverTimestamp() });
    await assertSucceeds(b.commit());
  });

  test("merge no pisa lo que cargó el jugador", async () => {
    await updateDoc(doc(db(JUG), "jugadores", "11111111", "privado", "datos"), {
      contactoEmergencia: { nombre: "M", telefono: "1", vinculo: "madre" },
    });
    await setDoc(doc(db(ADMIN), "jugadores", "11111111", "privado", "datos"), { celular: "999" }, { merge: true });
    const snap = await getDoc(doc(db(ADMIN), "jugadores", "11111111", "privado", "datos"));
    if (!snap.data().contactoEmergencia) throw new Error("se perdió el contacto de emergencia");
  });

  test("un staff no puede importar", async () => {
    const d = db(STAFF);
    const b = writeBatch(d);
    b.set(doc(d, "jugadores", "66666666"), { apellido: "X", divisionActual: "plantel" });
    await assertFails(b.commit());
  });
});

describe("invitaciones", () => {
  test("solo el dueño del email o un admin la leen", async () => {
    await assertSucceeds(getDoc(doc(db(NUEVO), "invitaciones", NUEVO.email)));
    await assertFails(getDoc(doc(db(OTRO), "invitaciones", NUEVO.email)));
    await assertSucceeds(getDoc(doc(db(ADMIN), "invitaciones", NUEVO.email)));
  });

  test("solo admin habilita invitaciones", async () => {
    await assertFails(setDoc(doc(db(STAFF), "invitaciones", "x@ejemplo.com"), { jugadorId: "1", habilitada: true }));
    await assertFails(updateDoc(doc(db(NUEVO), "invitaciones", NUEVO.email), { habilitada: true }));
    await assertSucceeds(setDoc(doc(db(ADMIN), "invitaciones", "x@ejemplo.com"), { jugadorId: "1", habilitada: true }));
  });

  test("solo admin crea invitaciones", async () => {
    await assertFails(setDoc(doc(db(STAFF), "invitaciones", "x@ejemplo.com"), { jugadorId: "1" }));
    await assertSucceeds(setDoc(doc(db(ADMIN), "invitaciones", "x@ejemplo.com"), { jugadorId: "1" }));
  });
});

describe("presente por QR", () => {
  // Fecha de hoy en Argentina (UTC-3), como en las reglas
  const hoy = new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
  const ayer = new Date(Date.now() - 27 * 3600 * 1000).toISOString().slice(0, 10);
  const ID = `plantel_${hoy}_19-30`;
  const checkin = (extra = {}) => ({
    jugadorId: "11111111", uid: JUG.uid, divisionId: "plantel", hora: "19:30", momento: serverTimestamp(), ...extra,
  });

  test("el jugador da su presente de hoy, con encuesta", async () => {
    await assertSucceeds(setDoc(doc(db(JUG), "sesiones", ID, "checkins", "11111111"), checkin({ encuesta: { estado: "tocado", zona: "Rodilla" } })));
    await assertSucceeds(getDoc(doc(db(JUG), "sesiones", ID, "checkins", "11111111")));
  });

  test("no puede dar el presente de otro, de otra división ni de otro día", async () => {
    await assertFails(setDoc(doc(db(JUG), "sesiones", ID, "checkins", "22222222"), checkin({ jugadorId: "22222222" })));
    await assertFails(setDoc(doc(db(JUG), "sesiones", `m19_${hoy}_19-30`, "checkins", "11111111"), checkin({ divisionId: "m19" })));
    await assertFails(setDoc(doc(db(JUG), "sesiones", `plantel_${ayer}_19-30`, "checkins", "11111111"), checkin()));
    await assertFails(setDoc(doc(db(JUG), "sesiones", ID, "checkins", "11111111"), checkin({ momento: new Date() })));
    await assertFails(setDoc(doc(db(OTRO), "sesiones", ID, "checkins", "11111111"), checkin({ uid: OTRO.uid })));
  });

  test("no se puede cambiar una vez dado; staff tampoco lo crea", async () => {
    await setDoc(doc(db(JUG), "sesiones", ID, "checkins", "11111111"), checkin());
    await assertFails(updateDoc(doc(db(JUG), "sesiones", ID, "checkins", "11111111"), { hora: "20:00" }));
    await assertFails(setDoc(doc(db(STAFF), "sesiones", ID, "checkins", "33333333"), checkin({ jugadorId: "33333333", uid: STAFF.uid })));
  });

  test("día libre en la división: no acepta presentes", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "divisiones", "plantel"), { diasLibres: { [hoy]: "Feriado" } }, { merge: true }));
    await assertFails(setDoc(doc(db(JUG), "sesiones", ID, "checkins", "11111111"), checkin()));
  });

  test("división sin QR no acepta presentes", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "divisiones", "plantel"), { qr: false }, { merge: true }));
    await assertFails(setDoc(doc(db(JUG), "sesiones", ID, "checkins", "11111111"), checkin()));
  });

  test("quien toma lista borra el presente por QR; el jugador y otro staff no", async () => {
    const m19 = { uid: "u-staffm19c", email: "m19c@ejemplo.com" };
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "users", m19.uid), { email: m19.email, nombre: "S", rol: "staff", divisiones: ["m19"] }));
    await setDoc(doc(db(JUG), "sesiones", ID, "checkins", "11111111"), checkin({ encuesta: { estado: "noEstoy", zona: "Rodilla" } }));
    await assertFails(deleteDoc(doc(db(JUG), "sesiones", ID, "checkins", "11111111")));
    await assertFails(deleteDoc(doc(db(m19), "sesiones", ID, "checkins", "11111111")));
    await assertSucceeds(deleteDoc(doc(db(STAFF), "sesiones", ID, "checkins", "11111111")));
  });

  test("staff de la división ve los presentes; otro staff no", async () => {
    await setDoc(doc(db(JUG), "sesiones", ID, "checkins", "11111111"), checkin());
    const q = (u) => getDocs(query(collection(db(u), "sesiones", ID, "checkins"), where("divisionId", "==", "plantel")));
    await assertSucceeds(q(STAFF));
    await assertSucceeds(q(COORD));
    const m19 = { uid: "u-staffm19b", email: "m19b@ejemplo.com" };
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "users", m19.uid), { email: m19.email, nombre: "S", rol: "staff", divisiones: ["m19"] }));
    await assertFails(q(m19));
  });
});

describe("tablero de Inicio", () => {
  test("staff lee los totales de su división (aunque no existan) y no los de otra", async () => {
    await assertSucceeds(getDoc(doc(db(STAFF), "presentismoTotales", "2026_plantel")));
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "presentismoTotales", "2026_m19"), { divisionId: "m19", temporada: "2026", jugadores: {} }),
    );
    await assertFails(getDoc(doc(db(STAFF), "presentismoTotales", "2026_m19")));
  });

  test("staff consulta las sesiones recientes de su división; de otra no", async () => {
    const { documentId } = await import("firebase/firestore");
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "sesiones", "plantel_2026-12-01_19-30"), { divisionId: "plantel", fecha: "2026-12-01", hora: "19:30", lugar: "VDM", temporada: "2026", asistencia: {} }),
    );
    const q = (u, div) =>
      getDocs(query(collection(db(u), "sesiones"), where("divisionId", "==", div),
        where(documentId(), ">=", `${div}_2026-11-04`), where(documentId(), "<=", `${div}_2026-12-02_~`)));
    const r = await assertSucceeds(q(STAFF, "plantel"));
    if (r.size !== 1) throw new Error(`esperaba 1 sesión, vino ${r.size}`);
    await assertFails(q(STAFF, "m19"));
  });
});

describe("asistencia por jugador", () => {
  const datos = (jid, div = "plantel") => ({ jugadorId: jid, divisionId: div, temporada: "2026", sesiones: 3, presentes: 2, justificados: 0, porMes: { "2026-12": { sesiones: 3, presentes: 2 } } });

  test("el jugador no lee su asistencia (oculta 12/2026); el staff, solo su división", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "presentismoJugador", "2026_11111111"), datos("11111111"));
      await setDoc(doc(ctx.firestore(), "presentismoJugador", "2026_22222222"), datos("22222222", "m19"));
    });
    await assertFails(getDoc(doc(db(JUG), "presentismoJugador", "2026_11111111")));
    await assertFails(getDoc(doc(db(JUG), "presentismoJugador", "2026_22222222")));
    await assertSucceeds(getDoc(doc(db(STAFF), "presentismoJugador", "2026_11111111")));
    await assertFails(getDoc(doc(db(STAFF), "presentismoJugador", "2026_22222222")));
  });

  test("solo quien toma lista lo escribe; el jugador no", async () => {
    await assertFails(setDoc(doc(db(JUG), "presentismoJugador", "2026_11111111"), datos("11111111")));
    await assertFails(setDoc(doc(db(STAFF), "presentismoJugador", "2026_99999999"), datos("11111111")));
    await assertSucceeds(setDoc(doc(db(STAFF), "presentismoJugador", "2026_11111111"), datos("11111111")));
  });

  test("una lista de 100 jugadores entra en una sola escritura", async () => {
    const d = db(STAFF);
    const b = writeBatch(d);
    b.set(doc(d, "presentismoTotales", "2026_plantel"), { divisionId: "plantel", temporada: "2026", jugadores: {} }, { merge: true });
    for (let i = 0; i < 100; i++) {
      const jid = String(80000000 + i);
      b.set(doc(d, "presentismoJugador", `2026_${jid}`), datos(jid), { merge: true });
    }
    await assertSucceeds(b.commit());
  });
});

describe("lesiones", () => {
  const base = { temporada: T, fecha: "2026-11-20", contexto: "partido", zona: "Rodilla", lado: "izq" };
  const deStaff = (extra = {}) => ({
    ...base, jugadorId: "11111111", divisionId: "plantel", tipo: "ligamentaria", estado: "activa",
    fechaAlta: null, diasBaja: null, comentario: null, origen: "staff", creadaPor: STAFF.uid, ...extra,
  });
  const aviso = (extra = {}) => ({
    ...base, jugadorId: "11111111", divisionId: "plantel", comentario: "Me doblé la rodilla",
    estado: "avisada", origen: "jugador", creadaPor: JUG.uid, creada: serverTimestamp(), ...extra,
  });
  const sembrar = (id, data) =>
    env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "lesiones", id), data));

  test("staff de la división registra; staff de otra división no", async () => {
    await assertSucceeds(setDoc(doc(db(STAFF), "lesiones", "l1"), deStaff()));
    await assertFails(
      setDoc(doc(db(STAFF), "lesiones", "l2"), deStaff({ jugadorId: "22222222", divisionId: "m19" })),
    );
  });

  test("la división debe ser la del jugador", async () => {
    await assertFails(setDoc(doc(db(MED), "lesiones", "l1"), deStaff({ divisionId: "m19", creadaPor: MED.uid })));
  });

  test("el médico registra en cualquier división y lee jugadores, pero no el presentismo", async () => {
    const d = db(MED);
    await assertSucceeds(
      setDoc(doc(d, "lesiones", "l1"), deStaff({ jugadorId: "22222222", divisionId: "m19", creadaPor: MED.uid })),
    );
    await assertSucceeds(getDoc(doc(d, "jugadores", "22222222")));
    await assertSucceeds(getDoc(doc(d, "jugadores", "22222222", "privado", "datos")));
    await assertFails(getDocs(query(collection(d, "sesiones"), where("divisionId", "==", "plantel"))));
    await assertFails(getDoc(doc(d, "users", STAFF.uid)));
  });

  test("el jugador avisa una lesión propia (queda avisada)", async () => {
    await assertSucceeds(setDoc(doc(db(JUG), "lesiones", "l1"), aviso()));
  });

  test("el jugador no avisa por otro, ni como activa, ni con tipo", async () => {
    const d = db(JUG);
    await assertFails(setDoc(doc(d, "lesiones", "l1"), aviso({ jugadorId: "22222222", divisionId: "m19" })));
    await assertFails(setDoc(doc(d, "lesiones", "l2"), aviso({ estado: "activa" })));
    await assertFails(setDoc(doc(d, "lesiones", "l3"), aviso({ tipo: "osea" })));
    await assertFails(setDoc(doc(d, "lesiones", "l4"), aviso({ contexto: "otro" })));
  });

  test("el jugador lee solo sus lesiones; no las notas médicas", async () => {
    await sembrar("l1", deStaff());
    await sembrar("l2", deStaff({ jugadorId: "22222222", divisionId: "m19" }));
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "lesiones", "l1", "privado", "notas"), { divisionId: "plantel", texto: "RM pendiente" }),
    );
    const d = db(JUG);
    await assertSucceeds(getDocs(query(collection(d, "lesiones"), where("jugadorId", "==", "11111111"))));
    await assertFails(getDocs(collection(d, "lesiones")));
    await assertFails(getDoc(doc(d, "lesiones", "l2")));
    await assertFails(getDoc(doc(d, "lesiones", "l1", "privado", "notas")));
  });

  test("el jugador no edita; borra solo su aviso sin revisar", async () => {
    await sembrar("l1", { ...aviso(), creada: new Date() });
    await sembrar("l2", deStaff());
    const d = db(JUG);
    await assertFails(updateDoc(doc(d, "lesiones", "l1"), { zona: "Hombro" }));
    await assertFails(deleteDoc(doc(d, "lesiones", "l2")));
    await assertSucceeds(deleteDoc(doc(d, "lesiones", "l1")));
  });

  test("staff consulta las de su división; otro staff no ve las de otra", async () => {
    await sembrar("l1", deStaff());
    await sembrar("l2", deStaff({ jugadorId: "22222222", divisionId: "m19" }));
    const d = db(STAFF);
    await assertSucceeds(getDocs(query(collection(d, "lesiones"), where("divisionId", "in", ["plantel"]))));
    await assertSucceeds(
      getDocs(query(collection(d, "lesiones"), where("jugadorId", "==", "11111111"), where("divisionId", "in", ["plantel"]))),
    );
    await assertFails(getDocs(collection(d, "lesiones")));
    await assertFails(getDoc(doc(d, "lesiones", "l2")));
  });

  test("el AT ve las de su división sin notas y no edita", async () => {
    await sembrar("l1", deStaff());
    await sembrar("l2", deStaff({ jugadorId: "22222222", divisionId: "m19" }));
    await env.withSecurityRulesDisabled((c) =>
      setDoc(doc(c.firestore(), "lesiones", "l1", "privado", "notas"), { divisionId: "plantel", texto: "RM" }),
    );
    const d = db(AT);
    await assertSucceeds(getDocs(query(collection(d, "lesiones"), where("divisionId", "in", ["plantel"]))));
    await assertFails(getDoc(doc(d, "lesiones", "l2")));
    await assertFails(getDoc(doc(d, "lesiones", "l1", "privado", "notas")));
    await assertFails(updateDoc(doc(d, "lesiones", "l1"), { zona: "Hombro" }));
    await assertFails(setDoc(doc(d, "lesiones", "l3"), deStaff({ creadaPor: AT.uid })));
  });

  test("staff revisa un aviso: pasa a activa con tipo; no puede cambiar jugador ni dejarla avisada", async () => {
    await sembrar("l1", { ...aviso(), creada: new Date() });
    const d = db(STAFF);
    await assertFails(updateDoc(doc(d, "lesiones", "l1"), { jugadorId: "22222222", estado: "activa" }));
    await assertFails(updateDoc(doc(d, "lesiones", "l1"), { tipo: "osea" }));
    await assertSucceeds(updateDoc(doc(d, "lesiones", "l1"), { tipo: "ligamentaria", estado: "activa", revisadaPor: STAFF.uid }));
    await assertSucceeds(updateDoc(doc(d, "lesiones", "l1"), { estado: "alta", fechaAlta: "2026-11-30", diasBaja: 10 }));
  });

  test("tiempo estimado: staff lo carga y edita (1 a 365 días); el jugador no", async () => {
    const d = db(STAFF);
    await assertSucceeds(setDoc(doc(d, "lesiones", "l1"), deStaff({ diasEstimados: 21 })));
    await assertFails(setDoc(doc(d, "lesiones", "l2"), deStaff({ diasEstimados: 0 })));
    await assertFails(setDoc(doc(d, "lesiones", "l3"), deStaff({ diasEstimados: 400 })));
    await assertFails(setDoc(doc(d, "lesiones", "l4"), deStaff({ diasEstimados: "21" })));
    await assertSucceeds(updateDoc(doc(d, "lesiones", "l1"), { diasEstimados: 28 }));
    await assertSucceeds(updateDoc(doc(d, "lesiones", "l1"), { diasEstimados: null }));
    await assertFails(updateDoc(doc(d, "lesiones", "l1"), { diasEstimados: 2.5 }));
    await assertFails(setDoc(doc(db(JUG), "lesiones", "l5"), aviso({ diasEstimados: 7 })));
  });

  test("notas médicas: solo médico y admin las leen y escriben (12/2026); staff y Capitanía no", async () => {
    const d = db(MED);
    const lote = writeBatch(d);
    lote.set(doc(d, "lesiones", "l1"), deStaff({ creadaPor: MED.uid }));
    lote.set(doc(d, "lesiones", "l1", "privado", "notas"), { divisionId: "plantel", texto: "Hielo y control", actualizadaPor: MED.uid });
    await assertSucceeds(lote.commit());
    await assertSucceeds(getDoc(doc(db(MED), "lesiones", "l1", "privado", "notas")));
    await assertSucceeds(getDoc(doc(db(ADMIN), "lesiones", "l1", "privado", "notas")));
    await assertSucceeds(getDoc(doc(db(STAFF), "lesiones", "otra", "privado", "notas"))); // no existe
    await assertFails(getDoc(doc(db(STAFF), "lesiones", "l1", "privado", "notas")));
    await assertFails(getDoc(doc(db(COORD), "lesiones", "l1", "privado", "notas")));
    await assertFails(
      setDoc(doc(db(STAFF), "lesiones", "l1", "privado", "notas"), { divisionId: "plantel", texto: "x" }),
    );
    await assertFails(
      setDoc(doc(db(COORD), "lesiones", "l1", "privado", "notas"), { divisionId: "plantel", texto: "x" }),
    );
    await assertFails(
      setDoc(doc(db(JUG), "lesiones", "l1", "privado", "notas"), { divisionId: "plantel", texto: "x" }),
    );
    await assertFails(
      setDoc(doc(db(MED), "lesiones", "l1", "privado", "notas"), { divisionId: "m19", texto: "x" }),
    );
    // El staff que borra la lesión puede borrar la nota (sin leerla), para no dejarla huérfana
    await assertSucceeds(deleteDoc(doc(db(STAFF), "lesiones", "l1", "privado", "notas")));
  });

  test("admin autoriza a un médico, que crea su perfil", async () => {
    await assertSucceeds(
      setDoc(doc(db(ADMIN), "autorizaciones", NUEVO.email), { email: NUEVO.email, nombre: "Nuevo", rol: "medico" }),
    );
    await assertSucceeds(
      setDoc(doc(db(NUEVO), "users", NUEVO.uid), { email: NUEVO.email, nombre: "Nuevo", rol: "medico" }),
    );
  });
});

describe("tests físicos", () => {
  const jornada = (extra = {}) => ({
    divisionId: "m19", fecha: "2026-11-20", testId: "bronco", temporada: "2026",
    resultados: { "22222222": 295 }, creadaPor: PF.uid, ...extra,
  });
  const delJugador = (id, div, extra = {}) => ({ jugadorId: id, divisionId: div, resultados: { bronco: { "2026-11-20": 295 } }, ...extra });

  test("el preparador físico carga en cualquier división, con su historial por jugador", async () => {
    const d = db(PF);
    const lote = writeBatch(d);
    lote.set(doc(d, "testsFisicos", "m19_2026-11-20_bronco"), jornada());
    lote.set(doc(d, "testsJugador", "22222222"), delJugador("22222222", "m19"), { merge: true });
    await assertSucceeds(lote.commit());
    await assertSucceeds(updateDoc(doc(d, "testsFisicos", "m19_2026-11-20_bronco"), { resultados: { "22222222": 290 } }));
    await assertSucceeds(getDoc(doc(d, "jugadores", "22222222")));
  });

  test("id, test del catálogo y campos se validan", async () => {
    const d = db(PF);
    await assertFails(setDoc(doc(d, "testsFisicos", "m19_2026-11-21_bronco"), jornada()));
    await assertFails(setDoc(doc(d, "testsFisicos", "m19_2026-11-20_otro"), jornada({ testId: "otro" })));
    // Peso muerto y dominadas (parámetros del PF, 12/2026)
    await assertSucceeds(setDoc(doc(d, "testsFisicos", "m19_2026-11-20_pesoMuerto"), jornada({ testId: "pesoMuerto", resultados: { "22222222": 150 } })));
    await assertSucceeds(setDoc(doc(d, "testsFisicos", "m19_2026-11-20_dominadas"), jornada({ testId: "dominadas", resultados: { "22222222": 95 } })));
    await assertFails(setDoc(doc(d, "testsFisicos", "m19_2026-11-20_bronco"), jornada({ extra: 1 })));
    await assertFails(setDoc(doc(d, "testsJugador", "22222222"), delJugador("11111111", "m19")));
  });

  test("el preparador físico no ve datos privados, lesiones, notas médicas, historial ni presentismo", async () => {
    const d = db(PF);
    await assertFails(getDoc(doc(d, "jugadores", "22222222", "privado", "datos")));
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "lesiones", "l1"), { jugadorId: "22222222", divisionId: "m19", estado: "activa", zona: "Rodilla" });
      await setDoc(doc(c.firestore(), "lesiones", "l1", "privado", "notas"), { divisionId: "m19", texto: "RM" });
      await setDoc(doc(c.firestore(), "jugadores", "22222222", "temporadas", T), { divisionId: "m19" });
    });
    await assertFails(getDocs(query(collection(d, "lesiones"), where("divisionId", "in", ["m19"]))));
    await assertFails(getDoc(doc(d, "lesiones", "l1")));
    await assertFails(getDoc(doc(d, "lesiones", "l1", "privado", "notas")));
    await assertFails(getDocs(collection(d, "jugadores", "22222222", "temporadas")));
    await assertFails(getDocs(query(collection(d, "sesiones"), where("divisionId", "==", "m19"))));
  });

  test("el staff consulta su división pero no carga; el médico consulta todo", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "testsFisicos", "plantel_2026-11-20_bronco"), jornada({ divisionId: "plantel", resultados: { "11111111": 300 } }));
      await setDoc(doc(ctx.firestore(), "testsJugador", "11111111"), delJugador("11111111", "plantel"));
      await setDoc(doc(ctx.firestore(), "testsJugador", "22222222"), delJugador("22222222", "m19"));
    });
    const s = db(STAFF);
    await assertSucceeds(getDocs(query(collection(s, "testsFisicos"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDocs(query(collection(s, "testsJugador"), where("divisionId", "==", "plantel"))));
    await assertFails(getDoc(doc(s, "testsJugador", "22222222")));
    await assertFails(setDoc(doc(s, "testsFisicos", "plantel_2026-11-21_bronco"), jornada({ divisionId: "plantel", fecha: "2026-11-21" })));
    await assertSucceeds(getDoc(doc(db(MED), "testsJugador", "11111111")));
    await assertSucceeds(getDocs(query(collection(db(MED), "testsFisicos"), where("divisionId", "==", "plantel"))));
    await assertFails(setDoc(doc(db(MED), "testsFisicos", "plantel_2026-11-21_bronco"), jornada({ divisionId: "plantel", fecha: "2026-11-21" })));
  });

  test("el AT consulta tests de su división (solo lectura)", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "testsFisicos", "plantel_2026-11-20_bronco"), jornada({ divisionId: "plantel", resultados: { "11111111": 300 } }));
      await setDoc(doc(ctx.firestore(), "testsJugador", "22222222"), delJugador("22222222", "m19"));
    });
    const a = db(AT);
    await assertSucceeds(getDocs(query(collection(a, "testsFisicos"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDocs(query(collection(a, "testsJugador"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDoc(doc(a, "testsEstandares", "plantel")));
    await assertFails(getDoc(doc(a, "testsJugador", "22222222")));
    await assertFails(setDoc(doc(a, "testsFisicos", "plantel_2026-11-21_bronco"), jornada({ divisionId: "plantel", fecha: "2026-11-21" })));
  });

  test("el jugador ve solo sus resultados y no carga", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "testsJugador", "11111111"), delJugador("11111111", "plantel"));
      await setDoc(doc(ctx.firestore(), "testsJugador", "22222222"), delJugador("22222222", "m19"));
    });
    const d = db(JUG);
    await assertSucceeds(getDoc(doc(d, "testsJugador", "11111111")));
    await assertFails(getDoc(doc(d, "testsJugador", "22222222")));
    await assertFails(setDoc(doc(d, "testsJugador", "11111111"), delJugador("11111111", "plantel")));
    await assertFails(getDocs(query(collection(d, "testsFisicos"), where("divisionId", "==", "plantel"))));
  });

  test("estándares: los define el PF; staff y jugadores leen solo los de su división", async () => {
    await assertSucceeds(setDoc(doc(db(PF), "testsEstandares", "m19"), { valores: { bronco: 300 } }, { merge: true }));
    await assertSucceeds(setDoc(doc(db(PF), "testsEstandares", "plantel"), { valores: { bronco: 300 } }, { merge: true }));
    await assertFails(setDoc(doc(db(STAFF), "testsEstandares", "plantel"), { valores: { bronco: 300 } }));
    await assertSucceeds(getDoc(doc(db(JUG), "testsEstandares", "plantel")));
    await assertFails(getDoc(doc(db(JUG), "testsEstandares", "m19")));
    await assertSucceeds(getDoc(doc(db(STAFF), "testsEstandares", "plantel")));
    await assertFails(getDoc(doc(db(STAFF), "testsEstandares", "m19")));
    await assertSucceeds(getDoc(doc(db(MED), "testsEstandares", "m19")));
    await assertSucceeds(getDoc(doc(db(AT), "testsEstandares", "plantel")));
    // Estándar por puesto: lo carga el PF; el staff no; campo desconocido no
    await assertSucceeds(setDoc(doc(db(PF), "testsEstandares", "plantel"), { porPuesto: { bronco: { pilares: 330 } } }, { merge: true }));
    await assertFails(setDoc(doc(db(STAFF), "testsEstandares", "plantel"), { porPuesto: { bronco: { pilares: 330 } } }, { merge: true }));
    await assertFails(setDoc(doc(db(PF), "testsEstandares", "plantel"), { porPuesto: "x" }, { merge: true }));
    await assertFails(setDoc(doc(db(PF), "testsEstandares", "plantel"), { otro: 1 }, { merge: true }));
  });

  test("admin autoriza a un preparador físico, que crea su perfil", async () => {
    await assertSucceeds(
      setDoc(doc(db(ADMIN), "autorizaciones", NUEVO.email), { email: NUEVO.email, nombre: "Nuevo", rol: "preparador" }),
    );
    await assertSucceeds(
      setDoc(doc(db(NUEVO), "users", NUEVO.uid), { email: NUEVO.email, nombre: "Nuevo", rol: "preparador" }),
    );
  });
});

describe("partidos", () => {
  const partido = (extra = {}) => ({
    divisionId: "plantel", equipoId: null, temporada: "2026", fecha: "2026-04-04", hora: "15:30", rival: "Rival Ficticio",
    condicion: "local", lugar: null, torneo: null, estado: "programado", puntosFavor: null, puntosContra: null, planilla: {},
    creadoPor: STAFF.uid, ...extra,
  });

  test("rival: club de la URBA (rivalId) u otro rival (null)", async () => {
    const s = db(STAFF);
    await assertSucceeds(setDoc(doc(s, "partidos", "p1"), partido({ rival: "CASI", rivalId: "casi" })));
    await assertSucceeds(updateDoc(doc(s, "partidos", "p1"), { rival: "Selección X", rivalId: null }));
    await assertFails(setDoc(doc(s, "partidos", "p2"), partido({ rivalId: 5 })));
    await assertSucceeds(updateDoc(doc(s, "partidos", "p1"), { mapa: "https://maps.app.goo.gl/AbC123" }));
    await assertFails(updateDoc(doc(s, "partidos", "p1"), { mapa: "javascript:alert(1)" }));
  });

  test("el staff carga partidos de su división, no de otra", async () => {
    const s = db(STAFF);
    await assertSucceeds(setDoc(doc(s, "partidos", "p1"), partido()));
    await assertFails(setDoc(doc(s, "partidos", "p2"), partido({ divisionId: "m19" })));
    await assertSucceeds(
      updateDoc(doc(s, "partidos", "p1"), {
        estado: "jugado", puntosFavor: 24, puntosContra: 10, planilla: { "11111111": { camiseta: 10, tries: 1 } },
      }),
    );
    await assertSucceeds(getDocs(query(collection(s, "partidos"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(deleteDoc(doc(s, "partidos", "p1")));
  });

  test("formación precargada: guarda de qué partido vino o null al vaciar", async () => {
    const s = db(STAFF);
    await assertSucceeds(setDoc(doc(s, "partidos", "p1"), partido({ formacionDe: "p0" })));
    await assertSucceeds(updateDoc(doc(s, "partidos", "p1"), { planilla: { "11111111": { camiseta: 1 } }, formacionDe: "p0" }));
    await assertSucceeds(updateDoc(doc(s, "partidos", "p1"), { planilla: {}, formacionDe: null }));
    await assertFails(updateDoc(doc(s, "partidos", "p1"), { formacionDe: 5 }));
  });

  test("valida campos: jugado con resultado, temporada, creador y no cambia de división", async () => {
    const s = db(STAFF);
    await assertFails(setDoc(doc(s, "partidos", "p1"), partido({ estado: "jugado" })));
    await assertFails(setDoc(doc(s, "partidos", "p1"), partido({ temporada: "2025" })));
    await assertFails(setDoc(doc(s, "partidos", "p1"), partido({ creadoPor: "otro" })));
    await assertFails(setDoc(doc(s, "partidos", "p1"), partido({ puntosFavor: -1 })));
    await assertFails(setDoc(doc(s, "partidos", "p1"), partido({ otro: 1 })));
    await assertSucceeds(setDoc(doc(s, "partidos", "p1"), partido()));
    await assertFails(updateDoc(doc(s, "partidos", "p1"), { divisionId: "m19" }));
  });

  test("el equipo debe existir y ser de la división", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "temporadas", T, "equipos", "primera"), { divisionId: "plantel", nombre: "Primera", orden: 1 });
      await setDoc(doc(ctx.firestore(), "temporadas", T, "equipos", "m19-a"), { divisionId: "m19", nombre: "M19 A", orden: 1 });
    });
    const s = db(STAFF);
    await assertSucceeds(setDoc(doc(s, "partidos", "p1"), partido({ equipoId: "primera" })));
    await assertFails(setDoc(doc(s, "partidos", "p2"), partido({ equipoId: "m19-a" })));
    await assertFails(setDoc(doc(s, "partidos", "p3"), partido({ equipoId: "no-existe" })));
  });

  test("coordinación carga en cualquier división; jugador, médico y PF no ven ni cargan", async () => {
    await assertSucceeds(setDoc(doc(db(COORD), "partidos", "p1"), partido({ divisionId: "m19", creadoPor: COORD.uid })));
    await assertSucceeds(getDoc(doc(db(ADMIN), "partidos", "p1")));
    await assertFails(getDoc(doc(db(STAFF), "partidos", "p1")));
    for (const u of [JUG, MED, PF]) {
      await assertFails(getDoc(doc(db(u), "partidos", "p1")));
      await assertFails(setDoc(doc(db(u), "partidos", "p2"), partido({ creadoPor: u.uid })));
    }
  });
});

describe("agenda de partidos (jugador)", () => {
  const partido = (extra = {}) => ({
    divisionId: "plantel", equipoId: null, temporada: "2026", fecha: "2026-04-04", hora: "15:30", rival: "Rival Ficticio",
    condicion: "local", lugar: null, torneo: null, estado: "programado", puntosFavor: null, puntosContra: null, planilla: {},
    creadoPor: STAFF.uid, ...extra,
  });
  const agenda = (extra = {}) => ({
    divisionId: "plantel", equipoId: null, fecha: "2026-04-04", hora: "15:30", rival: "Rival Ficticio",
    condicion: "local", lugar: null, estado: "programado", ...extra,
  });

  test("el staff la escribe junto con el partido y la borra con él", async () => {
    const s = db(STAFF);
    const lote = writeBatch(s);
    lote.set(doc(s, "partidos", "p1"), partido());
    lote.set(doc(s, "agendaPartidos", "p1"), agenda());
    await assertSucceeds(lote.commit());
    await assertSucceeds(setDoc(doc(s, "agendaPartidos", "p1"), agenda({ hora: "16:00" })));
    const borrar = writeBatch(s);
    borrar.delete(doc(s, "partidos", "p1"));
    borrar.delete(doc(s, "agendaPartidos", "p1"));
    await assertSucceeds(borrar.commit());
  });

  test("sin partido, de otra división o con campos de más: no", async () => {
    const s = db(STAFF);
    await assertFails(setDoc(doc(s, "agendaPartidos", "p9"), agenda()));
    await assertSucceeds(setDoc(doc(s, "partidos", "p1"), partido()));
    await assertFails(setDoc(doc(s, "agendaPartidos", "p1"), agenda({ planilla: {} })));
    await assertFails(setDoc(doc(db(COORD), "agendaPartidos", "p1"), agenda({ divisionId: "m19" })));
    await assertFails(setDoc(doc(db(JUG), "agendaPartidos", "p1"), agenda()));
  });

  test("el jugador lee la agenda de su división, no la de otra ni el partido", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const d = ctx.firestore();
      await setDoc(doc(d, "partidos", "p1"), partido());
      await setDoc(doc(d, "agendaPartidos", "p1"), agenda());
      await setDoc(doc(d, "agendaPartidos", "p2"), agenda({ divisionId: "m19" }));
    });
    const j = db(JUG);
    await assertSucceeds(getDoc(doc(j, "agendaPartidos", "p1")));
    await assertSucceeds(getDocs(query(collection(j, "agendaPartidos"), where("divisionId", "==", "plantel"))));
    await assertFails(getDoc(doc(j, "agendaPartidos", "p2")));
    await assertFails(getDocs(query(collection(j, "agendaPartidos"), where("divisionId", "==", "m19"))));
    await assertFails(getDoc(doc(j, "partidos", "p1")));
    for (const u of [MED, PF, NUT]) await assertFails(getDoc(doc(db(u), "agendaPartidos", "p1")));
    await assertSucceeds(getDoc(doc(db(AT), "agendaPartidos", "p1")));
  });
});

describe("citas (médico, nutricionista, PF y AT)", () => {
  const cita = (u, extra = {}) => ({
    tipo: "test", divisionId: "plantel", jugadorId: null, jugadorNombre: null, fecha: "2027-03-10", hora: "18:00",
    lugar: "Gimnasio Núñez", nota: "", creadaPor: u.uid, ...extra,
  });

  test("cada rol carga solo su tipo; el admin, todos", async () => {
    await assertSucceeds(setDoc(doc(db(PF), "citas", "c1"), cita(PF)));
    await assertFails(setDoc(doc(db(PF), "citas", "c2"), cita(PF, { tipo: "medica" })));
    await assertSucceeds(setDoc(doc(db(MED), "citas", "c3"), cita(MED, { tipo: "medica", jugadorId: "11111111", jugadorNombre: "Uno, Jug" })));
    await assertFails(setDoc(doc(db(MED), "citas", "c4"), cita(MED, { tipo: "nutricion" })));
    await assertSucceeds(setDoc(doc(db(NUT), "citas", "c5"), cita(NUT, { tipo: "nutricion" })));
    await assertSucceeds(setDoc(doc(db(ADMIN), "citas", "c6"), cita(ADMIN, { tipo: "medica" })));
    for (const u of [STAFF, MAN, AT, COORD, JUG]) await assertFails(setDoc(doc(db(u), "citas", "x"), cita(u)));
  });

  test("el AT cita para análisis de video solo en sus divisiones", async () => {
    const v = (extra = {}) => cita(AT, { tipo: "video", ...extra });
    await assertSucceeds(setDoc(doc(db(AT), "citas", "v1"), v({ jugadorId: "11111111", jugadorNombre: "Uno, Jug" })));
    await assertSucceeds(setDoc(doc(db(AT), "citas", "v2"), v()));
    await assertFails(setDoc(doc(db(AT), "citas", "v3"), v({ divisionId: "m19" })));
    await assertFails(setDoc(doc(db(AT), "citas", "v4"), cita(AT, { tipo: "test" })));
    await assertFails(setDoc(doc(db(PF), "citas", "v5"), cita(PF, { tipo: "video" })));
    await assertSucceeds(updateDoc(doc(db(AT), "citas", "v2"), { hora: "20:00" }));
    await assertFails(updateDoc(doc(db(AT), "citas", "v2"), { divisionId: "m19" }));
    await assertSucceeds(getDocs(query(collection(db(AT), "citas"), where("tipo", "==", "video"), where("divisionId", "==", "plantel"))));
    await assertFails(getDocs(query(collection(db(AT), "citas"), where("tipo", "==", "video"))));
    await assertSucceeds(getDocs(query(collection(db(AT), "citas"), where("jugadorId", "==", "11111111"), where("divisionId", "==", "plantel"), where("tipo", "==", "video"))));
    await assertSucceeds(getDoc(doc(db(JUG), "citas", "v1"))); // el jugador la ve
    await assertSucceeds(setDoc(doc(db(AT), "citas", "v1", "privado", "nota"), { texto: "Mirar el ruck", actualizado: serverTimestamp() }));
    await assertSucceeds(deleteDoc(doc(db(AT), "citas", "v2")));
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "citas", "v6"), cita({ uid: "otro" }, { tipo: "video", divisionId: "m19" })));
    await assertFails(getDoc(doc(db(AT), "citas", "v6")));
    await assertFails(deleteDoc(doc(db(AT), "citas", "v6")));
  });

  test("valida campos: jugador de la división, fecha, hora, lugar, nota y creador", async () => {
    const s = db(PF);
    await assertFails(setDoc(doc(s, "citas", "c1"), cita(PF, { jugadorId: "22222222" }))); // es de M19
    await assertFails(setDoc(doc(s, "citas", "c1"), cita(PF, { hora: "25:00" })));
    await assertFails(setDoc(doc(s, "citas", "c1"), cita(PF, { lugar: "" })));
    await assertFails(setDoc(doc(s, "citas", "c1"), cita(PF, { nota: "x".repeat(101) })));
    await assertFails(setDoc(doc(s, "citas", "c1"), cita(PF, { creadaPor: "otro" })));
    await assertFails(setDoc(doc(s, "citas", "c1"), cita(PF, { divisionId: "primera" })));
    await assertFails(setDoc(doc(s, "citas", "c1"), cita(PF, { diagnostico: "x" })));
  });

  test("el mismo rol edita y borra; otro rol no ve ni toca", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "citas", "c1"), cita({ uid: "otro-pf" }, { tipo: "test" })));
    await assertSucceeds(updateDoc(doc(db(PF), "citas", "c1"), { hora: "19:00" }));
    await assertFails(updateDoc(doc(db(PF), "citas", "c1"), { tipo: "medica" }));
    await assertFails(updateDoc(doc(db(PF), "citas", "c1"), { creadaPor: PF.uid }));
    for (const u of [MED, NUT, STAFF, MAN, AT, COORD]) {
      await assertFails(getDoc(doc(db(u), "citas", "c1")));
      await assertFails(deleteDoc(doc(db(u), "citas", "c1")));
    }
    await assertSucceeds(getDocs(query(collection(db(PF), "citas"), where("tipo", "==", "test"))));
    await assertFails(getDocs(query(collection(db(PF), "citas"), where("tipo", "==", "medica"))));
    await assertSucceeds(deleteDoc(doc(db(PF), "citas", "c1")));
  });

  test("el jugador ve las suyas y las de su división, no las de otro", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const d = ctx.firestore();
      await setDoc(doc(d, "citas", "suya"), cita(MED, { tipo: "medica", jugadorId: "11111111" }));
      await setDoc(doc(d, "citas", "div"), cita(PF));
      await setDoc(doc(d, "citas", "otro"), cita(MED, { tipo: "medica", divisionId: "m19", jugadorId: "22222222" }));
      await setDoc(doc(d, "citas", "otradiv"), cita(PF, { divisionId: "m19" }));
    });
    const j = db(JUG);
    await assertSucceeds(getDoc(doc(j, "citas", "suya")));
    await assertSucceeds(getDoc(doc(j, "citas", "div")));
    await assertFails(getDoc(doc(j, "citas", "otro")));
    await assertFails(getDoc(doc(j, "citas", "otradiv")));
    await assertSucceeds(getDocs(query(collection(j, "citas"), where("jugadorId", "==", "11111111"))));
    await assertSucceeds(getDocs(query(collection(j, "citas"), where("divisionId", "==", "plantel"), where("jugadorId", "==", null))));
    await assertFails(getDocs(query(collection(j, "citas"), where("divisionId", "==", "plantel"))));
    await assertFails(updateDoc(doc(j, "citas", "suya"), { hora: "10:00" }));
  });

  test("quién citó y devolución: solo en individuales, el nombre no cambia, el jugador no la escribe", async () => {
    await assertSucceeds(setDoc(doc(db(MED), "citas", "i1"), cita(MED, { tipo: "medica", jugadorId: "11111111", creadaPorNombre: "Dr. Prueba" })));
    await assertFails(setDoc(doc(db(MED), "citas", "i2"), cita(MED, { tipo: "medica", creadaPorNombre: "x".repeat(81) })));
    await assertSucceeds(updateDoc(doc(db(MED), "citas", "i1"), { devolucion: "Todo en orden." }));
    await assertFails(updateDoc(doc(db(MED), "citas", "i1"), { devolucion: "x".repeat(301) }));
    await assertFails(updateDoc(doc(db(MED), "citas", "i1"), { creadaPorNombre: "Otro" }));
    await assertFails(updateDoc(doc(db(MED), "citas", "i1"), { jugadorId: null }));
    await assertSucceeds(updateDoc(doc(db(MED), "citas", "i1"), { jugadorId: null, devolucion: null }));
    await assertSucceeds(updateDoc(doc(db(MED), "citas", "i1"), { jugadorId: "11111111", devolucion: null }));
    await assertFails(updateDoc(doc(db(PF), "citas", "i1"), { devolucion: "Hola" }));
    await assertFails(updateDoc(doc(db(JUG), "citas", "i1"), { devolucion: "Hola" }));
    await assertSucceeds(getDoc(doc(db(JUG), "citas", "i1")));
    // A toda la división, sin devolución
    await assertFails(setDoc(doc(db(PF), "citas", "d1"), cita(PF, { devolucion: "Para todos" })));
  });

  test("comentario privado: solo el rol de ese tipo y el admin; el jugador nunca", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "citas", "m1"), cita(MED, { tipo: "medica", jugadorId: "11111111" })));
    const nota = (u) => doc(db(u), "citas", "m1", "privado", "nota");
    await assertSucceeds(setDoc(nota(MED), { texto: "Revisar rodilla", actualizado: serverTimestamp() }));
    await assertSucceeds(getDoc(nota(MED)));
    await assertSucceeds(getDoc(nota(ADMIN)));
    for (const u of [JUG, PF, NUT, STAFF, MAN, AT, COORD]) {
      await assertFails(getDoc(nota(u)));
      await assertFails(setDoc(nota(u), { texto: "x", actualizado: serverTimestamp() }));
    }
    await assertFails(setDoc(nota(MED), { texto: "x".repeat(1001), actualizado: serverTimestamp() }));
    await assertFails(setDoc(nota(MED), { texto: "", actualizado: serverTimestamp() }));
    await assertFails(setDoc(nota(MED), { texto: "x", actualizado: serverTimestamp(), extra: 1 }));
    await assertFails(setDoc(doc(db(MED), "citas", "m1", "privado", "otro"), { texto: "x", actualizado: serverTimestamp() }));
    await assertFails(setDoc(doc(db(MED), "citas", "noexiste", "privado", "nota"), { texto: "x", actualizado: serverTimestamp() }));
    await assertSucceeds(deleteDoc(nota(MED)));
  });
});

describe("módulos del jugador por división", () => {
  test("admin y Capitanía los cambian; staff y jugador no; valida el formato", async () => {
    await assertSucceeds(updateDoc(doc(db(COORD), "divisiones", "plantel"), { modulosJugador: { gimnasio: false, nutricion: true, tests: true } }));
    await assertSucceeds(updateDoc(doc(db(ADMIN), "divisiones", "plantel"), { modulosJugador: { gimnasio: true, nutricion: true, tests: false } }));
    await assertFails(updateDoc(doc(db(COORD), "divisiones", "plantel"), { modulosJugador: { gimnasio: "no" } }));
    await assertFails(updateDoc(doc(db(COORD), "divisiones", "plantel"), { modulosJugador: { lesiones: false } }));
    await assertFails(updateDoc(doc(db(COORD), "divisiones", "plantel"), { modulosJugador: { gimnasio: false }, qr: false }));
    for (const u of [STAFF, MAN, PF, NUT, JUG]) {
      await assertFails(updateDoc(doc(db(u), "divisiones", "plantel"), { modulosJugador: { gimnasio: false } }));
    }
    await assertSucceeds(getDoc(doc(db(JUG), "divisiones", "plantel")));
  });
});

describe("calendario (días libres)", () => {
  test("el staff marca y quita días libres de su división; nada más", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "divisiones", "m19"), { nombre: "M19", orden: 3 }));
    const s = db(STAFF);
    await assertSucceeds(updateDoc(doc(s, "divisiones", "plantel"), { "diasLibres.2026-12-25": "Navidad" }));
    await assertSucceeds(updateDoc(doc(s, "divisiones", "plantel"), { diasLibres: {} }));
    await assertFails(updateDoc(doc(s, "divisiones", "plantel"), { horarios: [] }));
    await assertFails(updateDoc(doc(s, "divisiones", "plantel"), { temporadas: { 2027: { inicio: "2027-03-01", fin: "2027-11-30" } } }));
    await assertFails(updateDoc(doc(s, "divisiones", "plantel"), { diasLibres: "x" }));
    await assertFails(updateDoc(doc(s, "divisiones", "m19"), { "diasLibres.2026-12-25": "Navidad" }));
  });

  test("coordinación marca en cualquier división; jugador, médico y PF no", async () => {
    await assertSucceeds(updateDoc(doc(db(COORD), "divisiones", "plantel"), { "diasLibres.2026-12-25": "Navidad" }));
    for (const u of [JUG, MED, PF]) await assertFails(updateDoc(doc(db(u), "divisiones", "plantel"), { "diasLibres.2026-12-31": "" }));
  });

  test("inicio y fin de temporada: los editan coordinación y admin; staff, jugador, médico y PF no", async () => {
    const t = { temporadas: { 2027: { inicio: "2027-03-01", fin: "2027-11-30" } } };
    await assertSucceeds(updateDoc(doc(db(COORD), "divisiones", "plantel"), t));
    await assertSucceeds(updateDoc(doc(db(ADMIN), "divisiones", "plantel"), t));
    await assertFails(updateDoc(doc(db(COORD), "divisiones", "plantel"), { temporadas: "x" }));
    const otra = { temporadas: { 2027: { inicio: "2027-03-15", fin: "2027-11-30" } } }; // un valor distinto (escribir el mismo no cambia nada)
    for (const u of [STAFF, JUG, MED, PF]) await assertFails(updateDoc(doc(db(u), "divisiones", "plantel"), otra));
  });
});

describe("disponibilidad y aptitud", () => {
  test("apto anual: lo cargan médico, coordinación y admin; staff, PF y jugador no", async () => {
    const ref = (u) => doc(db(u), "jugadores", "11111111");
    await assertSucceeds(updateDoc(ref(MED), { aptoHasta: "2027-11-30", aptoPor: MED.uid }));
    await assertSucceeds(updateDoc(ref(COORD), { aptoHasta: "2027-12-01", aptoPor: COORD.uid }));
    await assertSucceeds(updateDoc(ref(MED), { aptoHasta: null, aptoPor: MED.uid }));
    await assertFails(updateDoc(ref(MED), { aptoHasta: "2027", aptoPor: MED.uid }));
    await assertFails(updateDoc(ref(MED), { aptoHasta: "2027-11-30", aptoPor: "otro" }));
    await assertFails(updateDoc(ref(MED), { aptoHasta: "2027-11-30", divisionActual: "m19" }));
    for (const u of [STAFF, PF, JUG]) await assertFails(updateDoc(ref(u), { aptoHasta: "2027-11-30", aptoPor: u.uid }));
  });

  test("etapa de la lesión: baja o recuperación", async () => {
    const lesion = { jugadorId: "11111111", divisionId: "plantel", temporada: T, fecha: "2026-11-20", contexto: "partido",
      zona: "Rodilla", estado: "activa", origen: "staff", creadaPor: STAFF.uid };
    await assertSucceeds(setDoc(doc(db(STAFF), "lesiones", "l1"), { ...lesion, etapa: "baja" }));
    await assertSucceeds(updateDoc(doc(db(MED), "lesiones", "l1"), { etapa: "recuperacion" }));
    await assertFails(updateDoc(doc(db(MED), "lesiones", "l1"), { etapa: "otra" }));
    await assertFails(updateDoc(doc(db(JUG), "lesiones", "l1"), { etapa: "baja" }));
  });

  test("apto para jugar (tocado): etapa 'apto' y condición, los mismos que gestionan la lesión", async () => {
    const lesion = { jugadorId: "11111111", divisionId: "plantel", temporada: T, fecha: "2026-11-20", contexto: "partido",
      zona: "Tobillo", estado: "activa", origen: "staff", creadaPor: STAFF.uid };
    await assertSucceeds(setDoc(doc(db(STAFF), "lesiones", "t1"), { ...lesion, etapa: "apto", condicion: "con vendaje funcional en tobillo" }));
    await assertSucceeds(updateDoc(doc(db(MAN), "lesiones", "t1"), { condicion: "con tobillera" }));
    await assertSucceeds(updateDoc(doc(db(MED), "lesiones", "t1"), { etapa: "recuperacion", condicion: null }));
    await assertSucceeds(updateDoc(doc(db(COORD), "lesiones", "t1"), { etapa: "apto", condicion: "x".repeat(120) }));
    await assertFails(updateDoc(doc(db(MED), "lesiones", "t1"), { condicion: "x".repeat(121) }));
    await assertFails(updateDoc(doc(db(MED), "lesiones", "t1"), { condicion: 5 }));
    for (const u of [PF, AT, NUT, JUG]) await assertFails(updateDoc(doc(db(u), "lesiones", "t1"), { condicion: "otra" }));
    await assertSucceeds(getDoc(doc(db(JUG), "lesiones", "t1"))); // el jugador ve su lesión (etapa y condición)
    await assertFails(getDoc(doc(db(PF), "lesiones", "t1")));
    // El jugador no la carga al avisar
    await assertFails(setDoc(doc(db(JUG), "lesiones", "t2"), { jugadorId: "11111111", divisionId: "plantel", temporada: T, fecha: "2026-11-20",
      contexto: "partido", zona: "Tobillo", estado: "avisada", origen: "jugador", creadaPor: JUG.uid, creada: serverTimestamp(), condicion: "vendaje" }));
  });
});

describe("resumen de disponibilidad", () => {
  const ref = (u, div = "plantel") => doc(db(u), "disponibilidad", div);
  const resumen = (jugadores) => ({ jugadores, actualizada: serverTimestamp() });

  test("lo escriben quienes gestionan lesiones; PF, AT, nutricionista y otros no", async () => {
    await assertSucceeds(setDoc(ref(STAFF), resumen({ "11111111": "lesionado" })));
    await assertSucceeds(setDoc(ref(MAN), resumen({ "11111111": "recuperacion" })));
    await assertSucceeds(setDoc(ref(MED, "m19"), resumen({ "22222222": "lesionado" })));
    await assertSucceeds(setDoc(ref(COORD, "m19"), resumen({})));
    await assertSucceeds(setDoc(ref(ADMIN), resumen({})));
    await assertFails(setDoc(ref(STAFF, "m19"), resumen({}))); // no es su división
    for (const u of [PF, AT, NUT, OTRO]) await assertFails(setDoc(ref(u), resumen({})));
    await assertFails(setDoc(ref(ADMIN, "otra"), resumen({}))); // división inexistente
    await assertFails(setDoc(ref(STAFF), { ...resumen({}), zona: "Rodilla" })); // sin datos de salud
  });

  test("lo leen PF, médico, Capitanía, admin y staff / AT de la división; jugador y nutricionista no", async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "disponibilidad", "plantel"), { jugadores: { "11111111": "lesionado" } }));
    for (const u of [PF, MED, COORD, ADMIN, STAFF, MAN, AT]) await assertSucceeds(getDoc(ref(u)));
    for (const u of [JUG, NUT, OTRO]) await assertFails(getDoc(ref(u)));
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "disponibilidad", "m19"), { jugadores: {} }));
    await assertFails(getDoc(ref(STAFF, "m19")));
    await assertFails(getDoc(ref(AT, "m19")));
  });

  test("el jugador solo pone o saca su propio 'revisar'", async () => {
    await assertSucceeds(setDoc(ref(JUG), resumen({ "11111111": "revisar" }), { merge: true }));
    await assertSucceeds(setDoc(ref(JUG), { jugadores: { "11111111": deleteField() } }, { merge: true }));
    await assertFails(setDoc(ref(JUG), resumen({ "11111111": "lesionado" }), { merge: true }));
    await assertFails(setDoc(ref(JUG), resumen({ "99999999": "revisar" }), { merge: true })); // otro jugador
    await assertFails(setDoc(ref(JUG, "m19"), resumen({ "11111111": "revisar" }), { merge: true })); // otra división
    // Si el staff ya lo marcó lesionado, no lo puede cambiar ni sacar
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "disponibilidad", "plantel"), { jugadores: { "11111111": "lesionado", "44444444": "recuperacion" } }));
    await assertFails(setDoc(ref(JUG), resumen({ "11111111": "revisar" }), { merge: true }));
    await assertFails(setDoc(ref(JUG), { jugadores: { "11111111": deleteField() } }, { merge: true }));
    await assertFails(setDoc(ref(JUG), { jugadores: { "44444444": deleteField() } }, { merge: true }));
    await assertFails(deleteDoc(ref(JUG)));
  });

  test("detalle (lo básico de la lesión para el PF): ≤ 80, solo quien gestiona lesiones; el jugador no lo toca", async () => {
    const det = { "11111111": "Ligamentaria / articular · Tobillo / pie (der.)" };
    await assertSucceeds(setDoc(ref(STAFF), { ...resumen({ "11111111": "tocado" }), detalle: det }));
    await assertSucceeds(getDoc(ref(PF)));
    await assertSucceeds(setDoc(ref(MED), { ...resumen({ "11111111": "tocado", "44444444": "lesionado" }), detalle: { ...det, "44444444": "x".repeat(80) } }));
    await assertFails(setDoc(ref(MED), { ...resumen({ "44444444": "lesionado" }), detalle: { "44444444": "x".repeat(81) } }));
    await assertFails(setDoc(ref(MED), { ...resumen({ "44444444": "lesionado" }), detalle: { "44444444": "" } }));
    await assertFails(setDoc(ref(MED), { ...resumen({}), detalle: "texto" }));
    for (const u of [PF, AT]) await assertFails(setDoc(ref(u), { ...resumen({}), detalle: {} }));
    // El jugador pone su "revisar" sin tocar el detalle, pero no lo puede cambiar
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "disponibilidad", "plantel"), { jugadores: {}, detalle: { "44444444": "Ósea · Hombro" } }));
    await assertSucceeds(setDoc(ref(JUG), resumen({ "11111111": "revisar" }), { merge: true }));
    await assertFails(setDoc(ref(JUG), { detalle: { "11111111": "Muslo" } }, { merge: true }));
    await assertFails(setDoc(ref(JUG), { detalle: { "44444444": deleteField() } }, { merge: true }));
  });

  test("'tocado': lo pone quien gestiona lesiones, el PF lo lee y el jugador no lo pisa", async () => {
    await assertSucceeds(setDoc(ref(STAFF), resumen({ "11111111": "tocado" })));
    await assertSucceeds(getDoc(ref(PF)));
    await assertFails(setDoc(ref(PF), resumen({ "11111111": "disponible" })));
    await assertFails(setDoc(ref(JUG), resumen({ "11111111": "revisar" }), { merge: true }));
    await assertFails(setDoc(ref(JUG), { jugadores: { "11111111": deleteField() } }, { merge: true }));
  });
});

describe("partido en vivo", () => {
  const evento = (extra = {}) => ({ divisionId: "plantel", tipo: "tries", equipo: "propio", jugadorId: "11111111", periodo: 1, minuto: 12, creadoPor: STAFF.uid, ...extra });
  beforeEach(async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "partidos", "p1"), {
        divisionId: "plantel", equipoId: null, temporada: "2026", fecha: "2026-12-12", hora: "15:30", rival: "Rival", condicion: "local",
        estado: "programado", planilla: {}, creadoPor: "x",
      }),
    );
  });

  test("el staff de la división carga y borra eventos; reloj y bonus en el partido", async () => {
    const s = db(STAFF);
    await assertSucceeds(setDoc(doc(s, "partidos", "p1", "eventos", "e1"), evento()));
    await assertSucceeds(getDocs(query(collection(s, "partidos", "p1", "eventos"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(deleteDoc(doc(s, "partidos", "p1", "eventos", "e1")));
    await assertSucceeds(updateDoc(doc(s, "partidos", "p1"), { reloj: { duracion: 40, marcas: [1] } }));
    await assertSucceeds(updateDoc(doc(s, "partidos", "p1"), { estado: "jugado", puntosFavor: 5, puntosContra: 0, bonusOfensivo: false, bonusDefensivo: false }));
    await assertFails(updateDoc(doc(s, "partidos", "p1"), { bonusOfensivo: "si" }));
  });

  test("valida el evento: tipo, equipo, minuto, división del partido y autor", async () => {
    const s = db(STAFF);
    await assertFails(setDoc(doc(s, "partidos", "p1", "eventos", "e1"), evento({ tipo: "gol" })));
    await assertFails(setDoc(doc(s, "partidos", "p1", "eventos", "e1"), evento({ equipo: "otro" })));
    await assertFails(setDoc(doc(s, "partidos", "p1", "eventos", "e1"), evento({ minuto: -1 })));
    await assertFails(setDoc(doc(s, "partidos", "p1", "eventos", "e1"), evento({ creadoPor: "otro" })));
    await assertFails(setDoc(doc(db(COORD), "partidos", "p1", "eventos", "e1"), evento({ divisionId: "m19", creadoPor: COORD.uid })));
    await assertSucceeds(setDoc(doc(s, "partidos", "p1", "eventos", "e1"), evento()));
    await assertFails(updateDoc(doc(s, "partidos", "p1", "eventos", "e1"), { minuto: 13 }));
  });

  test("jugador, médico y PF no ven ni cargan eventos", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "partidos", "p1", "eventos", "e1"), evento()));
    for (const u of [JUG, MED, PF]) {
      await assertFails(getDoc(doc(db(u), "partidos", "p1", "eventos", "e1")));
      await assertFails(setDoc(doc(db(u), "partidos", "p1", "eventos", "e2"), evento({ creadoPor: u.uid })));
    }
  });
});

describe("gimnasio", () => {
  const rutina = (extra = {}) => ({
    divisionId: "plantel", temporada: T, nombre: "Fuerza A", grupo: "forwards", dias: [1, 4],
    ejercicios: [{ ejercicioId: "sentadilla", series: 4, reps: 6, pct: 80 }],
    actualizada: serverTimestamp(), actualizadaPor: PF.uid, ...extra,
  });

  test("el PF crea, edita y borra rutinas; el staff de la división las lee", async () => {
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioRutinas", "r1"), rutina()));
    await assertSucceeds(updateDoc(doc(db(PF), "gimnasioRutinas", "r1"), { nombre: "Fuerza B", actualizadaPor: PF.uid }));
    await assertSucceeds(getDocs(query(collection(db(STAFF), "gimnasioRutinas"), where("divisionId", "==", "plantel"))));
    await assertFails(getDocs(query(collection(db(STAFF), "gimnasioRutinas"), where("divisionId", "==", "m19"))));
    await assertSucceeds(deleteDoc(doc(db(PF), "gimnasioRutinas", "r1")));
  });

  test("el AT consulta el gimnasio de su división, no carga", async () => {
    const a = db(AT);
    await assertSucceeds(getDocs(query(collection(a, "gimnasioRutinas"), where("divisionId", "==", "plantel"))));
    await assertFails(getDocs(query(collection(a, "gimnasioRutinas"), where("divisionId", "==", "m19"))));
    await assertSucceeds(getDocs(query(collection(a, "gimnasioSesiones"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDocs(query(collection(a, "gimnasioSemanas"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDocs(query(collection(a, "gimnasioRanking"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDoc(doc(a, "gimnasioConfig", "plantel")));
    await assertFails(getDoc(doc(a, "gimnasioConfig", "m19")));
    await assertFails(setDoc(doc(a, "gimnasioRutinas", "r1"), rutina({ actualizadaPor: AT.uid })));
  });

  test("rutina con bloques y superseries: hasta 20 ejercicios", async () => {
    const l = { ejercicioId: "remo", series: 3, reps: 8, repsMax: 10, kg: null, pct: null, bloque: "Fuerza", junto: true, seg: false, lado: false };
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioRutinas", "r20"), rutina({ ejercicios: Array(20).fill(l) })));
    await assertFails(setDoc(doc(db(PF), "gimnasioRutinas", "r21"), rutina({ ejercicios: Array(21).fill(l) })));
    // Plan en varias semanas (opcional): 2 a 8 semanas
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioRutinas", "rp"), rutina({ semanas: 4, inicio: "2027-03-01" })));
    await assertFails(setDoc(doc(db(PF), "gimnasioRutinas", "rp9"), rutina({ semanas: 9, inicio: "2027-03-01" })));
    await assertFails(setDoc(doc(db(PF), "gimnasioRutinas", "rp1"), rutina({ semanas: 4, inicio: 20270301 })));
  });

  test("staff, médico y jugador no arman rutinas; el jugador lee solo las de su división", async () => {
    await assertFails(setDoc(doc(db(STAFF), "gimnasioRutinas", "r1"), rutina({ actualizadaPor: STAFF.uid })));
    await assertFails(setDoc(doc(db(MED), "gimnasioRutinas", "r1"), rutina({ actualizadaPor: MED.uid })));
    await assertFails(setDoc(doc(db(JUG), "gimnasioRutinas", "r1"), rutina({ actualizadaPor: JUG.uid })));
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "gimnasioRutinas", "r1"), rutina());
      await setDoc(doc(c.firestore(), "gimnasioRutinas", "r2"), rutina({ divisionId: "m19" }));
    });
    await assertSucceeds(getDoc(doc(db(JUG), "gimnasioRutinas", "r1")));
    await assertSucceeds(getDocs(query(collection(db(JUG), "gimnasioRutinas"), where("divisionId", "==", "plantel"))));
    await assertFails(getDoc(doc(db(JUG), "gimnasioRutinas", "r2")));
    await assertSucceeds(getDoc(doc(db(MED), "gimnasioRutinas", "r1"))); // el médico consulta el gimnasio
    await assertSucceeds(getDoc(doc(db(AT), "gimnasioRutinas", "r1")));
  });

  test("el jugador avisa que hizo una rutina de su división (últimos 7 días) y lo lee el PF", async () => {
    const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const hace = (n) => new Date(Date.now() - 3 * 3600e3 - n * 864e5).toISOString().slice(0, 10);
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "gimnasioRutinas", "r1"), rutina());
      await setDoc(doc(c.firestore(), "gimnasioRutinas", "r2"), rutina({ divisionId: "m19" }));
    });
    const aviso = (fecha, extra = {}) => ({
      jugadorId: "11111111", divisionId: "plantel", rutinaId: "r1", rutinaNombre: "Fuerza A", fecha, semana: fecha,
      rpe: 7, minutos: 60, creado: serverTimestamp(), ...extra,
    });
    const j = db(JUG);
    await assertSucceeds(setDoc(doc(j, "gimnasioAvisos", `11111111_${hoy}_r1`), aviso(hoy)));
    await assertSucceeds(setDoc(doc(j, "gimnasioAvisos", `11111111_${hace(2)}_r1`), aviso(hace(2), { rpe: null, minutos: null })));
    await assertFails(setDoc(doc(j, "gimnasioAvisos", `11111111_${hace(9)}_r1`), aviso(hace(9))));
    await assertFails(setDoc(doc(j, "gimnasioAvisos", `11111111_${hoy}_r2`), aviso(hoy, { rutinaId: "r2" })));
    await assertFails(setDoc(doc(j, "gimnasioAvisos", `22222222_${hoy}_r1`), aviso(hoy, { jugadorId: "22222222" })));
    await assertFails(setDoc(doc(j, "gimnasioAvisos", `11111111_${hoy}_r1`), aviso(hoy, { rpe: 11 })));
    // Wellness opcional (1 a 5)
    await assertSucceeds(setDoc(doc(j, "gimnasioAvisos", `11111111_${hace(1)}_r1`), aviso(hace(1), { sueno: 4, energia: 2, estres: null })));
    await assertFails(setDoc(doc(j, "gimnasioAvisos", `11111111_${hace(1)}_r1`), aviso(hace(1), { sueno: 6 })));
    await assertFails(setDoc(doc(j, "gimnasioAvisos", `11111111_${hace(1)}_r1`), aviso(hace(1), { animo: 3 })));
    // Registro serie por serie (opcional, hasta 20 ejercicios)
    const serie = { ejercicioId: "sentadilla", series: [{ reps: 5, kg: 100, rir: 2 }] };
    await assertSucceeds(setDoc(doc(j, "gimnasioAvisos", `11111111_${hace(1)}_r1`), aviso(hace(1), { ejercicios: [serie] })));
    await assertFails(setDoc(doc(j, "gimnasioAvisos", `11111111_${hace(1)}_r1`), aviso(hace(1), { ejercicios: Array(21).fill(serie) })));
    await assertFails(setDoc(doc(j, "gimnasioAvisos", `11111111_${hace(1)}_r1`), aviso(hace(1), { ejercicios: "sentadilla" })));
    await assertSucceeds(getDocs(query(collection(j, "gimnasioAvisos"), where("jugadorId", "==", "11111111"))));
    await assertSucceeds(getDocs(query(collection(db(PF), "gimnasioAvisos"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDocs(query(collection(db(STAFF), "gimnasioAvisos"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDocs(query(collection(db(MED), "gimnasioAvisos"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDocs(query(collection(db(AT), "gimnasioAvisos"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(deleteDoc(doc(j, "gimnasioAvisos", `11111111_${hoy}_r1`)));
  });

  test("rutina inválida: sin ejercicios, grupo raro, otra temporada o cambiar la división", async () => {
    await assertFails(setDoc(doc(db(PF), "gimnasioRutinas", "r1"), rutina({ ejercicios: [] })));
    await assertFails(setDoc(doc(db(PF), "gimnasioRutinas", "r1"), rutina({ grupo: "otros" })));
    await assertFails(setDoc(doc(db(PF), "gimnasioRutinas", "r1"), rutina({ temporada: "2025" })));
    await assertSucceeds(setDoc(doc(db(COORD), "gimnasioRutinas", "r1"), rutina({ actualizadaPor: COORD.uid })));
    await assertFails(updateDoc(doc(db(COORD), "gimnasioRutinas", "r1"), { divisionId: "m19", actualizadaPor: COORD.uid }));
  });

  test("ejercicios propios: los crea el PF; los leen el staff y el jugador", async () => {
    const e = { nombre: "Face pull", grupo: "traccion", test: null, creado: serverTimestamp(), creadoPor: PF.uid };
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioEjercicios", "face-pull"), e));
    await assertFails(setDoc(doc(db(STAFF), "gimnasioEjercicios", "x"), { ...e, creadoPor: STAFF.uid }));
    await assertFails(setDoc(doc(db(PF), "gimnasioEjercicios", "y"), { ...e, grupo: "brazos" }));
    await assertSucceeds(getDocs(collection(db(STAFF), "gimnasioEjercicios")));
    await assertSucceeds(getDocs(collection(db(JUG), "gimnasioEjercicios"))); // ve el catálogo (ampliación 12/2026)
    await assertFails(updateDoc(doc(db(PF), "gimnasioEjercicios", "face-pull"), { nombre: "Otro" }));
    await assertSucceeds(deleteDoc(doc(db(PF), "gimnasioEjercicios", "face-pull")));
  });

  test("sesiones: el PF las crea y registra; el staff de la división las lee; el jugador no", async () => {
    const ses = {
      divisionId: "plantel", fecha: "2026-11-20", rutinaId: "r1", rutinaNombre: "Fuerza A", temporada: T, duracion: 60,
      registros: {}, creada: serverTimestamp(), creadaPor: PF.uid, actualizada: serverTimestamp(),
    };
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioSesiones", "plantel_2026-11-20_r1"), ses));
    await assertSucceeds(updateDoc(doc(db(PF), "gimnasioSesiones", "plantel_2026-11-20_r1"), {
      "registros.11111111": { rpe: 7, ejercicios: [{ ejercicioId: "sentadilla", series: 4, reps: 6, kg: 100 }] }, actualizada: serverTimestamp(),
    }));
    await assertSucceeds(getDoc(doc(db(STAFF), "gimnasioSesiones", "plantel_2026-11-20_r1")));
    await assertFails(getDoc(doc(db(JUG), "gimnasioSesiones", "plantel_2026-11-20_r1")));
    await assertFails(updateDoc(doc(db(STAFF), "gimnasioSesiones", "plantel_2026-11-20_r1"), { duracion: 90 }));
    await assertFails(updateDoc(doc(db(PF), "gimnasioSesiones", "plantel_2026-11-20_r1"), { duracion: 0 }));
    await assertFails(updateDoc(doc(db(PF), "gimnasioSesiones", "plantel_2026-11-20_r1"), { fecha: "2026-11-21" }));
    // id que no coincide, fecha futura u otra temporada
    await assertFails(setDoc(doc(db(PF), "gimnasioSesiones", "plantel_2026-11-21_r1"), ses));
    await assertFails(setDoc(doc(db(PF), "gimnasioSesiones", "plantel_2099-01-01_r1"), { ...ses, fecha: "2099-01-01" }));
    await assertFails(setDoc(doc(db(PF), "gimnasioSesiones", "plantel_2026-11-19_r1"), { ...ses, fecha: "2026-11-19", temporada: "2025" }));
    await assertFails(setDoc(doc(db(STAFF), "gimnasioSesiones", "plantel_2026-11-18_r1"), { ...ses, fecha: "2026-11-18", creadaPor: STAFF.uid }));
    await assertSucceeds(deleteDoc(doc(db(PF), "gimnasioSesiones", "plantel_2026-11-20_r1")));
  });

  test("semanas y objetivo: los escribe el PF; el staff lee los de su división; el jugador solo su objetivo", async () => {
    const sem = { divisionId: "plantel", lunes: "2026-11-30", jugadores: { "11111111": { sesiones: 2, carga: 3000, cargaInterna: 840 } }, actualizada: serverTimestamp() };
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioSemanas", "plantel_2026-11-30"), sem));
    await assertFails(setDoc(doc(db(PF), "gimnasioSemanas", "plantel_2026-12-07"), sem)); // id no coincide
    await assertFails(setDoc(doc(db(STAFF), "gimnasioSemanas", "plantel_2026-11-30"), sem));
    await assertSucceeds(getDoc(doc(db(STAFF), "gimnasioSemanas", "plantel_2026-11-30")));
    await assertSucceeds(getDoc(doc(db(STAFF), "gimnasioSemanas", "plantel_2026-11-23"))); // no existe: se puede preguntar
    await assertFails(getDoc(doc(db(JUG), "gimnasioSemanas", "plantel_2026-11-30")));
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "gimnasioSemanas", "m19_2026-11-30"), { ...sem, divisionId: "m19" }));
    await assertFails(getDoc(doc(db(STAFF), "gimnasioSemanas", "m19_2026-11-30")));

    const obj = { objetivoSemanal: 3, actualizada: serverTimestamp(), actualizadaPor: PF.uid };
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioConfig", "plantel"), obj));
    await assertFails(setDoc(doc(db(PF), "gimnasioConfig", "plantel"), { ...obj, objetivoSemanal: 9 }));
    await assertFails(setDoc(doc(db(STAFF), "gimnasioConfig", "plantel"), { ...obj, actualizadaPor: STAFF.uid }));
    await assertSucceeds(getDoc(doc(db(STAFF), "gimnasioConfig", "plantel")));
    await assertSucceeds(getDoc(doc(db(JUG), "gimnasioConfig", "plantel"))); // su objetivo semanal
    await assertFails(getDoc(doc(db(JUG), "gimnasioConfig", "m19")));
    // El objetivo semanal se crea y se edita, pero no se borra (modelo de permisos: VCE)
    for (const u of [PF, COORD, ADMIN]) await assertFails(deleteDoc(doc(db(u), "gimnasioConfig", "plantel")));
  });

  test("sesiones: semana = lunes (no posterior a la fecha)", async () => {
    const ses = {
      divisionId: "plantel", fecha: "2026-11-20", semana: "2026-11-16", rutinaId: "r1", rutinaNombre: "Fuerza A", temporada: T,
      duracion: null, registros: {}, creada: serverTimestamp(), creadaPor: PF.uid, actualizada: serverTimestamp(),
    };
    await assertFails(setDoc(doc(db(PF), "gimnasioSesiones", "plantel_2026-11-20_r1"), { ...ses, semana: "2026-11-23" }));
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioSesiones", "plantel_2026-11-20_r1"), ses));
  });
});

describe("peso y altura (unificado con Nutrición)", () => {
  const med = (uid, extra = {}) => ({ mes: "2026-12", pesoKg: 92.5, estaturaM: 1.86, fuente: "R-360", fecha: serverTimestamp(), cargadoPor: uid, ...extra });

  test("mediciones mensuales: quedan como historial; ya no las cargan staff, PF ni médico", async () => {
    for (const u of [STAFF, PF, MED, JUG]) await assertFails(setDoc(doc(db(u), "jugadores", "11111111", "mediciones", "2026-12"), med(u.uid)));
    await assertSucceeds(getDoc(doc(db(JUG), "jugadores", "11111111", "mediciones", "2026-12")));
    await assertSucceeds(getDoc(doc(db(STAFF), "jugadores", "11111111", "mediciones", "2026-12")));
  });

  test("medicionesMes ya no existe (todo denegado)", async () => {
    const r = { divisionId: "plantel", mes: "2026-12", jugadores: {}, actualizada: serverTimestamp() };
    await assertFails(setDoc(doc(db(ADMIN), "medicionesMes", "plantel_2026-12"), r));
    await assertFails(getDoc(doc(db(STAFF), "medicionesMes", "plantel_2026-12")));
  });
});

describe("manager y asistente táctico", () => {
  const sembrar = (ruta, data) => env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), ...ruta), data));
  const lesion = { jugadorId: "11111111", divisionId: "plantel", temporada: T, fecha: "2026-11-20", contexto: "partido",
    zona: "Rodilla", lado: "izq", tipo: null, estado: "activa", fechaAlta: null, diasBaja: null, comentario: null,
    origen: "staff", creadaPor: MAN.uid };

  test("el admin autoriza manager y AT solo con divisiones", async () => {
    const a = db(ADMIN);
    await assertSucceeds(setDoc(doc(a, "autorizaciones", "m@ejemplo.com"), { email: "m@ejemplo.com", nombre: "M", rol: "manager", divisiones: ["m19"] }));
    await assertSucceeds(setDoc(doc(a, "autorizaciones", "t@ejemplo.com"), { email: "t@ejemplo.com", nombre: "T", rol: "at", divisiones: ["m19"] }));
    await assertFails(setDoc(doc(a, "autorizaciones", "x@ejemplo.com"), { email: "x@ejemplo.com", nombre: "X", rol: "at" }));
    await assertFails(setDoc(doc(a, "autorizaciones", "y@ejemplo.com"), { email: "y@ejemplo.com", nombre: "Y", rol: "manager", divisiones: [] }));
  });

  test("manager: como el staff (lista, lesiones, contacto), pero sin notas médicas", async () => {
    const m = db(MAN);
    await assertSucceeds(getDoc(doc(m, "jugadores", "11111111", "privado", "datos")));
    await assertFails(getDoc(doc(m, "jugadores", "22222222")));
    await assertSucceeds(setDoc(doc(m, "lesiones", "l1"), lesion));
    await sembrar(["lesiones", "l1", "privado", "notas"], { divisionId: "plantel", texto: "Nota" });
    await assertFails(getDoc(doc(m, "lesiones", "l1", "privado", "notas")));
    await assertFails(setDoc(doc(m, "lesiones", "l1", "privado", "notas"), { divisionId: "plantel", texto: "x" }));
    await assertFails(getDoc(doc(db(STAFF), "lesiones", "l1", "privado", "notas")));
  });

  test("AT: consulta jugadores, asistencia, partidos y lesiones de su división; no carga ni ve datos sensibles", async () => {
    const t = db(AT);
    await sembrar(["lesiones", "l1"], lesion);
    await sembrar(["lesiones", "l1", "privado", "notas"], { divisionId: "plantel", texto: "Nota" });
    await sembrar(["partidos", "p1"], { divisionId: "plantel", rival: "Rival" });
    await sembrar(["sesiones", "plantel_2026-11-20_19-00"], { divisionId: "plantel", fecha: "2026-11-20" });
    await sembrar(["presentismoTotales", "2026_plantel"], { divisionId: "plantel", temporada: "2026", jugadores: {} });
    await assertSucceeds(getDoc(doc(t, "jugadores", "11111111")));
    await assertFails(getDoc(doc(t, "jugadores", "22222222")));
    await assertFails(getDoc(doc(t, "jugadores", "11111111", "privado", "datos")));
    await assertFails(getDoc(doc(t, "jugadores", "11111111", "mediciones", "2026-12")));
    await assertSucceeds(getDoc(doc(t, "lesiones", "l1")));
    await assertFails(getDoc(doc(t, "lesiones", "l1", "privado", "notas")));
    await assertSucceeds(getDoc(doc(t, "partidos", "p1")));
    await assertSucceeds(getDoc(doc(t, "sesiones", "plantel_2026-11-20_19-00")));
    await assertSucceeds(getDoc(doc(t, "presentismoTotales", "2026_plantel")));
    await assertFails(setDoc(doc(t, "partidos", "p2"), { divisionId: "plantel", rival: "X" }));
    await assertFails(setDoc(doc(t, "lesiones", "l2"), { ...lesion, creadaPor: AT.uid }));
    await assertFails(updateDoc(doc(t, "jugadores", "11111111"), { equipoActual: null }));
    await assertFails(getDocs(collection(t, "tests")));
  });
});

describe("nutrición", () => {
  const hoy = () => {
    const t = new Date(Date.now() - 3 * 3600 * 1000);
    return t.toISOString().slice(0, 10);
  };
  const objetivos = (uid) => ({
    jugadorId: "11111111", mtb: 2150, gaf: 1350, kcal: null, hcGkg: 5, protGkg: 2,
    minerales: { hierro: 15, calcio: 1000 }, aguaMlKg: 35, aguaExtraMl: 700, aguaIndicaciones: "500 ml antes",
    adiposaMinG: 15000, adiposaMaxG: 17500, proximoControl: "2027-01-15", proximoControlNota: "Antropometría",
    objetivos: "Bajar masa adiposa", actualizada: serverTimestamp(), actualizadaPor: uid,
  });
  const control = (uid, extra = {}) => ({
    fecha: "2026-03-10", origen: "consultorio", pesoKg: 98.4, adiposaG: 21800, muscularG: 46200,
    divisionId: "plantel", temporada: 2026, cargadoPor: uid, creado: serverTimestamp(), ...extra,
  });
  const agua = (extra = {}) => ({
    jugadorId: "11111111", divisionId: "plantel", fecha: hoy(),
    registros: [{ hora: "08:00", ml: 500, tipo: "Agua", momento: "Durante el día" }],
    totalMl: 500, orina: 3, actualizado: serverTimestamp(), ...extra,
  });

  test("el admin autoriza una nutricionista y le asigna el rol", async () => {
    await assertSucceeds(setDoc(doc(db(ADMIN), "autorizaciones", "n2@ejemplo.com"), { email: "n2@ejemplo.com", nombre: "N2", rol: "nutricionista" }));
    await assertSucceeds(updateDoc(doc(db(ADMIN), "users", STAFF.uid), { rol: "nutricionista" }));
  });

  test("la nutricionista ve jugadores de todas las divisiones, pero no los datos privados", async () => {
    await assertSucceeds(getDoc(doc(db(NUT), "jugadores", "22222222")));
    await assertFails(getDoc(doc(db(NUT), "jugadores", "22222222", "privado", "datos")));
  });

  test("objetivos: los carga la nutricionista; los ven el jugador, el staff de la división, PF y médico", async () => {
    await assertSucceeds(setDoc(doc(db(NUT), "nutricion", "11111111"), objetivos(NUT.uid)));
    for (const u of [JUG, STAFF, MAN, PF, MED, COORD]) await assertSucceeds(getDoc(doc(db(u), "nutricion", "11111111")));
    await assertFails(getDoc(doc(db(AT), "nutricion", "11111111")));
    await assertFails(getDoc(doc(db(OTRO), "nutricion", "11111111")));
    for (const u of [JUG, STAFF, PF, MED]) await assertFails(setDoc(doc(db(u), "nutricion", "11111111"), objetivos(u.uid)));
  });

  test("objetivos inválidos: campo de más, proteínas fuera de rango, otro jugadorId o mineral desconocido", async () => {
    await assertFails(setDoc(doc(db(NUT), "nutricion", "11111111"), { ...objetivos(NUT.uid), extra: 1 }));
    await assertFails(setDoc(doc(db(NUT), "nutricion", "11111111"), { ...objetivos(NUT.uid), protGkg: 6 }));
    await assertFails(setDoc(doc(db(NUT), "nutricion", "11111111"), { ...objetivos(NUT.uid), jugadorId: "22222222" }));
    await assertFails(setDoc(doc(db(NUT), "nutricion", "11111111"), { ...objetivos(NUT.uid), minerales: { plomo: 1 } }));
  });

  test("controles de consultorio: los carga la nutricionista; el jugador y el staff los leen pero no los cargan", async () => {
    const ref = (u) => doc(db(u), "jugadores", "11111111", "antropometria", "2026-03-10");
    await assertSucceeds(setDoc(ref(NUT), control(NUT.uid)));
    await assertSucceeds(getDoc(ref(JUG)));
    await assertSucceeds(getDoc(ref(STAFF)));
    await assertFails(getDoc(ref(AT)));
    await assertFails(setDoc(ref(JUG), control(JUG.uid)));
    await assertFails(setDoc(ref(STAFF), control(STAFF.uid)));
    await assertFails(setDoc(doc(db(NUT), "jugadores", "11111111", "antropometria", "2026-03-11"), control(NUT.uid)));
    await assertFails(setDoc(ref(NUT), control(NUT.uid, { pesoKg: 250 })));
    await assertFails(setDoc(ref(NUT), control(NUT.uid, { temporada: 2025 })));
    await assertSucceeds(setDoc(ref(NUT), control(NUT.uid, { estaturaM: 1.86 })));
    await assertFails(setDoc(ref(NUT), control(NUT.uid, { estaturaM: 2.6 })));
  });

  test("divisiones infantiles (M14 a M6) son válidas en el control; M5 no", async () => {
    const ref = (u) => doc(db(u), "jugadores", "11111111", "antropometria", "2026-03-10");
    await assertSucceeds(setDoc(ref(NUT), control(NUT.uid, { divisionId: "m14" })));
    await assertSucceeds(setDoc(ref(NUT), control(NUT.uid, { divisionId: "m6" })));
    await assertFails(setDoc(ref(NUT), control(NUT.uid, { divisionId: "m5" })));
  });

  test("peso en casa: el jugador carga peso y estatura, de los últimos 7 días", async () => {
    const f = hoy();
    const ok = control(JUG.uid, { fecha: f, origen: "casa", adiposaG: null, muscularG: null, temporada: Number(f.slice(0, 4)) });
    await assertSucceeds(setDoc(doc(db(JUG), "jugadores", "11111111", "antropometria", `casa-${f}`), ok));
    await assertFails(setDoc(doc(db(JUG), "jugadores", "11111111", "antropometria", `casa-${f}`), { ...ok, adiposaG: 20000 }));
    await assertSucceeds(setDoc(doc(db(JUG), "jugadores", "11111111", "antropometria", `casa-${f}`), { ...ok, estaturaM: 1.82 }));
    await assertFails(setDoc(doc(db(JUG), "jugadores", "11111111", "antropometria", `casa-${f}`), { ...ok, estaturaM: 1.0 }));
    await assertFails(setDoc(doc(db(JUG), "jugadores", "11111111", "antropometria", f), ok));
    await assertFails(setDoc(doc(db(JUG), "jugadores", "22222222", "antropometria", `casa-${f}`), { ...ok, divisionId: "m19" }));
    await assertSucceeds(deleteDoc(doc(db(JUG), "jugadores", "11111111", "antropometria", `casa-${f}`)));
  });

  test("hidratación: el jugador registra su día; la leen el staff de la división y la nutricionista", async () => {
    const id = `11111111_${hoy()}`;
    await assertSucceeds(setDoc(doc(db(JUG), "hidratacion", id), agua()));
    await assertSucceeds(getDoc(doc(db(STAFF), "hidratacion", id)));
    await assertSucceeds(getDoc(doc(db(NUT), "hidratacion", id)));
    await assertSucceeds(getDoc(doc(db(JUG), "hidratacion", "11111111_2026-01-01")));
    await assertFails(getDoc(doc(db(AT), "hidratacion", id)));
    await assertFails(getDoc(doc(db(JUG), "hidratacion", `22222222_${hoy()}`)));
    await assertFails(setDoc(doc(db(STAFF), "hidratacion", id), agua()));
    await assertFails(setDoc(doc(db(JUG), "hidratacion", id), agua({ orina: 9 })));
    await assertFails(setDoc(doc(db(JUG), "hidratacion", "11111111_2025-01-01"), agua({ fecha: "2025-01-01" })));
    await assertFails(setDoc(doc(db(JUG), "hidratacion", `22222222_${hoy()}`), agua({ jugadorId: "22222222", divisionId: "m19" })));
  });

  test("peso objetivo en los objetivos: de 30 a 200 kg o null", async () => {
    await assertSucceeds(setDoc(doc(db(NUT), "nutricion", "11111111"), { ...objetivos(NUT.uid), pesoObjetivoKg: 92 }));
    await assertSucceeds(setDoc(doc(db(NUT), "nutricion", "11111111"), { ...objetivos(NUT.uid), pesoObjetivoKg: null }));
    await assertFails(setDoc(doc(db(NUT), "nutricion", "11111111"), { ...objetivos(NUT.uid), pesoObjetivoKg: 10 }));
  });

  test("KPIs del Inicio: los escribe la nutricionista y los ven nutricionista, médico y Capitanía", async () => {
    const kpi = doc(db(NUT), "nutricionKpi", "2027");
    await assertSucceeds(setDoc(kpi, { inicio: "2027-02-01", limite: "2027-05-31", meta: 120, controles: { "11111111": [{ f: "2027-02-03", kg: 94 }] }, objetivos: { "11111111": 92 } }));
    await assertSucceeds(setDoc(kpi, { meta: null }, { merge: true }));
    for (const u of [NUT, MED, COORD, ADMIN]) await assertSucceeds(getDoc(doc(db(u), "nutricionKpi", "2027")));
    for (const u of [STAFF, PF, AT, JUG, OTRO]) await assertFails(getDoc(doc(db(u), "nutricionKpi", "2027")));
    await assertFails(setDoc(kpi, { meta: 0 }, { merge: true }));
    await assertFails(setDoc(kpi, { extra: 1 }, { merge: true }));
    await assertFails(setDoc(doc(db(NUT), "nutricionKpi", "abcd"), { meta: 10 }));
    for (const u of [STAFF, PF, MED]) await assertFails(setDoc(doc(db(u), "nutricionKpi", "2027"), { meta: 5 }, { merge: true }));
  });

  test("KPIs del Inicio: el jugador solo actualiza su propio peso en casa", async () => {
    const mio = { "11111111": [{ f: "2027-02-04", kg: 93.5 }] };
    await assertSucceeds(setDoc(doc(db(JUG), "nutricionKpi", "2028"), { casa: mio }, { merge: true })); // crea
    await assertSucceeds(setDoc(doc(db(NUT), "nutricionKpi", "2027"), { meta: 50, casa: { "22222222": [{ f: "2027-02-01", kg: 70 }] } }));
    await assertSucceeds(setDoc(doc(db(JUG), "nutricionKpi", "2027"), { casa: mio }, { merge: true })); // actualiza
    await assertFails(setDoc(doc(db(JUG), "nutricionKpi", "2027"), { casa: { "22222222": [{ f: "2027-02-04", kg: 70 }] } }, { merge: true }));
    await assertFails(setDoc(doc(db(JUG), "nutricionKpi", "2027"), { meta: 1 }, { merge: true }));
    await assertFails(setDoc(doc(db(JUG), "nutricionKpi", "2027"), { objetivos: { "11111111": 60 } }, { merge: true }));
    await assertFails(setDoc(doc(db(STAFF), "nutricionKpi", "2027"), { casa: mio }, { merge: true }));
  });

  test("próximos controles: la nutricionista consulta todos los agendados", async () => {
    await assertSucceeds(getDocs(query(collection(db(NUT), "nutricion"), where("proximoControl", ">=", "2026-01-01"), orderBy("proximoControl"), limit(8))));
  });
});

describe("plantillas de plan", () => {
  const t = (u, extra = {}) => ({
    nombre: "Defensa 1", bloques: [{ ejercicioId: null, nombre: "Movilidad", categoria: "fisica", minutos: 10, nota: "" }],
    actualizado: serverTimestamp(), actualizadoPor: u.uid, creadoPor: u.uid, ...extra,
  });

  test("arman AT, Capitanía y admin; staff y manager solo leen; jugador nada", async () => {
    await assertSucceeds(setDoc(doc(db(AT), "entrenamientoPlantillas", "t1"), t(AT)));
    await assertSucceeds(setDoc(doc(db(COORD), "entrenamientoPlantillas", "t2"), t(COORD)));
    for (const u of [STAFF, MAN, JUG, PF]) await assertFails(setDoc(doc(db(u), "entrenamientoPlantillas", "x"), t(u)));
    await assertSucceeds(getDocs(collection(db(STAFF), "entrenamientoPlantillas")));
    await assertSucceeds(getDocs(collection(db(MAN), "entrenamientoPlantillas")));
    await assertFails(getDocs(collection(db(JUG), "entrenamientoPlantillas")));
    await assertFails(setDoc(doc(db(AT), "entrenamientoPlantillas", "t3"), t(AT, { creadoPor: "otro" })));
    await assertFails(setDoc(doc(db(AT), "entrenamientoPlantillas", "t4"), t(AT, { nombre: "" })));
    await assertFails(setDoc(doc(db(AT), "entrenamientoPlantillas", "t5"), t(AT, { bloques: [] })));
  });

  test("el AT edita y borra solo las suyas; Capitanía, todas", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "entrenamientoPlantillas", "mia"), t(AT));
      await setDoc(doc(c.firestore(), "entrenamientoPlantillas", "ajena"), t({ uid: "otro-at" }));
    });
    await assertSucceeds(updateDoc(doc(db(AT), "entrenamientoPlantillas", "mia"), { nombre: "Defensa 2", actualizadoPor: AT.uid }));
    await assertFails(updateDoc(doc(db(AT), "entrenamientoPlantillas", "mia"), { creadoPor: "otro", actualizadoPor: AT.uid }));
    await assertFails(updateDoc(doc(db(AT), "entrenamientoPlantillas", "ajena"), { nombre: "X", actualizadoPor: AT.uid }));
    await assertFails(deleteDoc(doc(db(AT), "entrenamientoPlantillas", "ajena")));
    await assertSucceeds(updateDoc(doc(db(COORD), "entrenamientoPlantillas", "ajena"), { nombre: "X", actualizadoPor: COORD.uid }));
    await assertSucceeds(deleteDoc(doc(db(AT), "entrenamientoPlantillas", "mia")));
  });
});

describe("rutinas individuales", () => {
  const ind = (uid, extra = {}) => ({
    jugadorId: "11111111", divisionId: "plantel", temporada: T, nombre: "Readaptación rodilla", grupo: "todos", dias: [2, 4],
    ejercicios: [{ ejercicioId: "sentadilla", series: 3, reps: 10, kg: null, pct: 50 }], hasta: "2026-12-31",
    actualizada: serverTimestamp(), actualizadaPor: uid, ...extra,
  });

  test("asignan PF y médico; AT, staff, manager y jugadores no", async () => {
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioIndividuales", "i1"), ind(PF.uid)));
    await assertSucceeds(setDoc(doc(db(MED), "gimnasioIndividuales", "i2"), ind(MED.uid, { hasta: null })));
    await assertFails(setDoc(doc(db(AT), "gimnasioIndividuales", "i3"), ind(AT.uid)));
    await assertFails(setDoc(doc(db(STAFF), "gimnasioIndividuales", "i5"), ind(STAFF.uid)));
    await assertFails(setDoc(doc(db(MAN), "gimnasioIndividuales", "i6"), ind(MAN.uid)));
    await assertFails(setDoc(doc(db(JUG), "gimnasioIndividuales", "i7"), ind(JUG.uid)));
    await assertFails(setDoc(doc(db(PF), "gimnasioIndividuales", "i8"), ind(PF.uid, { divisionId: "m19" }))); // no es su división
    await assertFails(setDoc(doc(db(PF), "gimnasioIndividuales", "i9"), ind(PF.uid, { hasta: "31/12" })));
    await assertFails(setDoc(doc(db(PF), "gimnasioIndividuales", "i10"), ind(PF.uid, { grupo: "backs" })));
    await assertFails(updateDoc(doc(db(AT), "gimnasioIndividuales", "i1"), { hasta: null, actualizadaPor: AT.uid }));
    await assertFails(deleteDoc(doc(db(AT), "gimnasioIndividuales", "i1")));
    await assertSucceeds(updateDoc(doc(db(MED), "gimnasioIndividuales", "i1"), { hasta: null, actualizadaPor: MED.uid }));
    await assertFails(updateDoc(doc(db(PF), "gimnasioIndividuales", "i1"), { jugadorId: "22222222", actualizadaPor: PF.uid }));
  });

  test("lectura: el jugador ve solo las suyas; staff y manager de la división las ven", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "gimnasioIndividuales", "i1"), ind(PF.uid));
      await setDoc(doc(c.firestore(), "gimnasioIndividuales", "i2"), ind(PF.uid, { jugadorId: "22222222", divisionId: "m19" }));
    });
    const col = (u) => collection(db(u), "gimnasioIndividuales");
    await assertSucceeds(getDocs(query(col(JUG), where("jugadorId", "==", "11111111"))));
    await assertFails(getDoc(doc(db(JUG), "gimnasioIndividuales", "i2")));
    await assertSucceeds(getDocs(query(col(STAFF), where("jugadorId", "==", "11111111"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDocs(query(col(MAN), where("jugadorId", "==", "11111111"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDocs(query(col(AT), where("jugadorId", "==", "11111111"), where("divisionId", "==", "plantel"))));
    await assertFails(getDoc(doc(db(STAFF), "gimnasioIndividuales", "i2")));
    await assertSucceeds(getDocs(query(col(MED), where("jugadorId", "==", "22222222"))));
  });

  test("el jugador avisa que hizo su rutina individual (no la de otro)", async () => {
    const hoy = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "gimnasioIndividuales", "i1"), ind(PF.uid));
      await setDoc(doc(c.firestore(), "gimnasioIndividuales", "i2"), ind(PF.uid, { jugadorId: "33333333" }));
    });
    const aviso = (rutinaId) => ({
      jugadorId: "11111111", divisionId: "plantel", rutinaId, rutinaNombre: "Readaptación rodilla", fecha: hoy, semana: hoy,
      rpe: 6, minutos: 40, creado: serverTimestamp(),
    });
    await assertSucceeds(setDoc(doc(db(JUG), "gimnasioAvisos", `11111111_${hoy}_i1`), aviso("i1")));
    await assertFails(setDoc(doc(db(JUG), "gimnasioAvisos", `11111111_${hoy}_i2`), aviso("i2")));
    await assertFails(setDoc(doc(db(JUG), "gimnasioAvisos", `11111111_${hoy}_nada`), aviso("nada")));
  });

  test("video y nota del ejercicio: los carga el PF; los leen staff, jugador, médico y AT", async () => {
    const d = (uid, extra = {}) => ({
      video: "https://youtu.be/abc123", nota: "Espalda neutra", actualizado: serverTimestamp(), actualizadoPor: uid, ...extra,
    });
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioDetalles", "sentadilla"), d(PF.uid)));
    await assertSucceeds(setDoc(doc(db(COORD), "gimnasioDetalles", "banca"), d(COORD.uid, { video: "https://drive.google.com/file/d/x/view", nota: null })));
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioDetalles", "sentadilla"), d(PF.uid, { video: null })));
    await assertFails(setDoc(doc(db(PF), "gimnasioDetalles", "remo"), d(PF.uid, { video: "https://vimeo.com/1" })));
    await assertFails(setDoc(doc(db(PF), "gimnasioDetalles", "remo"), d(PF.uid, { nota: "x".repeat(201) })));
    await assertFails(setDoc(doc(db(PF), "gimnasioDetalles", "remo"), d(PF.uid, { otro: 1 })));
    await assertFails(setDoc(doc(db(PF), "gimnasioDetalles", "remo"), d(COORD.uid)));
    for (const u of [STAFF, JUG, MED, AT]) {
      await assertFails(setDoc(doc(db(u), "gimnasioDetalles", `x-${u.uid}`), d(u.uid)));
      await assertSucceeds(getDocs(collection(db(u), "gimnasioDetalles")));
    }
    await assertFails(deleteDoc(doc(db(STAFF), "gimnasioDetalles", "sentadilla")));
    await assertSucceeds(deleteDoc(doc(db(PF), "gimnasioDetalles", "sentadilla")));
  });

  test("médico y AT leen el catálogo de ejercicios", async () => {
    await assertSucceeds(getDocs(collection(db(MED), "gimnasioEjercicios")));
    await assertSucceeds(getDocs(collection(db(AT), "gimnasioEjercicios")));
  });
});

describe("entrenamientos: biblioteca de ejercicios", () => {
  const ej = (uid, extra = {}) => ({
    nombre: "Rondo 4 vs 2", categoria: "destrezas", objetivo: "Pase bajo presión", descripcion: "Cuadrado de 10 m.",
    minutos: 10, jugadores: "6", video: "https://youtu.be/abc123", actualizado: serverTimestamp(), actualizadoPor: uid, creadoPor: uid, ...extra,
  });

  test("cargan AT, staff, manager, Capitanía y admin; PF, médico y jugador no", async () => {
    await assertSucceeds(setDoc(doc(db(AT), "entrenamientoEjercicios", "e1"), ej(AT.uid)));
    await assertSucceeds(setDoc(doc(db(COORD), "entrenamientoEjercicios", "e2"), ej(COORD.uid, { video: null, minutos: null })));
    await assertSucceeds(setDoc(doc(db(ADMIN), "entrenamientoEjercicios", "e3"), ej(ADMIN.uid, { video: "https://drive.google.com/file/d/x/view" })));
    await assertSucceeds(setDoc(doc(db(STAFF), "entrenamientoEjercicios", "e5"), ej(STAFF.uid)));
    await assertSucceeds(setDoc(doc(db(MAN), "entrenamientoEjercicios", "e6"), ej(MAN.uid)));
    await assertFails(setDoc(doc(db(STAFF), "entrenamientoEjercicios", "e7"), ej(STAFF.uid, { creadoPor: AT.uid })));
    for (const u of [PF, MED, JUG]) {
      await assertFails(setDoc(doc(db(u), "entrenamientoEjercicios", `x-${u.uid}`), ej(u.uid)));
    }
    await assertFails(setDoc(doc(db(AT), "entrenamientoEjercicios", "e4"), ej(AT.uid, { creadoPor: COORD.uid })));
  });

  test("el AT edita y borra solo los suyos; Capitanía y admin, todos", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "entrenamientoEjercicios", "e1"), ej(AT.uid));
      await setDoc(doc(c.firestore(), "entrenamientoEjercicios", "e2"), ej(COORD.uid));
      const viejo = ej(COORD.uid);
      delete viejo.creadoPor;
      await setDoc(doc(c.firestore(), "entrenamientoEjercicios", "e3"), viejo); // cargado antes de guardar el autor
    });
    const at = db(AT);
    await assertSucceeds(updateDoc(doc(at, "entrenamientoEjercicios", "e1"), { minutos: 15, actualizadoPor: AT.uid }));
    await assertFails(updateDoc(doc(at, "entrenamientoEjercicios", "e1"), { creadoPor: COORD.uid, actualizadoPor: AT.uid }));
    await assertFails(updateDoc(doc(at, "entrenamientoEjercicios", "e2"), { minutos: 15, actualizadoPor: AT.uid }));
    await assertFails(updateDoc(doc(at, "entrenamientoEjercicios", "e3"), { minutos: 15, actualizadoPor: AT.uid }));
    await assertFails(deleteDoc(doc(at, "entrenamientoEjercicios", "e2")));
    await assertSucceeds(updateDoc(doc(db(COORD), "entrenamientoEjercicios", "e1"), { minutos: 20, actualizadoPor: COORD.uid }));
    await assertSucceeds(updateDoc(doc(db(ADMIN), "entrenamientoEjercicios", "e3"), { minutos: 20, actualizadoPor: ADMIN.uid }));
    await assertSucceeds(deleteDoc(doc(at, "entrenamientoEjercicios", "e1")));
    await assertSucceeds(deleteDoc(doc(db(COORD), "entrenamientoEjercicios", "e2")));
  });

  test("staff y manager editan y borran solo los suyos (Videoteca)", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "entrenamientoEjercicios", "s1"), ej(STAFF.uid));
      await setDoc(doc(c.firestore(), "entrenamientoEjercicios", "a1"), ej(AT.uid));
    });
    await assertSucceeds(updateDoc(doc(db(STAFF), "entrenamientoEjercicios", "s1"), { minutos: 12, actualizadoPor: STAFF.uid }));
    await assertFails(updateDoc(doc(db(STAFF), "entrenamientoEjercicios", "a1"), { minutos: 12, actualizadoPor: STAFF.uid }));
    await assertFails(updateDoc(doc(db(MAN), "entrenamientoEjercicios", "s1"), { minutos: 12, actualizadoPor: MAN.uid }));
    await assertFails(deleteDoc(doc(db(MAN), "entrenamientoEjercicios", "s1")));
    await assertFails(deleteDoc(doc(db(STAFF), "entrenamientoEjercicios", "a1")));
    await assertSucceeds(deleteDoc(doc(db(STAFF), "entrenamientoEjercicios", "s1")));
  });

  test("leen AT, staff y manager; PF, médico y jugador no", async () => {
    await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), "entrenamientoEjercicios", "e1"), ej(AT.uid)));
    for (const u of [AT, STAFF, MAN, COORD]) await assertSucceeds(getDocs(collection(db(u), "entrenamientoEjercicios")));
    for (const u of [PF, MED, JUG]) await assertFails(getDocs(collection(db(u), "entrenamientoEjercicios")));
  });

  test("ejercicio inválido: categoría rara, video que no es de YouTube/Drive, minutos fuera de rango, campo extra", async () => {
    const a = (extra) => setDoc(doc(db(AT), "entrenamientoEjercicios", "e1"), ej(AT.uid, extra));
    await assertFails(a({ categoria: "otra" }));
    await assertFails(a({ categoria: "tecnica" })); // categoría anterior: ya no se guarda
    for (const c of ["scrum", "line", "maul", "ruck", "mgj", "defensa", "pie", "reinicios", "destrezas", "juego", "fisica"]) {
      await assertSucceeds(a({ categoria: c }));
    }
    await assertFails(a({ video: "https://ejemplo.com/video" }));
    await assertFails(a({ video: "http://youtu.be/abc" }));
    await assertFails(a({ minutos: 0 }));
    await assertFails(a({ nombre: "" }));
    await assertFails(a({ extra: true }));
    await assertFails(a({ actualizadoPor: "otro" }));
  });
});

describe("entrenamientos: planes por sesión", () => {
  const plan = (uid, extra = {}) => ({
    divisionId: "plantel", fecha: "2026-12-08", hora: "19:00", mes: "2026-12", temporada: "2026",
    bloques: [{ ejercicioId: "e1", nombre: "Rondo", categoria: "tecnica", minutos: 10, nota: "" }],
    actualizado: serverTimestamp(), actualizadoPor: uid, ...extra,
  });
  const resumen = { divisionId: "plantel", mes: "2026-12", planes: { "plantel_2026-12-08_19-00": { minutos: { tecnica: 10 }, ejercicios: ["e1"] } } };

  test("cargan AT de la división, Capitanía y admin; staff, manager, PF y jugador no", async () => {
    await assertSucceeds(setDoc(doc(db(AT), "entrenamientoPlanes", "plantel_2026-12-08_19-00"), plan(AT.uid)));
    await assertSucceeds(setDoc(doc(db(AT), "entrenamientoMes", "plantel_2026-12"), resumen));
    await assertSucceeds(setDoc(doc(db(COORD), "entrenamientoPlanes", "m19_2026-12-08_19-00"), plan(COORD.uid, { divisionId: "m19" })));
    await assertFails(setDoc(doc(db(AT), "entrenamientoPlanes", "m19_2026-12-10_19-00"), plan(AT.uid, { divisionId: "m19", fecha: "2026-12-10" })));
    for (const u of [STAFF, MAN, PF, JUG]) {
      await assertFails(setDoc(doc(db(u), "entrenamientoPlanes", "plantel_2026-12-08_19-00"), plan(u.uid)));
      await assertFails(setDoc(doc(db(u), "entrenamientoMes", "plantel_2026-12"), resumen));
    }
    await assertSucceeds(deleteDoc(doc(db(AT), "entrenamientoPlanes", "plantel_2026-12-08_19-00")));
  });

  test("leen staff y manager de la división; otra división, PF y jugador no", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "entrenamientoPlanes", "plantel_2026-12-08_19-00"), plan(AT.uid));
      await setDoc(doc(c.firestore(), "entrenamientoMes", "plantel_2026-12"), resumen);
      await setDoc(doc(c.firestore(), "entrenamientoMes", "m19_2026-12"), { ...resumen, divisionId: "m19" });
    });
    for (const u of [STAFF, MAN, AT]) {
      await assertSucceeds(getDoc(doc(db(u), "entrenamientoPlanes", "plantel_2026-12-08_19-00")));
      await assertSucceeds(getDoc(doc(db(u), "entrenamientoMes", "plantel_2026-12")));
      await assertFails(getDoc(doc(db(u), "entrenamientoMes", "m19_2026-12")));
    }
    await assertSucceeds(getDoc(doc(db(STAFF), "entrenamientoPlanes", "plantel_2026-12-10_19-00"))); // no existe
    for (const u of [PF, JUG]) await assertFails(getDoc(doc(db(u), "entrenamientoPlanes", "plantel_2026-12-08_19-00")));
  });

  test("plan inválido: id que no coincide, mes distinto, sin bloques, otra temporada", async () => {
    const a = (id, extra) => setDoc(doc(db(AT), "entrenamientoPlanes", id), plan(AT.uid, extra));
    await assertFails(a("plantel_2026-12-09_19-00", {}));
    await assertFails(a("plantel_2026-12-08_19-00", { mes: "2026-11" }));
    await assertFails(a("plantel_2026-12-08_19-00", { bloques: [] }));
    await assertFails(a("plantel_2026-12-08_19-00", { temporada: "2025" }));
    // se planifica a futuro: la temporada es el año de la fecha
    await assertSucceeds(setDoc(doc(db(AT), "entrenamientoPlanes", "plantel_2030-03-10_19-00"), plan(AT.uid, { fecha: "2030-03-10", mes: "2030-03", temporada: "2030" })));
    await assertFails(setDoc(doc(db(AT), "entrenamientoPlanes", "plantel_2030-03-11_19-00"), plan(AT.uid, { fecha: "2030-03-11", mes: "2030-03", temporada: "2026" })));
    await assertFails(setDoc(doc(db(AT), "entrenamientoMes", "plantel_2026-11"), resumen));
  });
});

describe("foto de perfil", () => {
  const foto = (extra = {}) => ({ imagen: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==", actualizada: serverTimestamp(), ...extra });

  test("el jugador sube, cambia y borra solo su foto", async () => {
    const d = db(JUG);
    await assertSucceeds(setDoc(doc(d, "fotos", "11111111"), foto()));
    await assertSucceeds(setDoc(doc(d, "fotos", "11111111"), foto()));
    await assertSucceeds(getDoc(doc(d, "fotos", "11111111")));
    await assertFails(setDoc(doc(d, "fotos", "22222222"), foto()));
    await assertSucceeds(deleteDoc(doc(d, "fotos", "11111111")));
  });

  test("solo JPEG chico, sin campos extra", async () => {
    const d = db(JUG);
    await assertFails(setDoc(doc(d, "fotos", "11111111"), foto({ imagen: "data:image/png;base64,iVBORw0KGgo=" })));
    await assertFails(setDoc(doc(d, "fotos", "11111111"), foto({ imagen: "https://ejemplo.com/a.jpg" })));
    await assertFails(setDoc(doc(d, "fotos", "11111111"), foto({ imagen: "data:image/jpeg;base64," + "A".repeat(150_000) })));
    await assertFails(setDoc(doc(d, "fotos", "11111111"), foto({ extra: 1 })));
  });

  test("la ven quienes ven la ficha; nadie más la carga ni la borra", async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "fotos", "11111111"), foto({ actualizada: new Date() }));
      await setDoc(doc(c.firestore(), "fotos", "22222222"), foto({ actualizada: new Date() }));
    });
    for (const u of [STAFF, MAN, AT, MED, PF, COORD, ADMIN]) await assertSucceeds(getDoc(doc(db(u), "fotos", "11111111")));
    for (const u of [STAFF, MAN, AT]) await assertFails(getDoc(doc(db(u), "fotos", "22222222")));
    await assertFails(getDoc(doc(db(JUG), "fotos", "22222222")));
    await assertFails(getDoc(doc(db(OTRO), "fotos", "11111111")));
    for (const u of [STAFF, ADMIN, COORD]) {
      await assertFails(setDoc(doc(db(u), "fotos", "11111111"), foto()));
      await assertFails(deleteDoc(doc(db(u), "fotos", "11111111")));
    }
  });
});

describe("mis datos (jugador)", () => {
  const ref = (u, id = "11111111") => doc(db(u), "jugadores", id, "privado", "datos");
  const contacto = { nombre: "Ana Uno", vinculo: "Madre", telefono: "+54 11 5555-0000" };

  test("el jugador ve sus datos y su peso; edita celular y contacto de emergencia", async () => {
    await assertSucceeds(getDoc(ref(JUG)));
    await assertSucceeds(getDocs(collection(db(JUG), "jugadores", "11111111", "mediciones")));
    await assertSucceeds(updateDoc(ref(JUG), { celular: "+54 11 4444-0000", celularPropio: true, contactoEmergencia: contacto }));
    await assertSucceeds(updateDoc(ref(JUG), { contactoEmergencia: { nombre: "", vinculo: "", telefono: "" } }));
  });

  test("no edita otros campos ni datos de otro jugador; se valida el formato", async () => {
    await assertFails(updateDoc(ref(JUG), { email: "otro@ejemplo.com" }));
    await assertFails(updateDoc(ref(JUG), { obraSocial: { nombre: "Y" } }));
    await assertFails(updateDoc(ref(JUG, "22222222"), { celular: "1144440000" }));
    await assertFails(updateDoc(ref(JUG), { celular: "llamame" }));
    await assertFails(updateDoc(ref(JUG), { celular: "1".repeat(30) }));
    await assertFails(updateDoc(ref(JUG), { celularPropio: false }));
    await assertFails(updateDoc(ref(JUG), { contactoEmergencia: { ...contacto, extra: "x" } }));
    await assertFails(updateDoc(ref(JUG), { contactoEmergencia: { ...contacto, nombre: "x".repeat(61) } }));
    await assertFails(updateDoc(ref(JUG), { contactoEmergencia: "Ana 1155550000" }));
    await assertFails(getDocs(collection(db(JUG), "jugadores", "22222222", "mediciones")));
  });
});

describe("organigrama", () => {
  const DIEGO = { uid: "u-diego", email: "diegocamps@cuba.org.ar" };
  const ref = (d, id = "p1") => doc(d, "organigrama", id);
  const nodo = { tipo: "persona", n: "Persona Uno", r: "Rol", padre: "raiz", orden: 1, jefe: true };

  test("cualquiera lo ve, incluso sin login", async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(ref(ctx.firestore()), nodo));
    await assertSucceeds(getDoc(ref(env.unauthenticatedContext().firestore())));
    await assertSucceeds(getDocs(collection(env.unauthenticatedContext().firestore(), "organigrama")));
    await assertSucceeds(getDoc(ref(db(JUG))));
  });

  test("solo los admins iniciales crean, editan y borran", async () => {
    await assertSucceeds(setDoc(ref(db(ADMIN)), nodo));
    await assertSucceeds(setDoc(ref(db(DIEGO), "g1"), { tipo: "grupo", t: "Área", padre: "raiz", orden: 2, division: false, acento: true }));
    await assertSucceeds(updateDoc(ref(db(DIEGO)), { n: "Otro nombre" }));
    await assertSucceeds(deleteDoc(ref(db(DIEGO), "g1")));
    for (const u of [COORD, STAFF, JUG, OTRO]) {
      await assertFails(setDoc(ref(db(u), "x"), nodo));
      await assertFails(updateDoc(ref(db(u)), { n: "X" }));
      await assertFails(deleteDoc(ref(db(u))));
    }
    await assertFails(setDoc(ref(env.unauthenticatedContext().firestore(), "x"), nodo));
  });

  test("un admin que no es inicial no edita", async () => {
    const ADMIN2 = { uid: "u-admin2", email: "admin2@ejemplo.com" };
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "users", ADMIN2.uid), { email: ADMIN2.email, nombre: "A2", rol: "admin" }));
    await assertFails(setDoc(ref(db(ADMIN2), "x"), nodo));
  });

  test("se valida el formato (sin campos extra como emails o teléfonos)", async () => {
    await assertFails(setDoc(ref(db(ADMIN)), { ...nodo, email: "x@ejemplo.com" }));
    await assertFails(setDoc(ref(db(ADMIN)), { ...nodo, tipo: "otro" }));
    await assertFails(setDoc(ref(db(ADMIN)), { ...nodo, n: "x".repeat(81) }));
    await assertFails(setDoc(ref(db(ADMIN)), { ...nodo, orden: "1" }));
    await assertFails(setDoc(ref(db(ADMIN)), { ...nodo, padre: "" }));
    await assertFails(setDoc(ref(db(ADMIN)), { ...nodo, jefe: "sí" }));
  });
});

describe("confirmación de partido (familias sin login)", () => {
  const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWx"; // 24
  const anon = () => env.unauthenticatedContext().firestore();
  const futuro = new Date(Date.now() + 7 * 24 * 3600 * 1000);
  const pasado = new Date(Date.now() - 3600 * 1000);
  const link = (extra = {}) => ({
    convocatoriaId: "plantel_2026-12-20", divisionId: "plantel", temporada: "2026", division: "Plantel",
    citacion: { fecha: "2026-12-20", hora: "10:30", lugar: null, mapa: "https://maps.app.goo.gl/x" },
    partidos: [{ equipo: "Primera", hora: "11:00", rival: "CASI", rivalId: "casi", condicion: "local" }],
    cierre: futuro, cerrado: false, chicos: { Alias00001: "Jug U." },
    creadoPor: STAFF.uid, creado: serverTimestamp(), ...extra,
  });
  const resp = (extra = {}) => ({ estado: "si", motivo: null, por: "familia", en: serverTimestamp(), ...extra });
  const sembrar = (extra) => env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "confirmaciones", TOKEN), link(extra)));

  test("el staff de la división crea el link; otros no; el token es largo", async () => {
    await assertSucceeds(setDoc(doc(db(STAFF), "confirmaciones", TOKEN), link()));
    await assertFails(setDoc(doc(db(STAFF), "confirmaciones", "corto"), link()));
    await assertFails(setDoc(doc(db(STAFF), "confirmaciones", TOKEN + "x"), link({ divisionId: "m19", convocatoriaId: "m19_2026-12-20" })));
    await assertFails(setDoc(doc(db(STAFF), "confirmaciones", TOKEN + "w"), link({ convocatoriaId: "plantel_2026-12-21" }))); // id ≠ división + fecha
    await assertFails(setDoc(doc(db(JUG), "confirmaciones", TOKEN + "y"), link({ creadoPor: JUG.uid })));
    await assertFails(setDoc(doc(anon(), "confirmaciones", TOKEN + "z"), link({ creadoPor: "x" })));
  });

  test("sin login: lee el link por su token pero no puede listar", async () => {
    await sembrar();
    await assertSucceeds(getDoc(doc(anon(), "confirmaciones", TOKEN)));
    await assertFails(getDocs(collection(anon(), "confirmaciones")));
    await assertFails(getDoc(doc(anon(), "confirmaciones", "corto")));
    await assertSucceeds(getDocs(query(collection(db(STAFF), "confirmaciones"), where("divisionId", "==", "plantel"))));
    await assertFails(getDocs(query(collection(db(JUG), "confirmaciones"), where("divisionId", "==", "plantel"))));
  });

  test("la familia responde por un chico de la lista antes del cierre", async () => {
    await sembrar();
    const r = doc(anon(), "confirmaciones", TOKEN, "respuestas", "Alias00001");
    await assertSucceeds(setDoc(r, resp()));
    await assertSucceeds(setDoc(r, resp({ estado: "no", motivo: "viaje" })));
    await assertSucceeds(getDoc(r));
    await assertFails(getDocs(collection(anon(), "confirmaciones", TOKEN, "respuestas")));
    await assertFails(setDoc(doc(anon(), "confirmaciones", TOKEN, "respuestas", "Alias99999"), resp())); // no está en la lista
    await assertFails(setDoc(r, resp({ estado: "quizas" })));
    await assertFails(setDoc(r, resp({ por: "staff" })));
    await assertFails(setDoc(r, resp({ motivo: "x".repeat(101) })));
    await assertFails(setDoc(r, resp({ extra: 1 })));
    await assertFails(deleteDoc(r));
    await assertFails(updateDoc(doc(anon(), "confirmaciones", TOKEN), { cerrado: true }));
  });

  test("después del cierre o con el link cerrado, solo el staff responde", async () => {
    await sembrar({ cierre: pasado });
    await assertFails(setDoc(doc(anon(), "confirmaciones", TOKEN, "respuestas", "Alias00001"), resp()));
    await assertSucceeds(setDoc(doc(db(STAFF), "confirmaciones", TOKEN, "respuestas", "Alias00001"), resp({ por: "staff" })));
    await assertSucceeds(getDocs(collection(db(STAFF), "confirmaciones", TOKEN, "respuestas")));
    await assertSucceeds(getDocs(collection(db(AT), "confirmaciones", TOKEN, "respuestas")));
    await assertFails(setDoc(doc(db(AT), "confirmaciones", TOKEN, "respuestas", "Alias00001"), resp({ por: "staff" })));
    await sembrar({ cerrado: true });
    await assertFails(setDoc(doc(anon(), "confirmaciones", TOKEN, "respuestas", "Alias00001"), resp()));
  });

  test("mapa alias → documento: solo el staff lo lee y lo escribe", async () => {
    await sembrar();
    const m = (u) => doc(u, "confirmaciones", TOKEN, "privado", "mapa");
    await assertSucceeds(setDoc(m(db(STAFF)), { jugadores: { Alias00001: "11111111" } }));
    await assertSucceeds(getDoc(m(db(STAFF))));
    await assertSucceeds(getDoc(m(db(AT))));
    await assertFails(getDoc(m(anon())));
    await assertFails(setDoc(m(anon()), { jugadores: {} }));
    await assertFails(getDoc(m(db(JUG))));
    await assertFails(setDoc(doc(db(STAFF), "confirmaciones", TOKEN, "privado", "otro"), { jugadores: {} }));
  });

  test("quién vino: solo el staff lo marca y lo lee", async () => {
    await sembrar();
    const a = (u) => doc(u, "confirmaciones", TOKEN, "privado", "asistencia");
    await assertSucceeds(setDoc(a(db(STAFF)), { vinieron: { "11111111": true }, cerrada: false, actualizado: serverTimestamp() }));
    await assertSucceeds(getDoc(a(db(AT))));
    await assertFails(setDoc(a(db(AT)), { vinieron: {}, cerrada: true }));
    await assertFails(getDoc(a(anon())));
    await assertFails(setDoc(a(anon()), { vinieron: {}, cerrada: true }));
    await assertFails(setDoc(a(db(STAFF)), { vinieron: {}, cerrada: "si" }));
  });

  test("KPIs por mes: los escribe el staff de la división; los leen staff, AT y Capitanía", async () => {
    const r = { total: 2, si: 1, no: 1, duda: 0, sinRespuesta: 0, vinieron: 1, bajas: 0, sinConfirmar: 0 };
    const k = { divisionId: "plantel", temporada: "2026", mes: "2026-12", convocatorias: { "plantel_2026-12-20": r }, actualizado: serverTimestamp() };
    await assertSucceeds(setDoc(doc(db(STAFF), "confirmacionesMes", "plantel_2026-12"), k));
    await assertFails(setDoc(doc(db(STAFF), "confirmacionesMes", "m19_2026-12"), { ...k, divisionId: "m19" }));
    await assertFails(setDoc(doc(db(STAFF), "confirmacionesMes", "plantel_2026-11"), k)); // id no coincide
    await assertFails(setDoc(doc(db(AT), "confirmacionesMes", "plantel_2026-12"), k));
    await assertSucceeds(getDocs(query(collection(db(AT), "confirmacionesMes"), where("divisionId", "==", "plantel"), where("temporada", "==", "2026"))));
    await assertSucceeds(getDoc(doc(db(COORD), "confirmacionesMes", "plantel_2026-12")));
    await assertFails(getDoc(doc(db(JUG), "confirmacionesMes", "plantel_2026-12")));
    await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), "confirmacionesMes", "plantel_2026-12")));
  });

  test("el staff actualiza el partido, la lista y el cierre, pero no la división", async () => {
    await sembrar();
    const ref = doc(db(STAFF), "confirmaciones", TOKEN);
    await assertSucceeds(updateDoc(ref, { chicos: { Alias00001: "Jug U.", Alias00002: "Ana B." }, cerrado: true, actualizado: serverTimestamp() }));
    await assertFails(updateDoc(ref, { divisionId: "m19" }));
    await assertSucceeds(updateDoc(ref, { citacion: { fecha: "2026-12-20", hora: "09:00", lugar: "VDM", mapa: null } }));
    await assertFails(updateDoc(ref, { citacion: { fecha: "2026-12-21", hora: "09:00", lugar: "VDM", mapa: null } })); // otro día = otra convocatoria
    await assertFails(updateDoc(doc(db(JUG), "confirmaciones", TOKEN), { cerrado: true }));
  });
});

describe("resultados en vivo (familias sin login)", () => {
  const TOKEN = "ReSuLtAdOsEnViVo12345678"; // 24
  const anon = () => env.unauthenticatedContext().firestore();
  const partido = { equipo: "Primera", hora: "15:30", rival: "CASI", rivalId: "casi", condicion: "local", torneo: null,
    estado: "programado", reloj: null, favor: null, contra: null, anotaciones: [] };
  const link = (extra = {}) => ({
    resultadosId: "plantel_2026-12-20", divisionId: "plantel", temporada: "2026", fecha: "2026-12-20", division: "Plantel",
    partidos: { p1: partido }, creadoPor: STAFF.uid, creado: serverTimestamp(), ...extra,
  });
  const sembrar = () => env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), "resultados", TOKEN), link()));

  test("el staff de la división crea el link; otros no; el token es largo", async () => {
    await assertSucceeds(setDoc(doc(db(STAFF), "resultados", TOKEN), link()));
    await assertFails(setDoc(doc(db(STAFF), "resultados", "corto"), link()));
    await assertFails(setDoc(doc(db(STAFF), "resultados", TOKEN + "x"), link({ divisionId: "m19", resultadosId: "m19_2026-12-20" })));
    await assertFails(setDoc(doc(db(STAFF), "resultados", TOKEN + "w"), link({ resultadosId: "plantel_2026-12-21" })));
    await assertFails(setDoc(doc(db(STAFF), "resultados", TOKEN + "v"), link({ chicos: { a: "Nombre" } }))); // campos de más
    await assertFails(setDoc(doc(db(AT), "resultados", TOKEN + "u"), link({ creadoPor: AT.uid })));
    await assertFails(setDoc(doc(db(JUG), "resultados", TOKEN + "y"), link({ creadoPor: JUG.uid })));
    await assertFails(setDoc(doc(anon(), "resultados", TOKEN + "z"), link({ creadoPor: "x" })));
  });

  test("sin login: lee el link por su token pero no puede listar ni escribir", async () => {
    await sembrar();
    await assertSucceeds(getDoc(doc(anon(), "resultados", TOKEN)));
    await assertFails(getDocs(collection(anon(), "resultados")));
    await assertFails(getDoc(doc(anon(), "resultados", "corto")));
    await assertFails(updateDoc(doc(anon(), "resultados", TOKEN), { "partidos.p1.favor": 50 }));
    await assertFails(deleteDoc(doc(anon(), "resultados", TOKEN)));
    await assertSucceeds(getDocs(query(collection(db(STAFF), "resultados"), where("divisionId", "==", "plantel"))));
    await assertSucceeds(getDocs(query(collection(db(AT), "resultados"), where("divisionId", "==", "plantel"))));
    await assertFails(getDocs(query(collection(db(JUG), "resultados"), where("divisionId", "==", "plantel"))));
  });

  test("el staff publica el marcador de un partido; no cambia la división ni la fecha; lo borra", async () => {
    await sembrar();
    await assertSucceeds(updateDoc(doc(db(STAFF), "resultados", TOKEN), { "partidos.p1": { ...partido, favor: 7, contra: 0 }, actualizado: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(db(COORD), "resultados", TOKEN), { "partidos.p2": partido }));
    await assertFails(updateDoc(doc(db(STAFF), "resultados", TOKEN), { fecha: "2026-12-21", resultadosId: "plantel_2026-12-21" }));
    await assertFails(updateDoc(doc(db(STAFF), "resultados", TOKEN), { divisionId: "m19" }));
    await assertFails(updateDoc(doc(db(AT), "resultados", TOKEN), { "partidos.p1.favor": 5 }));
    await assertFails(deleteDoc(doc(db(AT), "resultados", TOKEN)));
    await assertSucceeds(deleteDoc(doc(db(STAFF), "resultados", TOKEN)));
  });
});

describe("ranking de gimnasio", () => {
  const fila = (extra = {}) => ({
    divisionId: "plantel", temporada: T, nombre: "Jug Uno", puesto: null,
    ejercicios: { sentadilla: { rm: 116.5, kg: 100, reps: 5, fecha: "2026-12-10" } },
    actualizado: serverTimestamp(), ...extra,
  });

  test("el jugador escribe la suya con su nombre y puesto; la ven su división y el staff", async () => {
    const j = db(JUG);
    await assertSucceeds(setDoc(doc(j, "gimnasioRanking", "11111111"), fila()));
    await assertFails(setDoc(doc(j, "gimnasioRanking", "11111111"), fila({ nombre: "Otro Nombre" })));
    await assertFails(setDoc(doc(j, "gimnasioRanking", "11111111"), fila({ puesto: 9 })));
    await assertFails(setDoc(doc(j, "gimnasioRanking", "11111111"), fila({ dni: "1" }))); // nada más de la ficha
    await assertFails(setDoc(doc(j, "gimnasioRanking", "22222222"), fila({ divisionId: "m19", nombre: "Otro Dos" })));
    await assertSucceeds(getDocs(query(collection(j, "gimnasioRanking"), where("divisionId", "==", "plantel"))));
    await assertFails(getDocs(query(collection(j, "gimnasioRanking"), where("divisionId", "==", "m19"))));
    await assertSucceeds(getDocs(query(collection(db(STAFF), "gimnasioRanking"), where("divisionId", "==", "plantel"))));
    await assertFails(deleteDoc(doc(j, "gimnasioRanking", "11111111")));
  });

  test("el PF escribe y borra la de cualquiera; el staff no escribe", async () => {
    await assertSucceeds(setDoc(doc(db(PF), "gimnasioRanking", "22222222"), fila({ divisionId: "m19", nombre: "Otro Dos" })));
    await assertFails(setDoc(doc(db(STAFF), "gimnasioRanking", "11111111"), fila()));
    await assertSucceeds(deleteDoc(doc(db(PF), "gimnasioRanking", "22222222")));
  });
});

describe("registro de ingresos", () => {
  const t = new Date(Date.now() - 3 * 3600 * 1000);
  const MES = `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}`;
  const nuevo = (u, extra = {}) => ({
    email: u.email, nombre: "Staff", total: 1, porMes: { [MES]: 1 },
    primero: serverTimestamp(), ultimo: serverTimestamp(), ...extra,
  });
  const sumar = (n = 1) => ({ nombre: "Staff", total: increment(n), [`porMes.${MES}`]: increment(n), ultimo: serverTimestamp() });

  test("cada uno crea el suyo con total 1; no el de otro ni con datos falsos", async () => {
    const s = db(STAFF);
    await assertFails(setDoc(doc(s, "ingresos", STAFF.uid), nuevo(STAFF, { total: 5 })));
    await assertFails(setDoc(doc(s, "ingresos", STAFF.uid), nuevo(STAFF, { email: "otro@ejemplo.com" })));
    await assertFails(setDoc(doc(s, "ingresos", STAFF.uid), nuevo(STAFF, { porMes: { "2020-01": 1 } })));
    await assertFails(setDoc(doc(s, "ingresos", JUG.uid), nuevo(STAFF)));
    await assertSucceeds(setDoc(doc(s, "ingresos", STAFF.uid), nuevo(STAFF)));
  });

  test("solo suma de a 1 y no cambia el email", async () => {
    const s = db(STAFF);
    await assertSucceeds(setDoc(doc(s, "ingresos", STAFF.uid), nuevo(STAFF)));
    await assertSucceeds(updateDoc(doc(s, "ingresos", STAFF.uid), sumar()));
    await assertFails(updateDoc(doc(s, "ingresos", STAFF.uid), sumar(2)));
    await assertFails(updateDoc(doc(s, "ingresos", STAFF.uid), { ...sumar(), email: "otro@ejemplo.com" }));
    await assertFails(updateDoc(doc(db(JUG), "ingresos", STAFF.uid), sumar()));
    const d = await getDoc(doc(s, "ingresos", STAFF.uid));
    if (d.data().total !== 2 || d.data().porMes[MES] !== 2) throw new Error("contador incorrecto");
  });

  test("el admin ve la lista y borra; el resto solo el suyo", async () => {
    await assertSucceeds(setDoc(doc(db(JUG), "ingresos", JUG.uid), nuevo(JUG, { nombre: "Jug" })));
    await assertSucceeds(getDocs(collection(db(ADMIN), "ingresos")));
    await assertFails(getDocs(collection(db(STAFF), "ingresos")));
    await assertFails(getDocs(collection(db(COORD), "ingresos")));
    await assertSucceeds(getDoc(doc(db(JUG), "ingresos", JUG.uid)));
    await assertFails(getDoc(doc(db(STAFF), "ingresos", JUG.uid)));
    await assertFails(deleteDoc(doc(db(JUG), "ingresos", JUG.uid)));
    await assertSucceeds(deleteDoc(doc(db(ADMIN), "ingresos", JUG.uid)));
  });
});

describe("ranking de tests", () => {
  const fila = (extra = {}) => ({
    divisionId: "plantel", temporada: T, nombre: "Jug Uno", puesto: null,
    tests: { bronco: { valor: 295, fecha: "2026-11-10" } },
    actualizado: serverTimestamp(), ...extra,
  });

  test("el PF la escribe con el nombre y puesto de la ficha; el jugador y el staff no escriben", async () => {
    await assertSucceeds(setDoc(doc(db(PF), "testsRanking", "11111111"), fila()));
    await assertSucceeds(setDoc(doc(db(PF), "testsRanking", "11111111"), fila({ tests: {} }))); // sin resultados
    await assertFails(setDoc(doc(db(PF), "testsRanking", "11111111"), fila({ nombre: "Otro Nombre" })));
    await assertFails(setDoc(doc(db(PF), "testsRanking", "11111111"), fila({ puesto: 9 })));
    await assertFails(setDoc(doc(db(PF), "testsRanking", "11111111"), fila({ dni: "1" })));
    await assertFails(setDoc(doc(db(JUG), "testsRanking", "11111111"), fila()));
    await assertFails(setDoc(doc(db(STAFF), "testsRanking", "11111111"), fila()));
  });

  test("la leen los jugadores de la división y el staff; el PF borra", async () => {
    await assertSucceeds(setDoc(doc(db(PF), "testsRanking", "11111111"), fila()));
    await assertSucceeds(getDocs(query(collection(db(JUG), "testsRanking"), where("divisionId", "==", "plantel"))));
    await assertFails(getDocs(query(collection(db(JUG), "testsRanking"), where("divisionId", "==", "m19"))));
    await assertSucceeds(getDocs(query(collection(db(STAFF), "testsRanking"), where("divisionId", "==", "plantel"))));
    await assertFails(deleteDoc(doc(db(JUG), "testsRanking", "11111111")));
    await assertSucceeds(deleteDoc(doc(db(PF), "testsRanking", "11111111")));
  });
});
