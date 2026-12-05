// Motor del partido. Minuto a minuto, con duelos, tipos, críticos, evasión, cansancio, objetos, formas y cambios.
import { CASCO_DANO, GARRA_PROB, POLVO_PROB, TIPOS_ES, bonoObj, efectividad, factorDuelo } from "./base.js";
import { nombreCorto, ratingEn } from "./draft.js";
import { R, formato } from "./relato.js";

export const PROB_ATAQUE = 0.28;
const EXP_POSESION = 4, ESCALA_DUELO = 9, ESCALA_REMATE = 9, BASE_GOL = 0.49;
const PROB_CRITICO = 1 / 16, PROB_EVASION = 0.04, DESGASTE = 0.0072, CAMBIOS_MAX = 3;
const UMBRAL_FORMA_CANSANCIO = 0.6, UMBRAL_BANCO = 0.4;
// Ventana de cambios. Del 55' al 85'. Después del 85' solo por lesión.
// En el entretiempo solo sale alguien que esté jugando muy mal (máximo uno por equipo).
const CAMBIOS_DESDE = 55, CAMBIOS_HASTA = 85, AGUANTE_CAMBIO = 0.55, NOTA_CAMBIO = 5.8, NOTA_ENTRETIEMPO = 5.4;

const PESO_FINALIZA = { DC: 5, EXT: 3, MCO: 3, MB: 1.5, MC: 1.5, MCD: .5, LAT: .7, DFC: .4, POR: 0 };
const PESO_CREA = { MC: 3, MCO: 3, MB: 2.5, LAT: 2, EXT: 2, MCD: 1.5, DC: 1, DFC: .6, POR: .1 };
const PESO_DEFIENDE = { DFC: 3, LAT: 2, MCD: 2, MC: 1, MB: .8, MCO: .3, EXT: .3, DC: .2, POR: 0 };
const GASTO_ROL = { POR: .3, DFC: .85, LAT: 1.15, MB: 1.2, MC: 1.1, MCD: 1.0, MCO: 1.0, EXT: 1.15, DC: 1.0 };
const log = (x) => 1 / (1 + Math.exp(-x));

class Jug {
  constructor(p, casilla, perfil, titular = true, obj = null) {
    Object.assign(this, { p, c: casilla, perfil, obj, titular });
    this.aguante = 1; this.nota = 6; this.tocado = false;
    this.focusUsada = false; this.bayaUsada = false;
    this.forma = false; this.regla = p.alt ? p.alt.r : null;
    this.goles = 0; this.asist = 0; this.golesCriticos = 0; this.minEntrada = 0;
  }
  get n() { return nombreCorto(this.p); }
  get rol() { return this.c.rol; }
  get tipos() { return this.forma && this.p.alt ? this.p.alt.t : this.p.t; }
  get nombreForma() { return this.p.alt ? this.p.alt.n : ""; }
  at(k) {
    const base = this.forma && this.p.alt ? this.p.alt.a : this.p.a;
    const v = (base[k] + bonoObj(this.obj, k)) * (0.8 + 0.2 * this.aguante);
    return this.tocado ? v * 0.88 : v;
  }
  gastar() {
    let tasa = DESGASTE * GASTO_ROL[this.rol] * (1.2 - this.p.a.FIS / 200);
    if (this.p.shiny) tasa *= 0.9;
    if (this.obj === "restos") tasa *= 0.75; else if (this.obj === "vidasfera") tasa *= 1.3;
    this.aguante = Math.max(0, this.aguante - tasa);
  }
  tiene(oid) { return this.obj === oid; }
  golpeCritico() {
    if (this.tiene("banda_focus") && !this.focusUsada) { this.focusUsada = true; return false; }
    this.tocado = true; return true;
  }
}

class Equipo {
  constructor(eq, lado) {
    this.nombre = eq.nombre; this.lado = lado;
    this.cancha = eq.casillas.map((c) => new Jug(c.jug.p, c, c.jug.perfil, true, c.jug.obj || null));
    this.banca = eq.banca.map((b) => new Jug(b.p, null, b.perfil, false, b.obj || null));
    this.salieron = []; this.cambios = 0; this.goles = 0; this.peorDiferencia = 0; this.penales = null;
  }
  portero() { return this.cancha.find((j) => j.rol === "POR"); }
  medio() {
    const m = this.cancha.filter((j) => j.c.linea === "MED").map((j) => (j.at("PAS") + j.at("REG") + j.at("DEF")) / 3);
    const d = this.cancha.filter((j) => j.c.linea === "DEF").map((j) => j.at("PAS"));
    const prom = (v) => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);
    return prom(m) * 0.8 + prom(d) * 0.2;
  }
}

export class Partido {
  constructor(eqA, eqB, rng, { eliminatoria = false } = {}) {
    this.A = new Equipo(eqA, "A"); this.B = new Equipo(eqB, "B");
    this.rng = rng; this.eliminatoria = eliminatoria;
    this.lineas = []; this.eventos = []; this._jugada = null; this._nivel = 0; this._previa = true;
    this.stats = { criticos: 0, golesCriticos: 0, evasiones: 0, remates: 0, cambios: 0, golesSuplentes: 0, golesShiny: 0, objetos: 0 };
  }

  decir(m, plantilla, kw = {}, { nivel = 2, tipo = "normal", lado = null, extra = null } = {}) {
    const texto = formato(Array.isArray(plantilla) ? this.rng.choice(plantilla) : plantilla, kw);
    // ev y f conectan la línea con la jugada y su fase, para animar la cancha
    const linea = { m, t: texto, tipo, lado, ev: this._jugada ? this._evIdx : null, f: this._jugada ? this._fase : null, ...(extra || {}) };
    if (this._jugada) this._jugada.push({ ...linea, prev: this._previa });
    else this.lineas.push({ ...linea, n: nivel, prev: false });
  }
  subir(n) { this._nivel = Math.max(this._nivel, n); }
  elegir(js, pesos, excluir = null) {
    const c = js.filter((j) => j !== excluir && (pesos[j.rol] || 0) > 0);
    return this.rng.choices(c, c.map((j) => pesos[j.rol]));
  }
  marcador() { return [this.A.goles, this.B.goles]; }

  llegada(m, at, de) {
    this._jugada = []; this._nivel = 0; this._previa = true; this._rematador = null;
    this._evIdx = this.eventos.length; this._fase = "crea";
    this._ev = { min: m, equipo: at.lado };
    const golesAntes = at.goles;
    this._llegada(m, at, de);
    for (const j of at.cancha) if (j.regla === "al_atacar") j.forma = false;
    const r = this._rematador;
    if (r && r.regla === "al_rematar") {
      r.forma = !r.forma;
      this.decir(m, r.forma ? R.FORMA_ON.al_rematar : R.FORMA_OFF.al_rematar, { a: r.n, f: r.nombreForma }, { lado: at.lado });
    }
    this._ev.resultado = at.goles > golesAntes ? "gol" : this._nivel >= 1 ? "remate" : "recupera";
    this.eventos.push(this._ev);
    for (const l of this._jugada) this.lineas.push({ ...l, n: this._nivel });
    this._jugada = null;
  }

  _llegada(m, at, de) {
    const rng = this.rng, L = { lado: at.lado };
    let a = this.elegir(at.cancha, PESO_FINALIZA);
    const c = this.elegir(at.cancha, PESO_CREA, a);
    const d = this.elegir(de.cancha, PESO_DEFIENDE);
    const g = de.portero();
    const xy = (j, propio) => (propio ? [j.c.x, j.c.y] : [100 - j.c.x, 100 - j.c.y]);
    Object.assign(this._ev, { crea: c.p, creaXY: xy(c, true), defiende: d.p, defiendeXY: xy(d, false), arquero: g.p });

    for (const j of [c, a]) {
      if (j.regla === "al_atacar" && !j.forma) {
        j.forma = true;
        this.decir(m, R.FORMA_ON.al_atacar, { a: j.n, f: j.nombreForma }, L);
      }
    }
    const banda = ["LAT", "MB", "EXT"].includes(c.rol) && ["I", "D"].includes(c.c.lado);
    const natural = banda && (c.perfil === "A" || (c.c.lado === "I") === (c.perfil === "Z"));
    let bonusTiro = 0, tipo, vAt, vDe;
    if (banda && natural && rng.random() < 0.6) {
      tipo = "centro"; this.decir(m, R.CENTRO, { c: c.n, a: a.n }, L);
      vAt = a.at("AER") * .7 + c.at("PAS") * .3; vDe = d.at("AER");
    } else if (banda && c.rol === "EXT" && (!natural || c.perfil === "A") && rng.random() < 0.5) {
      tipo = "cierra"; a = c; this.decir(m, R.CIERRA, { c: c.n }, L);
      vAt = a.at("REG"); vDe = d.at("DEF"); bonusTiro = 3;
    } else if (c.at("PAS") > 70 && rng.random() < 0.4) {
      tipo = "filtrado"; this.decir(m, R.FILTRADO, { c: c.n, a: a.n }, L);
      vAt = a.at("RIT") * .5 + c.at("PAS") * .5; vDe = d.at("DEF") * .6 + d.at("RIT") * .4;
    } else {
      tipo = "jugada"; this.decir(m, R.JUGADA, { a: a.n, d: d.n }, L);
      vAt = a.at("REG"); vDe = d.at("DEF");
    }
    Object.assign(this._ev, { tipo, finaliza: a.p, finalizaXY: xy(a, true) });
    this._fase = "duelo";

    const tAt = a.p.em[1];
    let ft = factorDuelo(tAt, d.tipos);
    const ef = efectividad(tAt, d.tipos);
    if (a.tiene("cinturon_experto") && ef >= 2) ft *= 2;
    vAt += ft;
    const tEs = TIPOS_ES[tAt] || tAt;

    if (d.tiene("casco_dentado")) {
      a.aguante = Math.max(0, a.aguante - CASCO_DANO);
      if (rng.random() < .25) this.objeto(m, R.OBJ_CASCO, { a: a.n, d: d.n }, L);
    }
    let gana;
    if (d.tiene("polvo_brillo") && rng.random() < POLVO_PROB) {
      this._fase = "recupera";
      this.objeto(m, R.OBJ_POLVO, { a: a.n, d: d.n }, L); d.nota += .15; return;
    }
    if (a.tiene("garra_rapida") && rng.random() < GARRA_PROB) {
      this.objeto(m, R.OBJ_GARRA, { a: a.n, d: d.n }, L); gana = true;
    } else if (rng.random() < PROB_EVASION) {
      this.stats.evasiones++; this.decir(m, R.EVASION, { a: a.n, d: d.n }, L); gana = true;
    } else {
      gana = rng.random() < log((vAt - vDe) / ESCALA_DUELO);
      if (gana) {
        this.decir(m, tipo === "centro" ? R.DUELO_AEREO_GANA : R.DUELO_GANA, { a: a.n, d: d.n }, L);
        if (ef >= 2 && rng.random() < .5) this.decir(m, R.EFICAZ, { d: d.n, a: a.n, t: tEs }, L);
      } else {
        this._fase = "recupera";
        if (ef === 0) this.decir(m, R.INMUNE, { a: a.n, d: d.n }, L);
        else {
          this.decir(m, R.DUELO_PIERDE, { d: d.n }, L);
          if (ef <= .5 && rng.random() < .5) this.decir(m, R.POCO_EFICAZ, { d: d.n, t: tEs }, L);
        }
        d.nota += .15; a.nota -= .05; return;
      }
    }
    d.nota -= .1; a.nota += .1;
    if (d.regla === "primer_golpe" && !d.forma) {
      d.forma = true; this.decir(m, R.FORMA_ON.primer_golpe, { a: d.n, f: d.nombreForma }, L);
    }
    if (rng.random() < PROB_CRITICO / 2 && !d.tocado) {
      if (d.golpeCritico()) { this.decir(m, R.CRITICO_DUELO, { d: d.n }, L); this.subir(1); }
      else this.objeto(m, R.OBJ_FOCUS, { d: d.n }, L);
    }

    // Remate
    this.stats.remates++; this.subir(1); this._previa = false; this._rematador = a; this._fase = "remate";
    const [emN, emT, emP] = a.p.em;
    const usaEmblema = a.tiene("cinta_eleccion") || rng.random() < 0.35;
    if (usaEmblema) this.decir(m, R.EMBLEMA, { a: a.n, m: emN }, L);
    else this.decir(m, R.REMATE, { a: a.n }, L);
    let q = a.at("TIR") + bonusTiro + factorDuelo(emT, g.tipos) * .5;
    if (usaEmblema) q += (emP - 80) / 8;
    if (tipo === "centro") q = q * .6 + a.at("AER") * .4;
    const critico = usaEmblema && rng.random() < PROB_CRITICO * (a.tiene("lupa") ? 1.5 : 1);
    let gol;
    if (critico) {
      this.stats.criticos++;
      if (a.tiene("lupa")) this.objeto(m, R.OBJ_LUPA, { a: a.n }, L);
      gol = true;
    } else if (rng.random() < PROB_EVASION * .75 * (g.tiene("polvo_brillo") ? 2 : 1)) {
      this.stats.evasiones++; this._fase = "atajada"; this.decir(m, R.ATAJADA_IMPOSIBLE, { g: g.n }, { ...L, tipo: "atajada" });
      this.subir(2); g.nota += .6; return;
    } else gol = rng.random() < BASE_GOL * log((q - g.at("POR")) / ESCALA_REMATE);

    if (gol) {
      this.subir(2); this._fase = "gol"; at.goles++; a.goles++; a.nota += 1.2;
      if (c !== a) { c.asist++; c.nota += .5; }
      g.nota -= .4; d.nota -= .2;
      if (critico) {
        this.stats.golesCriticos++; a.golesCriticos++;
        this.decir(m, R.GOL_CRITICO, { a: a.n, m: emN }, { ...L, tipo: "gol" });
      } else this.decir(m, R.GOL, { a: a.n, g: g.n }, { ...L, tipo: "gol" });
      if (a.p.shiny) { this.stats.golesShiny++; this.decir(m, R.GOL_SHINY, { a: a.p.n }, L); }
      if (!a.titular) { this.stats.golesSuplentes++; this.decir(m, R.ENTRA_HEROE, { a: a.n }, L); }
      this.decir(m, `${this.A.nombre} ${this.A.goles} - ${this.B.goles} ${this.B.nombre}`, {}, { tipo: "marcador" });
      de.peorDiferencia = Math.min(de.peorDiferencia, de.goles - at.goles);
    } else {
      this._fase = "atajada"; this.decir(m, R.ATAJADA, { g: g.n }, L); g.nota += .3;
    }
  }

  revisarCambios(min, eq, et, entretiempo = false) {
    if (eq.cambios >= CAMBIOS_MAX || !eq.banca.length) return false;
    const enVentana = entretiempo || (min >= CAMBIOS_DESDE && min <= CAMBIOS_HASTA);
    const cands = [];
    for (const j of eq.cancha) {
      if (j.tocado) cands.push([100, "lesion", j]);
      else if (entretiempo && j.rol !== "POR") {
        if (j.nota < NOTA_ENTRETIEMPO) cands.push([100, "rendimiento", j]);
      } else if (enVentana && j.rol !== "POR") {
        let urg = 0;
        if (j.aguante < AGUANTE_CAMBIO) urg += (AGUANTE_CAMBIO - j.aguante) * 150;
        if (j.nota < NOTA_CAMBIO) urg += (NOTA_CAMBIO - j.nota) * 25;
        if (urg > 0) cands.push([urg, j.aguante < AGUANTE_CAMBIO ? "cansancio" : "rendimiento", j]);
      }
    }
    if (!cands.length) return false;
    const [urg, motivo, sale] = cands.reduce((b, x) => (x[0] > b[0] ? x : b));
    if (motivo !== "lesion" && !entretiempo && this.rng.random() > Math.min(.6, urg / 40)) return false;
    const entra = eq.banca.reduce((b, x) => (ratingEn(x.p, sale.c, x.perfil) > ratingEn(b.p, sale.c, b.perfil) ? x : b));
    eq.banca.splice(eq.banca.indexOf(entra), 1);
    entra.c = sale.c; entra.minEntrada = min;
    if (entra.regla === "desde_banca" || entra.regla === "banco_sano") entra.forma = true;
    eq.cancha[eq.cancha.indexOf(sale)] = entra;
    eq.salieron.push(sale); eq.cambios++; this.stats.cambios++;
    const o = { nivel: 1, tipo: "cambio", lado: eq.lado };
    if (motivo === "lesion") this.decir(et, R.LESION, { d: sale.n }, o);
    this.decir(et, R.CAMBIO, { eq: eq.nombre, sale: sale.n, entra: entra.n }, { ...o, extra: { sale: sale.p, entra: entra.p } });
    this.decir(et, R.MOTIVO[motivo], { sale: sale.n }, o);
    if (entra.forma) this.decir(et, R.FORMA_ENTRA[entra.regla], { a: entra.n, f: entra.nombreForma }, o);
    return true;
  }

  objeto(m, plantilla, kw, opts = {}) { this.stats.objetos++; this.decir(m, plantilla, kw, opts); }

  jugar() {
    const rng = this.rng;
    this.decir("0", R.INICIO, { eq: this.A.nombre, rival: this.B.nombre }, { tipo: "inicio" });
    for (const j of [...this.A.cancha, ...this.B.cancha]) {
      if (j.regla === "banco_sano") {
        j.forma = true;
        this.decir("0", R.FORMA_ENTRA.banco_sano, { a: j.n, f: j.nombreForma }, { nivel: 1 });
      }
    }
    const add1 = rng.randint(1, 3), add2 = rng.randint(2, 6);
    const minutos = [];
    for (let m = 1; m < 46 + add1; m++) minutos.push(m);
    for (let m = 46; m < 91 + add2; m++) minutos.push(m);
    minutos.forEach((m, i) => {
      const et = i < 45 + add1 && m > 45 ? `45+${m - 45}` : m > 90 ? `90+${m - 90}` : String(m);
      if (i === 45 + add1) {
        this.decir(null, `${R.ENTRETIEMPO[0]} ${this.A.nombre} ${this.A.goles} - ${this.B.goles} ${this.B.nombre}.`, {}, { tipo: "entretiempo" });
        for (const j of [...this.A.cancha, ...this.B.cancha]) j.aguante = Math.min(1, j.aguante + .08);
        // en el entretiempo solo se cambia a quien está jugando muy mal
        for (const eq of [this.A, this.B]) this.revisarCambios(45, eq, "ET", true);
      }
      for (const eq of [this.A, this.B]) {
        for (const j of eq.cancha) {
          j.gastar();
          if (j.regla === "bajo_50" && !j.forma && j.aguante < UMBRAL_FORMA_CANSANCIO) {
            j.forma = true; this.decir(et, R.FORMA_ON.bajo_50, { a: j.n, f: j.nombreForma }, { nivel: 1, lado: eq.lado });
          } else if (j.regla === "banco_sano" && j.forma && j.aguante < UMBRAL_BANCO) {
            j.forma = false; this.decir(et, R.FORMA_OFF.banco_sano, { a: j.n }, { nivel: 1, lado: eq.lado });
          }
          if (j.tiene("baya_zidra") && !j.bayaUsada && j.aguante < .35) {
            j.bayaUsada = true; j.aguante = Math.min(1, j.aguante + .3);
            this.objeto(et, R.OBJ_BAYA, { a: j.n }, { nivel: 0, lado: eq.lado });
          }
        }
        this.revisarCambios(m, eq, et);
      }
      if (rng.random() < PROB_ATAQUE) {
        const mA = this.A.medio() ** EXP_POSESION, mB = this.B.medio() ** EXP_POSESION;
        const [at, de] = rng.random() < mA / (mA + mB) ? [this.A, this.B] : [this.B, this.A];
        this.llegada(et, at, de);
      } else if (rng.random() < .03) {
        const eq = rng.choice([this.A, this.B]);
        this.decir(et, R.POSESION, { eq: eq.nombre, c: this.elegir(eq.cancha, PESO_CREA).n }, { nivel: 0, lado: eq.lado });
      }
    });
    this.decir(null, `${R.FINAL[0]} ${this.A.nombre} ${this.A.goles} - ${this.B.goles} ${this.B.nombre}.`, {}, { tipo: "final" });
    if (this.eliminatoria && this.A.goles === this.B.goles) this.tandaPenales();
    return this.resumen();
  }

  tandaPenales() {
    const rng = this.rng;
    this.decir(null, R.PENALES_INICIO, {}, { tipo: "penal" });
    const pat = { A: [...this.A.cancha].filter((j) => j.rol !== "POR").sort((x, y) => y.at("TIR") - x.at("TIR")),
      B: [...this.B.cancha].filter((j) => j.rol !== "POR").sort((x, y) => y.at("TIR") - x.at("TIR")) };
    const marc = { A: 0, B: 0 };
    let ronda = 0;
    for (;;) {
      for (const [eq, riv] of [[this.A, this.B], [this.B, this.A]]) {
        const j = pat[eq.lado][ronda % pat[eq.lado].length], g = riv.portero();
        const p = Math.max(.55, Math.min(.92, .76 + (j.at("TIR") - g.at("POR")) / 150));
        if (rng.random() < p) { marc[eq.lado]++; this.decir(null, R.PENAL_GOL, { a: j.n, g: g.n }, { tipo: "penal", lado: eq.lado }); }
        else this.decir(null, R.PENAL_FALLA, { a: j.n, g: g.n }, { tipo: "penal", lado: eq.lado });
      }
      ronda++;
      const rest = Math.max(0, 5 - ronda);
      if (ronda >= 5 && marc.A !== marc.B) break;
      if (ronda < 5 && (marc.A > marc.B + rest || marc.B > marc.A + rest)) break;
    }
    this.A.penales = marc.A; this.B.penales = marc.B;
    const gan = marc.A > marc.B ? this.A.nombre : this.B.nombre;
    this.decir(null, R.PENALES_FIN, { eq: gan, pa: marc.A, pb: marc.B }, { tipo: "final" });
  }

  ganador() {
    let a = this.A.goles, b = this.B.goles;
    if (a === b && this.A.penales !== null) { a = this.A.penales; b = this.B.penales; }
    return a > b ? "A" : b > a ? "B" : null;
  }

  resumen() {
    const todos = [];
    for (const eq of [this.A, this.B]) for (const j of [...eq.cancha, ...eq.salieron]) todos.push([eq.lado, j]);
    const fig = todos.reduce((b, x) => (x[1].nota > b[1].nota ? x : b));
    return {
      goles: [this.A.goles, this.B.goles],
      penales: this.A.penales !== null ? [this.A.penales, this.B.penales] : null,
      ganador: this.ganador(),
      remontada: { A: this.A.peorDiferencia <= -1, B: this.B.peorDiferencia <= -1 },
      figura: fig, jugadores: todos, stats: this.stats,
      lineas: this.lineas, eventos: this.eventos,
    };
  }
}

export function simular(eqA, eqB, rng, opts) { return new Partido(eqA, eqB, rng, opts).jugar(); }

// Filtra el relato según el detalle elegido
export function filtrar(lineas, detalle) {
  if (detalle === "completo") return lineas;
  if (detalle === "goles") return lineas.filter((l) => l.n >= 2 && !l.prev);
  const out = [];
  let ultimo = null;
  for (const l of lineas) {
    if (l.n >= 2) { out.push(l); ultimo = null; }
    else if (l.n === 1 && !l.prev) {
      if (ultimo && ultimo.m === l.m && l.m !== null && l.tipo === "normal" && ultimo.tipo === "normal") {
        ultimo.t += " " + l.t;
      } else { const c = { ...l }; out.push(c); ultimo = c; }
    }
  }
  return out;
}
