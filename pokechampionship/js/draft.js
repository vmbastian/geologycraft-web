// Draft por casillas. Arquero aparte entre 3, ofertas según casillas libres, pie hábil, canteranos.
import { FORMACIONES, SHINY_PROB, volverShiny } from "./base.js";

export const TAM_BANCA = 3;
export const REROLLS = 2;
export const ARQUEROS_OFRECIDOS = 3;
export const PROB_CANTERANO = 1 / 12;
export const PROB_ZURDO = 0.25;
export const PROB_AMBIDIESTRO = 0.04;
export const PCT_ARQUERO = 0.65;
export const PESO_LEGENDARIO = 0.3;
export const NOTA_EVOLUCION = 7.0;
export const PARTIDOS_EVOLUCION = 3;
export const PIES = { Z: "zurdo", D: "diestro", A: "ambidiestro" };

export const esFinal = (p) => !p.evo;
export const pie = (p) => p.pie || "D";

export function nombreCorto(p) {
  return (p.shiny ? "✦" : "") + p.n + "+".repeat(p.entrenado || 0) + (esFinal(p) ? "" : " (c)");
}

export function nuevoEquipo(nombre, formacion) {
  return { nombre, formacion, casillas: FORMACIONES[formacion].map((c) => ({ ...c, jug: null })), banca: [],
    rerolls: REROLLS, nOferta: 0 };
}

export const libres = (eq) => eq.casillas.map((c, i) => (c.jug ? -1 : i)).filter((i) => i >= 0);
export const casillaArquero = (eq) => eq.casillas.findIndex((c) => c.rol === "POR");
export const draftCompleto = (eq) => libres(eq).length === 0 && eq.banca.length >= TAM_BANCA;

export function ratingEn(p, casilla, perfil) {
  let r = p.aj[casilla.rol];
  const natural = perfil === "A" || (casilla.lado === "I" && perfil === "Z") || (casilla.lado === "D" && perfil === "D");
  if (["LAT", "MB", "DFC"].includes(casilla.rol) && natural) r += 2;
  return Math.min(99, r);
}

export function ofrecer(pool, eq, usados, rng, { rol = null, excluir = [], canteranoOk = true } = {}) {
  const fuera = new Set([...usados, ...excluir]);
  const abiertas = libres(eq).filter((i) => eq.casillas[i].rol !== "POR");
  if (!rol && abiertas.length) rol = eq.casillas[rng.choice(abiertas)].rol;
  let base, cand;
  if (eq.soloBebes) {
    // Liga Bebé. Solo Pokémon en su primera etapa evolutiva.
    base = pool.filter((p) => p.bebe && !fuera.has(p.id));
    if (rol === "POR") {
      const orden = [...base].sort((a, b) => b.aj.POR - a.aj.POR);
      cand = orden.slice(0, Math.max(12, Math.floor(orden.length * 0.3)));
    } else cand = rol ? base.filter((p) => p.r.includes(rol)) : base;
  } else {
    const canterano = Boolean(canteranoOk && eq.canteranos && rng.random() < PROB_CANTERANO);
    base = pool.filter((p) => !fuera.has(p.id) && esFinal(p) !== canterano);
    if (!base.length) base = pool.filter((p) => !fuera.has(p.id) && esFinal(p));
    if (rol === "POR") {
      cand = base.filter((p) => p.pp >= PCT_ARQUERO);
      if (!cand.length) cand = base.filter((p) => p.r.includes("POR"));
    } else if (rol) cand = base.filter((p) => p.r.includes(rol));
    else cand = base;
  }
  if (!cand.length) cand = base;
  // tope de un legendario por equipo
  const yaLegendario = [...eq.casillas.filter((c) => c.jug).map((c) => c.jug.p), ...eq.banca.map((b) => b.p)].some((p) => p.leg);
  if (yaLegendario) { const sin = cand.filter((p) => !p.leg); if (sin.length) cand = sin; }
  // los clubes con líder prefieren Pokémon de su tipo
  const peso = (x) => (x.leg ? PESO_LEGENDARIO : 1) * (eq.tipoPref && x.t.includes(eq.tipoPref) ? 5 : 1);
  let p = { ...rng.choices(cand, cand.map(peso)) };
  if (rng.random() < SHINY_PROB) p = volverShiny(p);
  const x = rng.random();
  p.pie = x < PROB_AMBIDIESTRO ? "A" : x < PROB_AMBIDIESTRO + PROB_ZURDO ? "Z" : "D";
  return p;
}

export function colocar(eq, idx, p) { eq.casillas[idx].jug = { p, perfil: pie(p), obj: null }; }
export function aBanca(eq, p) { eq.banca.push({ p, perfil: pie(p), obj: null }); }

// Ofertas de arquero (3 candidatos, máximo un canterano)
export function ofertasArquero(pool, eq, usados, rngDe) {
  const cands = [];
  for (let i = 0; i < ARQUEROS_OFRECIDOS; i++) {
    eq.nOferta++;
    const yaHay = cands.some((c) => !esFinal(c));
    cands.push(ofrecer(pool, eq, usados, rngDe(eq), { rol: "POR", excluir: cands.map((c) => c.id), canteranoOk: !yaHay }));
  }
  return cands;
}
export function nuevaOferta(pool, eq, usados, rngDe) {
  eq.nOferta++;
  return ofrecer(pool, eq, usados, rngDe(eq));
}

export function autoDraft(pool, nombre, formacion, rng, usados, calidad = 1, { soloBebes = false, emblemas = [], tipoPref = null } = {}) {
  const eq = nuevoEquipo(nombre, formacion);
  eq.soloBebes = soloBebes;
  eq.tipoPref = tipoPref;
  const mejorCasilla = (p) => libres(eq).reduce((b, i) => (ratingEn(p, eq.casillas[i], pie(p)) > ratingEn(p, eq.casillas[b], pie(p)) ? i : b), libres(eq)[0]);
  const cands = [];
  for (let i = 0; i < ARQUEROS_OFRECIDOS + calidad - 1; i++) cands.push(ofrecer(pool, eq, usados, rng, { rol: "POR", excluir: cands.map((c) => c.id) }));
  const arq = cands.reduce((b, p) => (p.aj.POR > b.aj.POR ? p : b));
  usados.add(arq.id);
  colocar(eq, casillaArquero(eq), arq);
  // Pokémon emblema del club, cada uno en la casilla donde más rinde
  for (const base of emblemas) {
    if (!base || usados.has(base.id) || !libres(eq).length) continue;
    const x = rng.random();
    const p = { ...base, pie: x < PROB_AMBIDIESTRO ? "A" : x < PROB_AMBIDIESTRO + PROB_ZURDO ? "Z" : "D", emblema: true };
    usados.add(p.id);
    colocar(eq, mejorCasilla(p), p);
  }
  while (libres(eq).length) {
    const ofertas = Array.from({ length: calidad }, () => ofrecer(pool, eq, usados, rng));
    const p = ofertas.reduce((b, o) => (ratingEn(o, eq.casillas[mejorCasilla(o)], "D") > ratingEn(b, eq.casillas[mejorCasilla(b)], "D") ? o : b));
    usados.add(p.id);
    colocar(eq, mejorCasilla(p), p);
  }
  while (eq.banca.length < TAM_BANCA) {
    const p = ofrecer(pool, eq, usados, rng);
    usados.add(p.id);
    aBanca(eq, p);
  }
  return eq;
}

export function valoracion(eq) {
  const lineas = { POR: [], DEF: [], MED: [], ATA: [] };
  for (const c of eq.casillas) if (c.jug) lineas[c.linea].push(ratingEn(c.jug.p, c, c.jug.perfil));
  const prom = (v) => (v.length ? Math.round((v.reduce((s, x) => s + x, 0) / v.length) * 10) / 10 : 0);
  const out = Object.fromEntries(Object.entries(lineas).map(([k, v]) => [k, prom(v)]));
  out.TOTAL = prom(Object.values(lineas).flat());
  return out;
}

export function evolucionar(porId, p, rng) {
  const opciones = (p.evo || []).map((i) => porId.get(i)).filter(Boolean);
  if (!opciones.length) return p;
  let nuevo = { ...rng.choice(opciones), pie: pie(p) };
  if (p.shiny) { nuevo = volverShiny(nuevo); nuevo.uid = p.uid || nuevo.uid; }
  return nuevo;
}

// Después de un partido, los canteranos que jugaron bien (o que ya suman partidos) evolucionan
export function revisarEvoluciones(porId, eq, res, rng) {
  const jugaron = new Map(res.jugadores.map(([, j]) => [j.p, j]));
  const msgs = [];
  for (const jug of [...eq.casillas.filter((c) => c.jug).map((c) => c.jug), ...eq.banca]) {
    const p = jug.p;
    if (esFinal(p) || !jugaron.has(p)) continue;
    jug.pj = (jug.pj || 0) + 1;
    const nota = jugaron.get(p).nota;
    if (nota >= NOTA_EVOLUCION || jug.pj >= PARTIDOS_EVOLUCION) {
      const nuevo = evolucionar(porId, p, rng);
      if (nuevo !== p) {
        jug.p = nuevo; jug.pj = 0;
        msgs.push({ antes: p, despues: nuevo, texto: `¿¡Qué!? ¡${p.n} está evolucionando! ... ¡Ahora es ${nuevo.n}!` });
      }
    }
  }
  return msgs;
}
