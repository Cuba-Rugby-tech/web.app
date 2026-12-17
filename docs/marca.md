# Marca — Club Universitario de Buenos Aires (CUBA)

Contexto de marca para el diseño de la app. Fuente: [Wikipedia](https://es.wikipedia.org/wiki/Club_Universitario_de_Buenos_Aires) y el escudo provisto por el club. Web oficial: https://www.cuba.org.ar/

## Identidad

- **Nombre:** Club Universitario de Buenos Aires
- **Sigla:** CUBA
- **Fundación:** 11 de mayo de 1918, por estudiantes universitarios (de medicina).
- **Carácter:** club social y deportivo **exclusivamente amateur**.
- **Valores:** camaradería, espíritu deportivo, amistad, sana competencia, amateurismo, desarrollo físico y espiritual. Prescinde de toda actividad política o religiosa.
- **Sede central:** Viamonte 1560, CABA. Nueve sedes en total.

## Rugby

- Juega los torneos de la **URBA** (Unión de Rugby de Buenos Aires).
- **Cancha:** sede Villa de Mayo (Los Polvorines). Cancha principal, "Cancha Dumas" y "Cancha Bernie Miguens" (2017).
- **Títulos:** Torneo Nacional de Clubes 2014; Torneo de la URBA (15): 1931, 1942, 1944, 1945, 1947, 1949, 1950, 1951, 1952, 1965, 1968, 1969, 1970, 2013 y 2021.
- **Club Cadete Universitario (CCU):** desde 1929, para chicos de 9 a 20 años (Infantiles 9–13, Cadetes 13–20). Es el ámbito de los planteles juveniles.

## App: R-360

- **Nombre de la app:** **R-360** (nombre corto: menú, pestaña, ícono). Logo completo: **RUGBY 360 · CUBA**.
- **Lema:** "La información también juega."
- Archivos en `public/brand/` (SVG, 400×309):
  - `rugby360-blanco.svg` / `rugby360-negro.svg`: logo completo (Portada; el negro para fondos claros, ej. cartel QR impreso).
  - `r360-blanco.svg` / `r360-negro.svg`: versión corta "R-360 · CUBA".
  - `r360-icono.svg`: solo el círculo con la pelota (menú, "Dar el presente"). `src/app/icon.png` es el ícono de la pestaña del navegador (512×512, fondo negro).
  - Ícono de la app en el celular (pantalla de inicio): la pelota con el escudo chico abajo a la derecha. `src/app/apple-icon.png` (iPhone, 180×180) y `public/brand/app-icono-192.png` / `app-icono-512.png` (Android, vía `src/app/manifest.ts`).
- "blanco" = letras blancas, para fondo oscuro (el de la app). "negro" = letras negras, para fondo claro.
- La pelota es una imagen embebida en el SVG; si el diseñador pasa la versión vectorial, reemplazarla.

## Escudo

- Archivo: [`public/brand/cuba-escudo.png`](../public/brand/cuba-escudo.png) (204×302 px, fondo transparente).
- Uso en código: `/brand/cuba-escudo.png` (por ejemplo con `next/image`).
- Descripción: escudo blanco con borde negro, cruz formada por una franja vertical azul y una horizontal negra, y las letras **C U B A** en los cuatro cuarteles.
- No deformar, recolorear ni recortar. Para tamaños grandes conviene conseguir una versión vectorial (SVG) del club.
- En la app va en la Portada (junto al logo R-360), en el cartel QR impreso y en los partidos, junto al escudo del rival (lista, panel, Día de partido y link de familias; decisión 12/2026).

## Colores

Colores oficiales del club (confirmados por la capitanía, 12/2026):

| Uso | Color | Hex |
| --- | ----- | --- |
| Primario / acento | Azul Pantone 300 | `#0091FE` |
| Fondo de la app | Negro | `#000000` |
| Texto | Blanco | `#FFFFFF` |

En código: tema "R-360 · Negro" en `src/app/globals.css` (`acento` y `cuba-azul` = `#0091FE`, `fondo` = negro, `panel` gris casi negro).

Camiseta de rugby: cuerpo azul con cuartos negros, mangas negra y azul; short blanco (plantel superior: negro) y medias negras.

## Pendiente de confirmar con el club

- Versión vectorial (SVG) del escudo.
- Tipografía institucional, si la hay.
- Normas de uso de la marca.
