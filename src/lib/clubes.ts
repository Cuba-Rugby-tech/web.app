// Clubes rivales: clubes afiliados a la URBA (https://urba.org.ar/clubes, diciembre 2026), sin C.U.B.A.
// Escudos en public/clubes/<id>.webp (128 px). Son de cada club: solo se usan para identificar al rival.
// Para corregir un nombre o sumar un club, editar esta lista (y agregar su escudo).

export interface Club {
  id: string;
  nombre: string;
}

export const CLUBES: Club[] = [
  { id: "albatros-rugby-club", nombre: "ALBATROS RUGBY CLUB" },
  { id: "almafuerte-c-s-c-y-d", nombre: "ALMAFUERTE C.S.C.Y D." },
  { id: "areco-rugby-club", nombre: "ARECO RUGBY CLUB" },
  { id: "argentino-de-rugby-club", nombre: "ARGENTINO DE RUGBY CLUB" },
  { id: "arsenal-zarate", nombre: "ARSENAL ZARATE" },
  { id: "asociacion-alumni", nombre: "ASOCIACION ALUMNI" },
  { id: "asociacion-lanus-rugby-club", nombre: "ASOCIACIÓN LANUS RUGBY CLUB" },
  { id: "atletico-san-andres", nombre: "ATLETICO SAN ANDRES" },
  { id: "atletico-y-progreso-c-s-d-y-c", nombre: "ATLETICO y PROGRESO C.S.D. y C." },
  { id: "atletico-del-rosario", nombre: "ATLÉTICO DEL ROSARIO" },
  { id: "banco-de-la-nacion-argentina-club-atletico", nombre: "BANCO DE LA NACION ARGENTINA CLUB ATLETICO" },
  { id: "banco-hipotecario", nombre: "BANCO HIPOTECARIO" },
  { id: "belgrano-athletic-club", nombre: "BELGRANO ATHLETIC CLUB" },
  { id: "berisso-rugby-club", nombre: "BERISSO RUGBY CLUB" },
  { id: "beromama-club", nombre: "BEROMAMA CLUB" },
  { id: "buenos-aires-crc", nombre: "Buenos Aires CRC" },
  { id: "c-u-de-quilmes", nombre: "C.U. DE QUILMES" },
  { id: "casa-de-padua", nombre: "CASA DE PADUA" },
  { id: "casi", nombre: "CASI" },
  { id: "centro-naval", nombre: "CENTRO NAVAL" },
  { id: "chascomus-club-atletico", nombre: "Chascomus Club Atletico" },
  { id: "ciudad-de-buenos-aires", nombre: "Ciudad de Buenos Aires" },
  { id: "ciudad-de-campana", nombre: "CIUDAD DE CAMPANA" },
  { id: "club-champagnat", nombre: "CLUB CHAMPAGNAT" },
  { id: "curupayti", nombre: "CURUPAYTI" },
  { id: "daom", nombre: "DAOM" },
  { id: "defensores-de-glew", nombre: "DEFENSORES DE GLEW" },
  { id: "del-sur-rugby", nombre: "DEL SUR RUGBY" },
  { id: "delta", nombre: "DELTA" },
  { id: "deportiva-francesa", nombre: "DEPORTIVA FRANCESA" },
  { id: "don-bosco", nombre: "DON BOSCO" },
  { id: "el-retiro", nombre: "EL RETIRO" },
  { id: "ezeiza", nombre: "EZEIZA" },
  { id: "floresta", nombre: "FLORESTA" },
  { id: "g-y-e-de-ituzaingo", nombre: "G Y E DE ITUZAINGO" },
  { id: "gimnasia-y-esgrima", nombre: "GIMNASIA Y ESGRIMA" },
  { id: "hindu", nombre: "HINDÚ" },
  { id: "hurling", nombre: "HURLING" },
  { id: "italiano", nombre: "ITALIANO" },
  { id: "la-plata", nombre: "LA PLATA" },
  { id: "la-salle-rugby", nombre: "LA SALLE RUGBY" },
  { id: "las-canas", nombre: "LAS CAÑAS" },
  { id: "liceo-militar", nombre: "LICEO MILITAR" },
  { id: "liceo-naval", nombre: "LICEO NAVAL" },
  { id: "lomas-athletic", nombre: "LOMAS ATHLETIC" },
  { id: "los-cedros", nombre: "LOS CEDROS" },
  { id: "los-matreros", nombre: "LOS MATREROS" },
  { id: "los-molinos", nombre: "LOS MOLINOS" },
  { id: "los-pinos", nombre: "LOS PINOS" },
  { id: "los-tilos", nombre: "LOS TILOS" },
  { id: "lujan", nombre: "LUJAN" },
  { id: "manuel-belgrano", nombre: "MANUEL BELGRANO" },
  { id: "marcos-paz", nombre: "MARCOS PAZ" },
  { id: "mariano-moreno", nombre: "MARIANO MORENO" },
  { id: "mercedes", nombre: "MERCEDES" },
  { id: "monte-grande", nombre: "MONTE GRANDE" },
  { id: "munic-de-berazategui", nombre: "MUNIC. DE BERAZATEGUI" },
  { id: "newman", nombre: "NEWMAN" },
  { id: "obras-sanitarias", nombre: "OBRAS SANITARIAS" },
  { id: "old-georgian", nombre: "OLD GEORGIAN" },
  { id: "olivos", nombre: "OLIVOS" },
  { id: "pac-general-rodriguez", nombre: "PAC GENERAL RODRIGUEZ" },
  { id: "porteno", nombre: "PORTEÑO" },
  { id: "pucara", nombre: "PUCARA" },
  { id: "pueyrredon", nombre: "PUEYRREDON" },
  { id: "regatas-bella-vista", nombre: "REGATAS BELLA VISTA" },
  { id: "rivadavia-de-lobos", nombre: "RIVADAVIA DE LOBOS" },
  { id: "san-albano", nombre: "SAN ALBANO" },
  { id: "san-andres", nombre: "SAN ANDRES" },
  { id: "san-carlos", nombre: "SAN CARLOS" },
  { id: "san-cirano", nombre: "SAN CIRANO" },
  { id: "san-fernando", nombre: "SAN FERNANDO" },
  { id: "san-jose", nombre: "SAN JOSE" },
  { id: "san-luis", nombre: "SAN LUIS" },
  { id: "san-marcos", nombre: "SAN MARCOS" },
  { id: "san-martin", nombre: "SAN MARTIN" },
  { id: "san-miguel", nombre: "SAN MIGUEL" },
  { id: "san-patricio", nombre: "SAN PATRICIO" },
  { id: "sic", nombre: "SIC" },
  { id: "sitas", nombre: "SITAS" },
  { id: "sociedad-hebraica", nombre: "SOCIEDAD HEBRAICA" },
  { id: "st-brendans", nombre: "ST. BRENDANS" },
  { id: "tigre", nombre: "TIGRE" },
  { id: "tiro-federal-de-baradero", nombre: "TIRO FEDERAL DE BARADERO" },
  { id: "tiro-federal-de-san-pedro", nombre: "TIRO FEDERAL DE SAN PEDRO" },
  { id: "universitario-de-la-plata", nombre: "UNIVERSITARIO DE LA PLATA" },
  { id: "varela-jr", nombre: "VARELA JR." },
  { id: "vicente-lopez", nombre: "VICENTE LOPEZ" },
  { id: "vicentinos", nombre: "VICENTINOS" },
  { id: "virreyes", nombre: "VIRREYES" },
];

export const logoClub = (id: string) => `/clubes/${id}.webp`;

export const clubPorId = (id: string | null | undefined) => (id ? CLUBES.find((c) => c.id === id) : undefined);

const normalizar = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Club del rival: por rivalId o, en partidos viejos, por nombre exacto (sin tildes ni puntuación)
export function clubDelRival(p: { rivalId?: string | null; rival: string }): Club | undefined {
  if (p.rivalId) return clubPorId(p.rivalId);
  const n = normalizar(p.rival);
  return n ? CLUBES.find((c) => normalizar(c.nombre) === n) : undefined;
}

// Buscador del formulario
export function buscarClubes(texto: string, max = 8): Club[] {
  const q = normalizar(texto);
  if (!q) return [];
  return CLUBES.filter((c) => normalizar(c.nombre).includes(q)).slice(0, max);
}
