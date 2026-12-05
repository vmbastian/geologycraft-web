// Datos fijos del juego: tipos, formaciones, roles, objetos y utilidades de atributos.

const TABLA = {
  normal: { rock: .5, ghost: 0, steel: .5 },
  fire: { fire: .5, water: .5, grass: 2, ice: 2, bug: 2, rock: .5, dragon: .5, steel: 2 },
  water: { fire: 2, water: .5, grass: .5, ground: 2, rock: 2, dragon: .5 },
  electric: { water: 2, electric: .5, grass: .5, ground: 0, flying: 2, dragon: .5 },
  grass: { fire: .5, water: 2, grass: .5, poison: .5, ground: 2, flying: .5, bug: .5, rock: 2, dragon: .5, steel: .5 },
  ice: { fire: .5, water: .5, grass: 2, ice: .5, ground: 2, flying: 2, dragon: 2, steel: .5 },
  fighting: { normal: 2, ice: 2, poison: .5, flying: .5, psychic: .5, bug: .5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: .5 },
  poison: { grass: 2, poison: .5, ground: .5, rock: .5, ghost: .5, steel: 0, fairy: 2 },
  ground: { fire: 2, electric: 2, grass: .5, poison: 2, flying: 0, bug: .5, rock: 2, steel: 2 },
  flying: { electric: .5, grass: 2, fighting: 2, bug: 2, rock: .5, steel: .5 },
  psychic: { fighting: 2, poison: 2, psychic: .5, dark: 0, steel: .5 },
  bug: { fire: .5, grass: 2, fighting: .5, poison: .5, flying: .5, psychic: 2, ghost: .5, dark: 2, steel: .5, fairy: .5 },
  rock: { fire: 2, ice: 2, fighting: .5, ground: .5, flying: 2, bug: 2, steel: .5 },
  ghost: { normal: 0, psychic: 2, ghost: 2, dark: .5 },
  dragon: { dragon: 2, steel: .5, fairy: 0 },
  dark: { fighting: .5, psychic: 2, ghost: 2, dark: .5, fairy: .5 },
  steel: { fire: .5, water: .5, electric: .5, ice: 2, rock: 2, steel: .5, fairy: 2 },
  fairy: { fire: .5, fighting: 2, poison: .5, dragon: 2, dark: 2, steel: .5 },
};

export const TIPOS_ES = {
  normal: "Normal", fire: "Fuego", water: "Agua", electric: "Eléctrico", grass: "Planta", ice: "Hielo",
  fighting: "Lucha", poison: "Veneno", ground: "Tierra", flying: "Volador", psychic: "Psíquico", bug: "Bicho",
  rock: "Roca", ghost: "Fantasma", dragon: "Dragón", dark: "Siniestro", steel: "Acero", fairy: "Hada",
};

export function efectividad(tipoAtaque, tiposDef) {
  let m = 1;
  for (const t of tiposDef) { const v = (TABLA[tipoAtaque] || {})[t]; if (v !== undefined) m *= v; }
  return m;
}

export function factorDuelo(tipoAtaque, tiposDef) {
  const m = efectividad(tipoAtaque, tiposDef);
  if (m === 0) return -10;
  return Math.max(-8, Math.min(8, 4 * Math.log2(m)));
}

export const FORMAS_ES = {
  ball: "bola", squiggle: "serpentino", fish: "pez", arms: "con brazos", blob: "amorfo", upright: "erguido",
  legs: "con patas", quadruped: "cuadrúpedo", wings: "alado", tentacles: "tentáculos", heads: "varias cabezas",
  humanoid: "humanoide", "bug-wings": "insecto alado", armor: "acorazado",
};

export const ATRIBUTOS = ["RIT", "TIR", "PAS", "REG", "DEF", "FIS", "AER", "POR"];
export const ATRIB_ES = {
  RIT: "Ritmo", TIR: "Tiro", PAS: "Pase", REG: "Regate", DEF: "Defensa", FIS: "Físico", AER: "Juego aéreo", POR: "Arquero",
};

export const PESOS = {
  POR: { POR: .90, AER: .10 },
  DFC: { DEF: .45, FIS: .25, AER: .20, PAS: .10 },
  LAT: { DEF: .30, RIT: .35, PAS: .20, FIS: .15 },
  MCD: { DEF: .35, PAS: .30, FIS: .25, RIT: .10 },
  MC: { PAS: .40, REG: .20, DEF: .15, TIR: .10, FIS: .15 },
  MCO: { PAS: .35, REG: .30, TIR: .25, RIT: .10 },
  MB: { RIT: .30, PAS: .30, REG: .25, DEF: .15 },
  EXT: { RIT: .35, REG: .35, TIR: .20, PAS: .10 },
  DC: { TIR: .50, RIT: .20, AER: .15, FIS: .15 },
};
export const NOMBRE_ROL = {
  POR: "Arquero", DFC: "Defensa central", LAT: "Lateral", MCD: "Volante de contención", MC: "Volante mixto",
  MCO: "Enganche", MB: "Volante por banda", EXT: "Extremo", DC: "Delantero",
};
const ESTIRAR = 1.15;
const c99 = (x) => Math.max(1, Math.min(99, Math.round(x)));

export function ajuste(attrs, rol) {
  let m = 0;
  for (const [k, w] of Object.entries(PESOS[rol])) m += attrs[k] * w;
  return c99(50 + (m - 50) * ESTIRAR);
}

export const REGLAS_FORMA = {
  al_atacar: "cuando arma o remata",
  banco_sano: "mientras le quede más de 40% de aguante",
  bajo_50: "cuando se cansa (aguante bajo 60%)",
  desde_banca: "si entra desde la banca",
  al_rematar: "alterna cada vez que remata",
  primer_golpe: "la primera vez que pierde un duelo",
};

export const SHINY_PROB = 1 / 256;
export const SHINY_BONUS = 4;

export function volverShiny(p) {
  const s = { ...p, shiny: true, uid: `${p.id}-${Math.random().toString(36).slice(2, 10)}` };
  s.a = Object.fromEntries(Object.entries(p.a).map(([k, v]) => [k, c99(v + SHINY_BONUS)]));
  s.aj = Object.fromEntries(Object.keys(PESOS).map((r) => [r, ajuste(s.a, r)]));
  if (p.alt) s.alt = { ...p.alt, a: Object.fromEntries(Object.entries(p.alt.a).map(([k, v]) => [k, c99(v + SHINY_BONUS)])) };
  return s;
}

export function mejorar(p, cuanto, attrs) {
  const s = { ...p, a: { ...p.a }, entrenado: (p.entrenado || 0) + 1 };
  for (const k of attrs) s.a[k] = c99(s.a[k] + cuanto);
  s.aj = Object.fromEntries(Object.keys(PESOS).map((r) => [r, ajuste(s.a, r)]));
  if (p.alt) {
    const a2 = { ...p.alt.a };
    for (const k of attrs) a2[k] = c99(a2[k] + cuanto);
    s.alt = { ...p.alt, a: a2 };
  }
  return s;
}

// Formaciones. x e y en porcentaje de la cancha (y = 0 arco propio, 100 arco rival)
const s = (etq, rol, lado, linea, x, y) => ({ etq, rol, lado, linea, x, y });
export const FORMACIONES = {
  "4-3-3": [s("POR", "POR", "C", "POR", 50, 5), s("LI", "LAT", "I", "DEF", 12, 25), s("DFC", "DFC", "I", "DEF", 37, 20),
    s("DFC", "DFC", "D", "DEF", 63, 20), s("LD", "LAT", "D", "DEF", 88, 25), s("MC", "MC", "I", "MED", 28, 48),
    s("MCD", "MCD", "C", "MED", 50, 40), s("MC", "MC", "D", "MED", 72, 48), s("EI", "EXT", "I", "ATA", 15, 75),
    s("DC", "DC", "C", "ATA", 50, 82), s("ED", "EXT", "D", "ATA", 85, 75)],
  "4-4-2": [s("POR", "POR", "C", "POR", 50, 5), s("LI", "LAT", "I", "DEF", 12, 25), s("DFC", "DFC", "I", "DEF", 37, 20),
    s("DFC", "DFC", "D", "DEF", 63, 20), s("LD", "LAT", "D", "DEF", 88, 25), s("MI", "MB", "I", "MED", 12, 52),
    s("MC", "MC", "I", "MED", 38, 47), s("MC", "MCD", "D", "MED", 62, 45), s("MD", "MB", "D", "MED", 88, 52),
    s("DC", "DC", "I", "ATA", 38, 80), s("DC", "DC", "D", "ATA", 62, 80)],
  "4-2-3-1": [s("POR", "POR", "C", "POR", 50, 5), s("LI", "LAT", "I", "DEF", 12, 25), s("DFC", "DFC", "I", "DEF", 37, 20),
    s("DFC", "DFC", "D", "DEF", 63, 20), s("LD", "LAT", "D", "DEF", 88, 25), s("MCD", "MCD", "I", "MED", 38, 40),
    s("MCD", "MCD", "D", "MED", 62, 40), s("EI", "EXT", "I", "ATA", 15, 65), s("MCO", "MCO", "C", "MED", 50, 62),
    s("ED", "EXT", "D", "ATA", 85, 65), s("DC", "DC", "C", "ATA", 50, 84)],
  "3-5-2": [s("POR", "POR", "C", "POR", 50, 5), s("DFC", "DFC", "I", "DEF", 28, 22), s("DFC", "DFC", "C", "DEF", 50, 19),
    s("DFC", "DFC", "D", "DEF", 72, 22), s("CI", "MB", "I", "MED", 10, 48), s("MC", "MC", "I", "MED", 33, 50),
    s("MCD", "MCD", "C", "MED", 50, 40), s("MC", "MC", "D", "MED", 67, 50), s("CD", "MB", "D", "MED", 90, 48),
    s("DC", "DC", "I", "ATA", 38, 80), s("DC", "DC", "D", "ATA", 62, 80)],
  "5-3-2": [s("POR", "POR", "C", "POR", 50, 5), s("LI", "LAT", "I", "DEF", 8, 30), s("DFC", "DFC", "I", "DEF", 30, 21),
    s("DFC", "DFC", "C", "DEF", 50, 18), s("DFC", "DFC", "D", "DEF", 70, 21), s("LD", "LAT", "D", "DEF", 92, 30),
    s("MC", "MC", "I", "MED", 30, 50), s("MCD", "MCD", "C", "MED", 50, 44), s("MC", "MC", "D", "MED", 70, 50),
    s("DC", "DC", "I", "ATA", 38, 80), s("DC", "DC", "D", "ATA", 62, 80)],
};

// Objetos
export const OBJETOS = {
  restos: { n: "Restos", bono: {}, efecto: "Se cansa un 25% más lento.", ideal: ["MC", "MB", "LAT", "MCD"] },
  cinta_eleccion: { n: "Cinta Elección", bono: { TIR: 5 }, efecto: "+5 tiro, pero siempre remata con su ataque emblema.", ideal: ["DC"] },
  gafas_eleccion: { n: "Gafas Elección", bono: { PAS: 8 }, efecto: "+8 pase.", ideal: ["MCO", "MC"] },
  panuelo_eleccion: { n: "Pañuelo Elección", bono: { RIT: 8, REG: 3 }, efecto: "+8 ritmo y +3 regate.", ideal: ["EXT", "LAT"] },
  vidasfera: { n: "Vidasfera", bono: { TIR: 4, REG: 3 }, efecto: "+4 tiro y +3 regate, pero se cansa un 30% más rápido.", ideal: ["DC", "EXT", "MCO"] },
  chaleco_asalto: { n: "Chaleco Asalto", bono: { DEF: 8, PAS: -3 }, efecto: "+8 defensa, -3 pase.", ideal: ["DFC", "MCD"] },
  banda_focus: { n: "Banda Focus", bono: {}, efecto: "La primera vez que recibe un crítico no queda tocado.", ideal: ["DFC", "POR"] },
  lupa: { n: "Lupa", bono: {}, efecto: "Aumenta un 50% la probabilidad de crítico con su emblema.", ideal: ["DC", "EXT", "MCO"] },
  polvo_brillo: { n: "Polvo Brillo", bono: {}, efecto: "Más evasión. Al defender a veces gana el duelo solo, y de arquero duplica las atajadas imposibles.", ideal: ["POR", "DFC"] },
  casco_dentado: { n: "Casco Dentado", bono: {}, efecto: "Quien lo encare pierde aguante, gane o pierda el duelo.", ideal: ["DFC", "LAT", "MCD"] },
  garra_rapida: { n: "Garra Rápida", bono: {}, efecto: "A veces gana el duelo antes de que el rival reaccione.", ideal: ["EXT", "DC", "MB"] },
  cinturon_experto: { n: "Cinturón Experto", bono: {}, efecto: "Duplica su ventaja cuando su tipo es súper eficaz.", ideal: ["DC", "EXT", "MCO", "MC"] },
  baya_zidra: { n: "Baya Zidra", bono: {}, efecto: "Una vez por partido, cuando el aguante baja del 35%, recupera un 30%.", ideal: ["MC", "MB", "LAT", "EXT"] },
  cinta_fuerte: { n: "Cinta Fuerte", bono: { TIR: 3, FIS: 3, AER: 3 }, efecto: "+3 tiro, físico y juego aéreo.", ideal: ["DC", "DFC"] },
};
export const GARRA_PROB = 0.10, POLVO_PROB = 0.06, CASCO_DANO = 0.035;
export const bonoObj = (oid, k) => (oid ? OBJETOS[oid].bono[k] || 0 : 0);

export function autoAsignar(eq, disponibles) {
  const disp = [...(disponibles || Object.keys(OBJETOS))];
  const jugadores = eq.casillas.filter((c) => c.jug);
  jugadores.forEach((c) => { c.jug.obj = null; });
  disp.sort((a, b) => OBJETOS[a].ideal.length - OBJETOS[b].ideal.length);
  for (const oid of disp) {
    const libres = jugadores.filter((c) => !c.jug.obj && OBJETOS[oid].ideal.includes(c.rol));
    if (libres.length) {
      libres.sort((a, b) => b.jug.p.aj[b.rol] - a.jug.p.aj[a.rol]);
      libres[0].jug.obj = oid;
    }
  }
}
