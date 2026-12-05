// Colección. Lo único que se acumula entre partidas; se guarda en este navegador y no da ventaja en la cancha.
const CLAVE = "p11_coleccion";

export const INSIGNIAS = {
  primer_triunfo: ["Primer triunfo", "Gana tu primer partido."],
  goleada: ["Goleada", "Gana por 4 goles o más."],
  valla_invicta: ["Valla invicta", "Gana sin recibir goles."],
  hat_trick: ["Hat-trick", "Un jugador tuyo hace 3 goles en un partido."],
  remontada: ["Remontada", "Gana un partido que ibas perdiendo."],
  critico: ["Golpe crítico", "Marca un gol de crítico."],
  brillo: ["Brillo", "Ten un shiny en tu equipo."],
  gol_shiny: ["Gol de otro color", "Que un shiny tuyo haga un gol."],
  heroe_banca: ["Héroe de la banca", "Que un suplente tuyo haga un gol."],
  nervios_acero: ["Nervios de acero", "Gana una tanda de penales."],
  leyenda: ["Leyenda", "Ten un legendario en tu equipo."],
  evolucion: ["Cantera", "Haz evolucionar a un canterano."],
  campeon: ["Campeón", "Gana una Copa."],
  liga_bebe: ["Guardería campeona", "Gana la Liga Bebé."],
  copa_perfecta: ["Copa perfecta", "Gana una Copa sin llegar nunca a penales."],
  coleccionista: ["Coleccionista", "Registra 100 Pokémon en tu Pokédex."],
  maestro: ["Maestro Pokémon", "Registra 500 Pokémon en tu Pokédex."],
};

const hoy = () => new Date().toISOString().slice(0, 10);

export function cargar() {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE));
    if (c) return c;
  } catch (e) { /* sin almacenamiento disponible */ }
  return { pokedex: [], shinies: [], insignias: {}, partidos: 0, victorias: 0, goles: 0, copas: 0, mejorCopa: 0 };
}
// La app puede engancharse aquí para subir la colección a la nube
let alGuardar = null;
export const enGuardar = (fn) => { alGuardar = fn; };
export function guardar(c) {
  try { localStorage.setItem(CLAVE, JSON.stringify(c)); } catch (e) { /* nada */ }
  if (alGuardar) alGuardar(c);
}

// Junta la colección de este navegador con la de la nube, sin perder nada de ninguna
export function fusionar(a, b) {
  if (!b) return a;
  const c = { ...a };
  c.pokedex = [...new Set([...(a.pokedex || []), ...(b.pokedex || [])])].sort((x, y) => x - y);
  const uids = new Set((a.shinies || []).map((s) => s.uid));
  c.shinies = [...(a.shinies || []), ...(b.shinies || []).filter((s) => !uids.has(s.uid))];
  c.insignias = { ...(b.insignias || {}) };
  for (const [k, v] of Object.entries(a.insignias || {})) if (!c.insignias[k] || v < c.insignias[k]) c.insignias[k] = v;
  for (const k of ["partidos", "victorias", "goles", "copas", "mejorCopa"]) c[k] = Math.max(a[k] || 0, b[k] || 0);
  c.copasDia = { ...(b.copasDia || {}), ...(a.copasDia || {}) };
  return c;
}

export function dar(c, k, nuevas) { if (!c.insignias[k]) { c.insignias[k] = hoy(); nuevas.push(k); } }

export function registrarEquipo(c, eq) {
  const nuevas = [];
  const js = [...eq.casillas.filter((x) => x.jug).map((x) => x.jug.p), ...eq.banca.map((b) => b.p)];
  const dex = new Set(c.pokedex);
  for (const p of js) {
    dex.add(p.id);
    if (p.shiny && !c.shinies.some((s) => s.uid === p.uid)) {
      c.shinies.push({ id: p.id, n: p.n, fecha: hoy(), uid: p.uid });
      dar(c, "brillo", nuevas);
    }
    if (p.leg) dar(c, "leyenda", nuevas);
  }
  c.pokedex = [...dex].sort((a, b) => a - b);
  if (dex.size >= 100) dar(c, "coleccionista", nuevas);
  if (dex.size >= 500) dar(c, "maestro", nuevas);
  return nuevas;
}

export function registrarPartido(c, res, lado) {
  const nuevas = [];
  const [ga, gb] = res.goles;
  const [mios, rivales] = lado === "A" ? [ga, gb] : [gb, ga];
  c.partidos++; c.goles += mios;
  if (res.ganador === lado) {
    c.victorias++;
    dar(c, "primer_triunfo", nuevas);
    if (mios - rivales >= 4) dar(c, "goleada", nuevas);
    if (rivales === 0) dar(c, "valla_invicta", nuevas);
    if (res.remontada[lado]) dar(c, "remontada", nuevas);
    if (res.penales) dar(c, "nervios_acero", nuevas);
  }
  for (const [l, j] of res.jugadores) {
    if (l !== lado) continue;
    if (j.goles >= 3) dar(c, "hat_trick", nuevas);
    if (j.golesCriticos) dar(c, "critico", nuevas);
    if (j.goles && j.p.shiny) dar(c, "gol_shiny", nuevas);
    if (j.goles && !j.titular) dar(c, "heroe_banca", nuevas);
  }
  return nuevas;
}
