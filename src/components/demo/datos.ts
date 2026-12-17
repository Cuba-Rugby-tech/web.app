"use client";

// Carga y borra los datos demo usando las mismas funciones de cada módulo (así los KPIs precalculados quedan bien).
// ⚠️ Regla de oro: los jugadores demo no tienen email ni celular y no se crean invitaciones. No se envía nada.

import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
  writeBatch,
} from "firebase/firestore";

import { guardarApto } from "@/components/disponibilidad/datos";
import { borrarIndividual, guardarDuracion, guardarIndividual, guardarRegistro, leerIndividuales, recalcularSemana } from "@/components/gimnasio/datos";
import { borrarLesion, registrarLesion } from "@/components/lesiones/datos";
import { borrarControl, guardarControl } from "@/components/nutricion/datos";
import { borrarPartido, guardarPartido, leerPartidos } from "@/components/partidos/datos";
import { abrirSesion, guardarCambios, type Sesion } from "@/components/presentismo/datos";
import { borrarJornada, guardarJornada, leerTestsJugador, type Jornada } from "@/components/tests/datos";
import type { DiasLibres } from "@/lib/calendario";
import {
  DIVISION_DEMO,
  esDemo,
  fechasTestsDemo,
  IDS_DEMO,
  INDIVIDUALES_DEMO,
  JUGADORES_DEMO,
  lesionesDemo,
  MARCA_DEMO,
  marcaDemo,
  partidosDemo,
  RIVAL_DEMO,
  sesionesDemo,
  sesionesGimnasioDemo,
  sumarDias,
  sumarMeses,
  TESTS_DEMO,
} from "@/lib/demo";
import { TEMPORADA_ACTUAL } from "@/lib/estructura";
import { getDb } from "@/lib/firebase/client";
import type { Horario } from "@/lib/horarios";
import { fechaLocal, idSesion, type MarcaAsistencia } from "@/lib/presentismo";
import { idJornada, type TestId } from "@/lib/tests";

type Progreso = (texto: string) => void;
const temporada = String(TEMPORADA_ACTUAL);
const div = DIVISION_DEMO;

export async function demoCargada(): Promise<boolean> {
  const s = await getDoc(doc(getDb(), "jugadores", IDS_DEMO[0]));
  return s.exists();
}

// Jugadores reales de la división (para los totales de cada sesión de presentismo)
async function idsDivision(): Promise<string[]> {
  const s = await getDocs(query(collection(getDb(), "jugadores"), where("divisionActual", "==", div)));
  return s.docs.filter((d) => d.data().activo !== false).map((d) => d.id);
}

export async function cargarDemo(uid: string, progreso: Progreso) {
  const db = getDb();
  const hoy = fechaLocal();
  if (await demoCargada()) throw new Error("La demo ya está cargada. Borrala antes de volver a cargarla.");

  // 1. Jugadores (sin email ni celular)
  progreso("Jugadores");
  const lote = writeBatch(db);
  for (const j of JUGADORES_DEMO) {
    const { id, nombre, apellido, fechaNac, puestoNumero, puestoNombre } = j;
    lote.set(doc(db, "jugadores", id), {
      nombre, apellido, fechaNac, puestoNumero, puestoNombre, tipoDocumento: "PAS", divisionActual: div, categoriaUAR: "Mayores", esReferee: false, activo: true, equipoActual: null,
    });
    lote.set(doc(db, "jugadores", id, "privado", "datos"), { email: "", celular: "", obraSocial: "OSDE (demo)", union: "URBA", club: "CUBA", ultimoFichajeUAR: "" });
    lote.set(doc(db, "jugadores", id, "temporadas", temporada), { divisionId: div });
  }
  await lote.commit();

  // 2. Apto médico: Sebastián vigente, Diego vence en 10 días
  progreso("Apto médico");
  await guardarApto("DEMO0001", sumarDias(hoy, 240), uid);
  await guardarApto("DEMO0002", sumarDias(hoy, 10), uid);

  // 3. Peso y altura: un control de Nutrición por mes, los últimos 4 meses
  progreso("Peso y altura");
  const mes = hoy.slice(0, 7);
  for (const j of JUGADORES_DEMO)
    for (let i = 0; i < 4; i++)
      await guardarControl({
        jugadorId: j.id,
        fecha: `${sumarMeses(mes, i - 3)}-01`,
        origen: "consultorio",
        pesoKg: j.pesoKg[i],
        adiposaG: null,
        muscularG: null,
        estaturaM: j.estaturaM,
        divisionId: div,
        uid,
      });

  // 4. Lesiones (con notas médicas)
  progreso("Lesiones");
  for (const l of lesionesDemo(hoy)) await registrarLesion({ jugadorId: l.jugadorId, divisionId: div, uid, datos: l.datos, notas: l.notas });

  // 5. Tests físicos: se suman a la jornada si ya existe
  progreso("Tests físicos");
  for (const [k, fecha] of fechasTestsDemo(hoy).entries()) {
    for (const testId of ["yoyo", "sprint10", "cmj", "sentadilla", "banca"] as TestId[]) {
      const id = idJornada(div, fecha, testId);
      const s = await getDoc(doc(db, "testsFisicos", id));
      const existente = s.exists() ? ({ id, ...(s.data() as Omit<Jornada, "id">) }) : null;
      const resultados = { ...(existente?.resultados ?? {}) };
      for (const jid of IDS_DEMO) resultados[jid] = TESTS_DEMO[jid][testId]![k];
      await guardarJornada({ divisionId: div, fecha, testId, uid, resultados, existente });
    }
  }

  // 6. Gimnasio: rutina individual de cada uno y sus sesiones registradas
  progreso("Gimnasio");
  for (const j of JUGADORES_DEMO) {
    const r = INDIVIDUALES_DEMO[j.id];
    await guardarIndividual(null, { id: j.id, divisionActual: div }, { ...r, grupo: "todos" }, sumarDias(hoy, 30), uid);
    const [ind] = await leerIndividuales(j.id);
    for (const s of sesionesGimnasioDemo(hoy)) {
      const p = { divisionId: div, fecha: s.fecha, rutinaId: ind.id, rutinaNombre: r.nombre, uid };
      await guardarRegistro(p, j.id, { rpe: s.rpe, ejercicios: r.ejercicios.map((l) => ({ ejercicioId: l.ejercicioId, series: l.series, reps: l.reps, kg: l.kg ?? null })) });
      await guardarDuracion(p, s.duracion);
    }
  }

  // 7. Partidos (rival "DEMO · …")
  progreso("Partidos");
  for (const p of partidosDemo(hoy))
    await guardarPartido({
      id: null, divisionId: div, equipoId: null, uid, planilla: p.planilla,
      datos: { fecha: p.fecha, hora: p.hora, rival: p.rival, condicion: p.condicion, torneo: "Demo", estado: "jugado", puntosFavor: p.puntosFavor, puntosContra: p.puntosContra },
    });

  // 8. Presentismo: últimas 8 semanas de entrenamientos de la división
  progreso("Presentismo");
  const dv = (await getDoc(doc(db, "divisiones", div))).data() as { horarios?: Horario[]; diasLibres?: DiasLibres } | undefined;
  const reales = await idsDivision();
  for (const [i, s] of sesionesDemo(dv?.horarios, dv?.diasLibres, hoy).entries()) {
    const id = idSesion(div, s.fecha, s.hora);
    const existia = (await getDoc(doc(db, "sesiones", id))).exists();
    if (!existia) await abrirSesion({ divisionId: div, fecha: s.fecha, hora: s.hora, lugar: `${s.lugar} ${MARCA_DEMO}`, uid });
    const cambios = new Map<string, MarcaAsistencia | null>(IDS_DEMO.map((jid) => [jid, marcaDemo(jid, i, s.fecha, hoy)]));
    await guardarCambios({ id, divisionId: div, fecha: s.fecha }, cambios, reales);
  }
  progreso("Listo");
}

export async function borrarDemo(uid: string, progreso: Progreso) {
  const db = getDb();

  progreso("Presentismo");
  const reales = await idsDivision();
  const ses = await getDocs(query(collection(db, "sesiones"), where("divisionId", "==", div)));
  for (const d of ses.docs) {
    const s = { id: d.id, ...(d.data() as Omit<Sesion, "id">) };
    const demo = IDS_DEMO.filter((jid) => s.asistencia?.[jid]);
    if (!demo.length) continue;
    const queda = await guardarCambios(s, new Map(demo.map((jid) => [jid, null])), reales);
    if (s.lugar?.endsWith(MARCA_DEMO) && !Object.keys(queda).length) await deleteDoc(d.ref);
  }
  await setDoc(doc(db, "presentismoTotales", `${temporada}_${div}`), { jugadores: Object.fromEntries(IDS_DEMO.map((j) => [j, deleteField()])) }, { merge: true }).catch(() => undefined);
  for (const jid of IDS_DEMO) await deleteDoc(doc(db, "presentismoJugador", `${temporada}_${jid}`));

  progreso("Partidos");
  for (const p of await leerPartidos([div]))
    if (p.rival.startsWith(RIVAL_DEMO) && Object.keys(p.planilla ?? {}).some(esDemo)) await borrarPartido(p.id);

  progreso("Gimnasio");
  for (const jid of IDS_DEMO)
    for (const r of await leerIndividuales(jid)) {
      const s = await getDocs(query(collection(db, "gimnasioSesiones"), where("rutinaId", "==", r.id)));
      for (const d of s.docs) await deleteDoc(d.ref);
      for (const f of new Set(s.docs.map((d) => String(d.data().fecha)))) await recalcularSemana(div, f);
      await borrarIndividual(r.id);
    }

  progreso("Tests físicos");
  for (const jid of IDS_DEMO) {
    const res = await leerTestsJugador(jid);
    for (const [testId, porFecha] of Object.entries(res) as [TestId, Record<string, number>][])
      for (const fecha of Object.keys(porFecha ?? {})) {
        const id = idJornada(div, fecha, testId);
        const s = await getDoc(doc(db, "testsFisicos", id));
        if (!s.exists()) continue;
        const j = { id, ...(s.data() as Omit<Jornada, "id">) };
        const resto = Object.fromEntries(Object.entries(j.resultados).filter(([k]) => !esDemo(k)));
        if (Object.keys(resto).length) await guardarJornada({ divisionId: div, fecha, testId, uid, resultados: resto, existente: j });
        else await borrarJornada(j, uid);
      }
    await deleteDoc(doc(db, "testsJugador", jid));
  }

  progreso("Lesiones");
  for (const jid of IDS_DEMO) {
    const s = await getDocs(query(collection(db, "lesiones"), where("jugadorId", "==", jid)));
    for (const d of s.docs) await borrarLesion({ id: d.id, jugadorId: jid, divisionId: String(d.data().divisionId) });
  }

  progreso("Peso y altura");
  for (const jid of IDS_DEMO) {
    const cs = await getDocs(collection(db, "jugadores", jid, "antropometria"));
    for (const d of cs.docs) await borrarControl(jid, d.id);
    const s = await getDocs(collection(db, "jugadores", jid, "mediciones"));
    for (const d of s.docs) await deleteDoc(d.ref);
  }

  progreso("Jugadores");
  for (const jid of IDS_DEMO) {
    await deleteDoc(doc(db, "jugadores", jid, "privado", "datos"));
    await deleteDoc(doc(db, "jugadores", jid, "temporadas", temporada));
    await deleteDoc(doc(db, "jugadores", jid));
  }
  progreso("Listo");
}
