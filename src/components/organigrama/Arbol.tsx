"use client";

import { createContext, useContext, useRef, useState } from "react";

import { borrarNodos, guardarNodo, nuevoIdNodo } from "@/components/organigrama/datos";
import { campoNombre, campoRol, campoTitulo, FormNodo, type Valores } from "@/components/organigrama/FormNodo";
import {
  descendientes,
  hijos,
  lugares,
  ordenAntesDe,
  padreDe,
  puedeMover,
  porNombre,
  RAIZ,
  ultimoOrden,
  type NodoOrganigrama,
  type Nodos,
} from "@/lib/organigrama";

// Árbol del organigrama: raíz arriba, áreas o ramas en tarjetas y divisiones como tarjetas desplegables
// (con la tarjeta cerrada se ven las personas marcadas "Mostrar siempre", por ejemplo HC y Manager).
// Los dependientes de un responsable van corridos a la derecha con una línea guía azul.

type Form = { tipo: "editar" | "borrar"; id: string } | { tipo: "nuevo"; padre: string; que: NodoOrganigrama["tipo"] };

interface Ctx {
  nodos: Nodos;
  editando: boolean;
  abiertas: Set<string>;
  alternar: (id: string) => void;
  form: Form | null;
  setForm: (f: Form | null) => void;
  onError: (m: string) => void;
}

const C = createContext<Ctx | null>(null);
const useCtx = () => useContext(C)!;

// Línea guía de los dependientes (en listas de tarjetas y en las filas de las divisiones)
const SANGRIA = "relative ml-[18px] before:pointer-events-none before:absolute before:-left-[11px] before:border-l-2 before:border-acento/45";
const SOBRE = "data-[sobre=antes]:shadow-[0_-3px_0_var(--color-acento)] data-[sobre=dentro]:outline-2 data-[sobre=dentro]:outline-dashed data-[sobre=dentro]:outline-acento";

export function Arbol({ nodos, editando, onError }: { nodos: Nodos; editando: boolean; onError: (m: string) => void }) {
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());
  const [form, setForm] = useState<Form | null>(null);
  const arrastre = useRef<string | null>(null);
  const marcado = useRef<HTMLElement | null>(null);

  const alternar = (id: string) =>
    setAbiertas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  // ---- Arrastrar (computadora, en modo edición) ----
  const marcar = (el: HTMLElement | null, v?: string) => {
    if (marcado.current && marcado.current !== el) delete marcado.current.dataset.sobre;
    marcado.current = el;
    if (el && v) el.dataset.sobre = v;
  };
  const destino = (e: React.DragEvent): { el: HTMLElement; padre: string; antes?: string } | null => {
    const id = arrastre.current;
    if (!id) return null;
    const t = e.target as HTMLElement;
    const p = t.closest<HTMLElement>("[data-persona]");
    if (p && p.dataset.persona !== id && nodos[id]?.tipo === "persona") {
      return { el: p, padre: padreDe(nodos, p.dataset.persona!), antes: p.dataset.persona };
    }
    // Un grupo soltado sobre el título de otro grupo queda justo antes (mismo nivel que ese grupo)
    const cab = t.closest<HTMLElement>("[data-cab]");
    if (cab && nodos[id]?.tipo === "grupo") {
      const otro = cab.dataset.cab!;
      const padre = padreDe(nodos, otro);
      if (otro === id || !puedeMover(nodos, id, padre)) return null;
      return { el: cab, padre, antes: otro };
    }
    const g = t.closest<HTMLElement>("[data-gid]");
    if (!g || !puedeMover(nodos, id, g.dataset.gid!)) return null;
    return { el: g, padre: g.dataset.gid! };
  };
  const arrastrable = (id: string) =>
    editando && !form
      ? {
          draggable: true,
          onDragStart: (e: React.DragEvent) => {
            e.stopPropagation();
            arrastre.current = id;
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", id);
          },
          onDragEnd: () => {
            arrastre.current = null;
            marcar(null);
          },
        }
      : {};
  const zona = {
    onDragOver: (e: React.DragEvent) => {
      const d = destino(e);
      if (!d) return marcar(null);
      e.preventDefault();
      marcar(d.el, d.antes ? "antes" : "dentro");
    },
    onDrop: async (e: React.DragEvent) => {
      const d = destino(e);
      const id = arrastre.current;
      arrastre.current = null;
      marcar(null);
      if (!d || !id) return;
      e.preventDefault();
      if (!d.antes && padreDe(nodos, id) === d.padre) return;
      const orden = d.antes ? ordenAntesDe(nodos, id, d.antes) : ultimoOrden(nodos, d.padre);
      try {
        await guardarNodo(id, { ...nodos[id], padre: d.padre, orden });
      } catch {
        onError("No se pudo mover. Puede que no tengas permiso de edición.");
      }
    },
  };

  const ks = hijos(nodos, RAIZ);
  const ps = ks.filter((k) => nodos[k].tipo === "persona");
  // Las áreas o ramas que cuelgan de la raíz van siempre en orden alfabético
  const gs = porNombre(nodos, ks.filter((k) => nodos[k].tipo === "grupo"));
  const ctx: Ctx = { nodos, editando, abiertas, alternar, form, setForm, onError };

  return (
    <C.Provider value={ctx}>
      <ArrastreCtx.Provider value={arrastrable}>
        <div {...(editando ? zona : {})}>
          {!ks.length && <p className="py-8 text-center text-tenue">Todavía no hay nada cargado.</p>}
          <div data-gid={RAIZ} className={`flex flex-wrap justify-center gap-3 ${SOBRE}`}>
            {ps.map((id) => (
              <Persona key={id} id={id} estilo="raiz" />
            ))}
          </div>
          {ks.length > 0 && <div className="mx-auto h-7 w-0.5 bg-borde" />}
          <div className="grid grid-cols-1 items-start gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {gs.map((id) => (
              <Grupo key={id} id={id} nivel={1} />
            ))}
            {editando && (
              <div className="sm:col-span-2 lg:col-span-4">
                <Agregar padre={RAIZ} botones={[["grupo", "＋ Área o rama"], ...(ks.length ? [] : ([["persona", "＋ Persona"]] as const))]} grande />
              </div>
            )}
          </div>
        </div>
      </ArrastreCtx.Provider>
    </C.Provider>
  );
}

type Arrastrable = (id: string) => Partial<React.HTMLAttributes<HTMLElement>>;
const ArrastreCtx = createContext<Arrastrable>(() => ({}));

// ---- Acciones ✎ 🗑 ----
// tono: "claro" sobre fondo azul (raíz, áreas con acento); "oscuro" sobre los encabezados blancos
type Tono = "claro" | "oscuro";

function Acciones({ id, tono }: { id: string; tono?: Tono }) {
  const { editando, setForm } = useCtx();
  if (!editando) return null;
  const color =
    tono === "claro" ? "text-texto/85 hover:bg-superficie-alta" : tono === "oscuro" ? "text-fondo/75 hover:bg-fondo/10" : "text-tenue hover:bg-superficie-alta hover:text-acento";
  const b = `rounded-lg p-1.5 text-xs leading-none ${color}`;
  return (
    <span className="absolute right-1 top-1 flex gap-0.5 not-italic">
      <button type="button" aria-label="Editar" onClick={() => setForm({ tipo: "editar", id })} className={b}>
        ✎
      </button>
      <button type="button" aria-label="Borrar" onClick={() => setForm({ tipo: "borrar", id })} className={b}>
        🗑
      </button>
    </span>
  );
}

// Formulario de editar / borrar para un nodo existente
function FormDe({ id }: { id: string }) {
  const { nodos, form, setForm } = useCtx();
  if (!form || form.tipo === "nuevo" || form.id !== id) return null;
  const d = nodos[id];
  if (!d) return null;
  const cerrar = () => setForm(null);
  const esG = d.tipo === "grupo";

  if (form.tipo === "borrar") {
    const ids = descendientes(nodos, id);
    const nombre = esG ? d.t || "Sin nombre" : d.n || d.r || "esta persona";
    return (
      <FormNodo
        mensaje={`¿Borrar ${nombre}?${ids.length > 1 ? " También se borra todo lo que tiene adentro." : ""}`}
        boton="Borrar"
        peligro
        onCancelar={cerrar}
        onGuardar={async () => {
          await borrarNodos(ids.reverse());
          cerrar();
        }}
      />
    );
  }

  const padre = padreDe(nodos, id);
  const enDivision = nodos[padre]?.division === true;
  const mover = { k: "p", tipo: "select" as const, etiqueta: "Mover a…", opciones: lugares(nodos, esG ? descendientes(nodos, id) : []), valor: padre };
  const campos = esG
    ? [campoTitulo("Nombre", d.t), { k: "dv", tipo: "check" as const, etiqueta: "Tarjeta desplegable (división)", valor: d.division === true }, mover]
    : [
        campoNombre(d.n),
        campoRol(d.r),
        { k: "j", tipo: "check" as const, etiqueta: "Responsable (en azul)", valor: d.jefe === true },
        ...(enDivision ? [{ k: "pr", tipo: "check" as const, etiqueta: "Mostrar siempre (con la tarjeta cerrada)", valor: d.principal === true }] : []),
        mover,
      ];
  return (
    <FormNodo
      campos={campos}
      onCancelar={cerrar}
      onGuardar={async (v: Valores) => {
        const x: NodoOrganigrama = { ...d };
        if (esG) {
          x.t = String(v.t);
          x.division = v.dv === true;
        } else {
          x.n = String(v.n);
          x.r = String(v.r);
          x.jefe = v.j === true;
          if (enDivision) x.principal = v.pr === true;
        }
        if (v.p !== padre) {
          x.padre = String(v.p);
          x.orden = ultimoOrden(nodos, x.padre);
        }
        await guardarNodo(id, x);
        cerrar();
      }}
    />
  );
}

// ---- Botones ＋ y su formulario ----
function Agregar({ padre, botones, grande }: { padre: string; botones: readonly (readonly [NodoOrganigrama["tipo"], string])[]; grande?: boolean }) {
  const { nodos, editando, form, setForm } = useCtx();
  if (!editando) return null;
  if (form?.tipo === "nuevo" && form.padre === padre) {
    const que = form.que;
    return (
      <FormNodo
        campos={que === "persona" ? [campoNombre(), campoRol()] : [campoTitulo(padre === RAIZ ? "Nombre del área o rama" : "Nombre de la sub-área")]}
        onCancelar={() => setForm(null)}
        onGuardar={async (v) => {
          const x: NodoOrganigrama = { tipo: que, padre, orden: ultimoOrden(nodos, padre) };
          if (que === "persona") {
            x.n = String(v.n);
            x.r = String(v.r);
            // La primera persona de una tarjeta de división queda visible con la tarjeta cerrada
            if (nodos[padre]?.division === true && !hijos(nodos, padre).some((k) => nodos[k].principal === true)) x.principal = true;
          } else {
            x.t = String(v.t);
            if (padre !== RAIZ) x.division = true;
          }
          await guardarNodo(nuevoIdNodo(que), x);
          setForm(null);
        }}
      />
    );
  }
  return (
    <div className="flex gap-1.5">
      {botones.map(([que, texto]) => (
        <button
          key={que}
          type="button"
          onClick={() => setForm({ tipo: "nuevo", padre, que })}
          className={`flex-1 whitespace-nowrap rounded-xl border border-dashed border-borde font-semibold text-acento hover:border-acento ${grande ? "p-3.5 text-base" : "px-1 py-1.5 text-xs"}`}
        >
          {texto}
        </button>
      ))}
    </div>
  );
}

// ---- Persona ----
function Persona({ id, estilo, sangria }: { id: string; estilo: "raiz" | "tarjeta" | "fila"; sangria?: boolean }) {
  const { nodos, editando, form } = useCtx();
  const arrastrable = useContext(ArrastreCtx);
  const d = nodos[id];
  const nombre = (d.n ?? "").trim();
  const jefe = d.jefe === true && estilo !== "raiz";
  const editandoEste = form && form.tipo !== "nuevo" && form.id === id;
  const base =
    estilo === "raiz"
      ? "min-w-0 w-full rounded-2xl bg-acento px-6 py-4 text-center text-texto sm:w-auto sm:min-w-[260px]"
      : estilo === "tarjeta"
        ? `rounded-xl border bg-fondo px-2.5 py-2 ${jefe ? "border-2 border-acento" : "border-borde"} ${sangria ? `${SANGRIA} before:-top-[9px] before:-bottom-px` : ""}`
        : `px-2.5 py-1 [&+&]:border-t [&+&]:border-borde ${jefe ? "bg-acento/15 shadow-[inset_4px_0_0_var(--color-acento)]" : ""} ${sangria ? `${SANGRIA} before:inset-y-0` : ""}`;
  return (
    <div data-persona={id} {...arrastrable(id)} className={`relative ${base} ${SOBRE} ${editando ? "cursor-grab" : ""}`}>
      {editandoEste ? (
        <FormDe id={id} />
      ) : (
        <>
          <b className={`block font-semibold ${estilo === "raiz" ? "text-xl" : estilo === "fila" ? "text-sm" : "text-[15px]"} ${nombre ? "" : "italic opacity-70"} ${jefe && estilo === "fila" ? "text-acento" : ""} ${editando ? "pr-14" : ""}`}>
            {nombre || "A definir"}
          </b>
          <span className={`block ${estilo === "raiz" ? "text-sm text-texto/85" : estilo === "fila" ? "text-xs text-tenue" : "text-[13px] text-tenue"} ${editando ? "pr-14" : ""}`}>{d.r}</span>
          <Acciones id={id} tono={estilo === "raiz" ? "claro" : undefined} />
        </>
      )}
    </div>
  );
}

// Lista de personas de un área: si hay responsables y dependientes, va en una columna con sangría
function ListaPersonas({ ids }: { ids: string[] }) {
  const { nodos } = useCtx();
  if (!ids.length) return null;
  const hayJefe = ids.some((k) => nodos[k].jefe === true);
  const sangria = hayJefe && ids.some((k) => nodos[k].jefe !== true);
  return (
    <div className={`grid gap-2 ${sangria ? "grid-cols-1" : "[grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]"}`}>
      {ids.map((k) => (
        <Persona key={k} id={k} estilo="tarjeta" sangria={sangria && nodos[k].jefe !== true} />
      ))}
    </div>
  );
}

// Encabezado de un grupo (título + acciones); al editarlo, se reemplaza por el formulario
function Cabecera({ id, className, tono }: { id: string; className: string; tono?: Tono }) {
  const { nodos, editando, form } = useCtx();
  const arrastrable = useContext(ArrastreCtx);
  if (form && form.tipo !== "nuevo" && form.id === id) return <div className="p-2"><FormDe id={id} /></div>;
  return (
    <div data-cab={id} {...arrastrable(id)} className={`relative ${className} ${SOBRE} ${editando ? "cursor-grab px-14" : ""}`}>
      <span>{nodos[id].t || "Sin nombre"}</span>
      <Acciones id={id} tono={tono} />
    </div>
  );
}

// ---- Grupos ----
// Cada nodo tiene un solo padre y se recorre desde la raíz: no hay ciclos posibles. El límite de niveles es por las dudas.
function Grupo({ id, nivel }: { id: string; nivel: number }) {
  const { nodos } = useCtx();
  if (nivel > 8) return null;
  const d = nodos[id];
  if (d.division === true && nivel > 1) return <Division id={id} nivel={nivel} />;

  const ks = hijos(nodos, id);
  const ps = ks.filter((k) => nodos[k].tipo === "persona");
  const gs = ks.filter((k) => nodos[k].tipo === "grupo");
  const nGrupos = descendientes(nodos, id).filter((k) => k !== id && nodos[k].tipo === "grupo").length;
  const conDivisiones = gs.some((g) => nodos[g].division === true);

  let ancho = "";
  if (nivel === 1) {
    const span = nGrupos >= 6 ? 4 : Math.max(1, Math.min(3, gs.length));
    ancho = span === 4 ? "sm:col-span-2 lg:col-span-4" : span === 3 ? "sm:col-span-2 lg:col-span-3" : span === 2 ? "sm:col-span-2" : "";
  } else if (conDivisiones && gs.length > 2) ancho = "col-span-full";

  const cuerpo = (
    <div className="grid content-start gap-2 p-2">
      <ListaPersonas ids={ps} />
      {gs.length > 0 && (
        <div className="grid items-start gap-2 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
          {gs.map((g) => (
            <Grupo key={g} id={g} nivel={nivel + 1} />
          ))}
        </div>
      )}
      <Agregar padre={id} botones={[["persona", "＋ Persona"], ["grupo", "＋ Sub-área"]]} />
    </div>
  );

  if (nivel === 1) {
    return (
      <section data-gid={id} className={`flex flex-col rounded-2xl border border-borde bg-superficie ${ancho} ${SOBRE}`}>
        <Cabecera
          id={id}
          tono={d.acento === true ? "claro" : "oscuro"}
          className={`titulo rounded-t-2xl px-3 py-2.5 text-center text-xl ${d.acento === true ? "bg-acento text-fondo" : "bg-texto text-fondo"}`}
        />
        {cuerpo}
      </section>
    );
  }
  return (
    <div data-gid={id} className={`rounded-xl border border-dashed border-borde ${ancho} ${SOBRE}`}>
      <Cabecera id={id} className={`etiqueta px-2 pt-2 text-center ${nivel > 2 ? "text-tenue" : "text-acento"}`} />
      {cuerpo}
    </div>
  );
}

// Tarjeta desplegable de división: con la tarjeta cerrada se ven las personas "Mostrar siempre"
function Division({ id, nivel }: { id: string; nivel: number }) {
  const { nodos, editando, abiertas, alternar } = useCtx();
  const ks = hijos(nodos, id);
  const fijos = ks.filter((k) => nodos[k].tipo === "persona" && nodos[k].principal === true);
  const resto = ks.filter((k) => !fijos.includes(k));
  const abierta = abiertas.has(id);
  const hayJefe = ks.some((k) => nodos[k].tipo === "persona" && nodos[k].jefe === true);
  const fila = (k: string) => <Persona key={k} id={k} estilo="fila" sangria={hayJefe && nodos[k].jefe !== true} />;
  return (
    <div data-gid={id} className={`rounded-xl border border-borde bg-fondo ${SOBRE}`}>
      <Cabecera id={id} className="px-2.5 pt-2 text-sm font-bold uppercase tracking-wide text-acento" />
      <div className="pb-1">
        {fijos.map(fila)}
        {(resto.length > 0 || editando) && (
          <button
            type="button"
            aria-expanded={abierta}
            onClick={() => alternar(id)}
            className="block w-full border-t border-borde px-2.5 py-1.5 text-left text-xs font-semibold text-acento hover:bg-superficie"
          >
            {abierta ? "▾ Ocultar" : resto.length ? `▸ ${resto.length} más` : "▸ Agregar"}
          </button>
        )}
        {abierta && (
          <div className="grid gap-1.5 pb-2">
            {resto.map((k) =>
              nodos[k].tipo === "persona" ? (
                <div key={k} className="border-t border-borde">
                  {fila(k)}
                </div>
              ) : (
                <div key={k} className="mx-2">
                  <Grupo id={k} nivel={nivel + 1} />
                </div>
              ),
            )}
            <div className="px-2">
              <Agregar padre={id} botones={[["persona", "＋ Persona"]]} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
