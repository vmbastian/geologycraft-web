// Interfaz de Poké Championship. Pantallas, draft, partidos, copas y colección.
import { Azar, derivar } from "./azar.js";
import { ATRIBUTOS, ATRIB_ES, FORMACIONES, FORMAS_ES, NOMBRE_ROL, OBJETOS, PESOS, REGLAS_FORMA, TIPOS_ES,
  autoAsignar, mejorar } from "./base.js";
import * as COL from "./coleccion.js";
import { PIES, TAM_BANCA, aBanca, autoDraft, casillaArquero, colocar, draftCompleto, esFinal, libres, nombreCorto,
  nuevaOferta, nuevoEquipo, ofertasArquero, ofrecer, pie, ratingEn, revisarEvoluciones, valoracion } from "./draft.js";
import { filtrar, simular } from "./partido.js";
import * as NUBE from "./nube.js";
import { ENTRENADORES, REGIONES, infoClub, procedencia, sortearClubes, urlEntrenador } from "./equipos.js";

const app = document.getElementById("app");

// Arma un equipo de la CPU para un club de ciudad
// Los clubes con líder de gimnasio eligen mejor (más calidad) y prefieren Pokémon de su tipo.
function equipoClub(club, rng, usados, calidad = 1, opts = {}) {
  const info = infoClub(club.c);
  const emblemas = (info.e || []).map((id) => POR_ID.get(opts.soloBebes ? baseDe(id) : id)).filter(Boolean);
  const cal = info.l ? Math.max(2, calidad + 1) : calidad;
  const eq = autoDraft(POOL, club.n, rng.choice(Object.keys(FORMACIONES)), rng, usados, cal,
    { ...opts, emblemas, tipoPref: info.l ? info.l.t : null });
  eq.ciudad = club.c; eq.region = club.r;
  if (info.l) { eq.entrenador = info.l.s; eq.dt = info.l.n; eq.lider = info.l; }
  return eq;
}
// Primera etapa evolutiva de un Pokémon (para la Liga Bebé)
let PREVIA = new Map();
function baseDe(id) { let x = id; while (PREVIA.has(x)) x = PREVIA.get(x); return x; }
// Tu entrenador
function miEntrenador(eq) {
  const [s, n] = ENTRENADORES.find(([k]) => k === CONFIG.entrenador) || ENTRENADORES[0];
  eq.entrenador = s; eq.dt = n;
  return eq;
}
const SILUETA = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'><circle cx='40' cy='24' r='14' fill='%23889'/><path d='M14 76c2-22 14-32 26-32s24 10 26 32z' fill='%23889'/></svg>`).replace(/%2523/g, "%23").replace(/'/g, "%27");
const imgEntrenador = (s, extra = "") => `<img src="${urlEntrenador(s)}" alt="" ${extra} onerror="this.onerror=null;this.src='${SILUETA}'">`;
let POOL = [], POR_ID = new Map(), ESTILOS = [];
let enJuego = false;   // para avisar antes de abandonar una partida

// ---------- Configuración ----------
const CONFIG = Object.assign({ estilo: "showdown", velocidad: 1, detalle: "completo" },
  (() => { try { return JSON.parse(localStorage.getItem("p11_config")) || {}; } catch (e) { return {}; } })());
const guardarConfig = () => { try { localStorage.setItem("p11_config", JSON.stringify(CONFIG)); } catch (e) { /* nada */ } };

// ---------- Sprites ----------
const BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/";
const RUTAS = {
  showdown: ["other/showdown", "gif", true, "Animado Showdown"],
  home: ["other/home", "png", true, "3D Pokémon HOME"],
  arte: ["other/official-artwork", "png", true, "Arte oficial"],
  animado_bw: ["versions/generation-v/black-white/animated", "gif", true, "Animado Negro/Blanco"],
  pixel_bw: ["versions/generation-v/black-white", "png", true, "Pixel Negro/Blanco"],
  "3d_usum": ["versions/generation-vii/ultra-sun-ultra-moon", "gif", true, "3DS Ultrasol/Ultraluna"],
  "3d_xy": ["versions/generation-vi/x-y", "png", true, "3DS X/Y"],
  pixel_platino: ["versions/generation-iv/platinum", "png", true, "DS Platino"],
  pixel_hgss: ["versions/generation-iv/heartgold-soulsilver", "png", true, "DS HeartGold/SoulSilver"],
  pixel_esmeralda: ["versions/generation-iii/emerald", "png", true, "GBA Esmeralda"],
  pixel_rojofuego: ["versions/generation-iii/firered-leafgreen", "png", true, "GBA Rojo Fuego"],
  pixel_cristal: ["versions/generation-ii/crystal", "png", true, "GBC Cristal"],
  pixel_amarillo: ["versions/generation-i/yellow", "png", false, "GBC Amarillo"],
  pixel_gb: ["versions/generation-i/red-blue", "png", false, "Game Boy Rojo/Azul"],
  dream_world: ["other/dream-world", "svg", false, "Dream World"],
};
function urlSprite(p, estilo = CONFIG.estilo) {
  const tiene = (e) => p.sp.includes(ESTILOS.indexOf(e));
  let e = estilo;
  if (!tiene(e)) e = ["showdown", "home", "arte"].find(tiene) || "arte";
  const [dir, ext, shiny] = RUTAS[e];
  return `${BASE}${dir}/${p.shiny && shiny ? "shiny/" : ""}${p.id}.${ext}`;
}
const respaldo = (p) => `${BASE}other/official-artwork/${p.shiny ? "shiny/" : ""}${p.id}.png`;
function img(p, extra = "", estilo) {
  return `<img src="${urlSprite(p, estilo)}" alt="${esc(p.n)}" loading="lazy" ${extra}
    onerror="if(!this.dataset.r){this.dataset.r=1;this.src='${respaldo(p)}'}">`;
}

// ---------- Utilidades ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const $ = (sel, raiz = app) => raiz.querySelector(sel);
const $$ = (sel, raiz = app) => [...raiz.querySelectorAll(sel)];
function pantalla(html) { app.innerHTML = html; window.scrollTo({ top: 0 }); }

const COLOR_TIPO = { normal: "#9a9a7c", fire: "#e8742c", water: "#4a86e0", electric: "#e3b20c", grass: "#4aa43c",
  ice: "#5cbfc0", fighting: "#b83a2e", poison: "#9a44a0", ground: "#c49a4a", flying: "#8a8ee8", psychic: "#e8507a",
  bug: "#93a81e", rock: "#a8923a", ghost: "#6a52a0", dragon: "#6236e8", dark: "#5c4a3e", steel: "#8f8fb0", fairy: "#d77fb3" };
const tipoHTML = (t) => `<span class="tipo" style="background:${COLOR_TIPO[t] || "#888"}">${TIPOS_ES[t] || t}</span>`;
const colorAt = (v) => (v >= 85 ? "#1e9e4a" : v >= 70 ? "#7cb342" : v >= 55 ? "#e0a800" : "#d9534f");

function fichaHTML(p, { botones = "", nota = "" } = {}) {
  const chips = [];
  if (p.shiny) chips.push(`<span class="chip shiny">✦ Shiny</span>`);
  if (p.leg) chips.push(`<span class="chip leg">Legendario</span>`);
  if (!esFinal(p)) chips.push(`<span class="chip cant">Canterano · evoluciona a ${(p.evo || []).map((i) => esc(POR_ID.get(i)?.n || "?")).join(" o ")}</span>`);
  chips.push(`<span class="chip">${PIES[pie(p)]}</span>`);
  if (p.entrenado) chips.push(`<span class="chip">Entrenado ${"+".repeat(p.entrenado)}</span>`);
  const attrs = ATRIBUTOS.map((k) => `<div class="at" title="${ATRIB_ES[k]}"><b>${k}</b><div class="barra"><i style="width:${p.a[k]}%;background:${colorAt(p.a[k])}"></i></div><span>${p.a[k]}</span></div>`).join("");
  let forma = "";
  if (p.alt) {
    const cambios = ["RIT", "TIR", "PAS", "REG", "DEF", "FIS"].filter((k) => Math.abs(p.alt.a[k] - p.a[k]) >= 5)
      .map((k) => `${k} ${p.a[k]}→${p.alt.a[k]}`).slice(0, 4).join(" · ");
    forma = `<p class="nota"><strong>${esc(p.alt.n)}</strong> ${REGLAS_FORMA[p.alt.r]}. ${cambios}</p>`;
  }
  return `<div class="ficha">
    <div class="cab">${img(p)}<div><div class="nom">${esc(p.n)}</div>
      <div class="tipos">${p.t.map(tipoHTML).join("")}</div>
      <div class="meta">${FORMAS_ES[p.f] || p.f} · ${p.h} m · ${p.w} kg</div></div></div>
    <div class="cuerpo">
      <div>${chips.join("")}</div>
      <p class="nota">Rol natural <strong>${NOMBRE_ROL[p.r[0]]}</strong> / ${NOMBRE_ROL[p.r[1]]}</p>
      <div class="attrs">${attrs}</div>
      ${p.hab ? `<p class="nota">Habilidad <strong>${esc(p.hab[0])}</strong> (${Object.entries(p.hab[1]).map(([k, v]) => `${k} ${v > 0 ? "+" : ""}${v}`).join(", ")})</p>` : ""}
      <p class="nota">Emblema <strong>${esc(p.em[0])}</strong> · ${TIPOS_ES[p.em[1]] || p.em[1]} · potencia ${p.em[2]}</p>
      ${forma}${nota}
      ${botones ? `<div class="fila" style="margin-top:10px">${botones}</div>` : ""}
    </div></div>`;
}

function canchaHTML(eq, { oferta = null, clic = false, colorBase = "var(--a)" } = {}) {
  const lineas = `<div class="l" style="left:-2px;right:-2px;top:50%;height:0"></div>
    <div class="l" style="left:calc(50% - 15%);width:30%;aspect-ratio:1;top:50%;transform:translateY(-50%);border-radius:50%"></div>
    <div class="l" style="left:22%;right:22%;bottom:-2px;height:15%"></div><div class="l" style="left:22%;right:22%;top:-2px;height:15%"></div>`;
  const slots = eq.casillas.map((c, i) => {
    const pos = `left:${c.x}%;bottom:${(8 + c.y * 0.84).toFixed(1)}%`;
    if (c.jug) {
      const r = ratingEn(c.jug.p, c, c.jug.perfil);
      const obj = c.jug.obj ? ` · ${OBJETOS[c.jug.obj].n}` : "";
      return `<div class="slot" style="${pos}" title="${esc(c.jug.p.n)}${obj}">${img(c.jug.p)}<div class="base" style="background:${colorBase}"></div>
        <span class="etq">${esc(nombreCorto(c.jug.p))}</span><span class="num">${c.etq} ${r}</span></div>`;
    }
    const puede = clic && oferta && c.rol !== "POR";
    const r = oferta ? ratingEn(oferta, c, pie(oferta)) : null;
    return `<button class="slot ${puede ? "puede" : ""}" style="${pos}" data-slot="${i}" ${puede ? "" : "disabled"}>
      <div class="hueco">${c.etq}</div>${r !== null && c.rol !== "POR" ? `<span class="num ${r >= 80 ? "alto" : ""}">${r}</span>` : ""}</button>`;
  }).join("");
  return `<div class="cancha">${lineas}${slots}</div>`;
}
const bancaHTML = (eq) => `<div class="banca">${eq.entrenador ? `<div class="dt" title="${esc(eq.dt || "")}">${imgEntrenador(eq.entrenador)}<span>DT ${esc(eq.dt || "")}</span></div>` : ""}
  <b style="font-size:14px">Banca</b>${Array.from({ length: TAM_BANCA }, (_, i) => {
  const b = eq.banca[i];
  return `<div class="s" title="${b ? esc(b.p.n) : "Libre"}">${b ? img(b.p) : ""}</div>`;
}).join("")}</div>`;

function overlay(titulo, texto, boton = "Estoy listo") {
  return new Promise((res) => {
    const o = document.createElement("div");
    o.className = "overlay";
    o.innerHTML = `<h2>${titulo}</h2><p style="max-width:420px;opacity:.85">${texto}</p><button class="btn acento">${boton}</button>`;
    document.body.appendChild(o);
    o.querySelector("button").onclick = () => { o.remove(); res(); };
  });
}

// ---------- Armar equipo ----------
function armarEquipo(titulo, nombreDefecto = "Deportes Maule") {
  return new Promise((res) => {
    let form = "4-3-3";
    const render = () => {
      pantalla(`<h2>${titulo}</h2>
        <div class="carta" style="max-width:640px">
          <label for="nom">Nombre del equipo</label><input type="text" id="nom" maxlength="22" value="${esc(nombreDefecto)}">
          <label style="margin-top:14px">Formación</label>
          <div class="form-grid">${Object.keys(FORMACIONES).map((f) => `<button class="form-btn ${f === form ? "on" : ""}" data-f="${f}">${f}</button>`).join("")}</div>
          <div style="margin-top:16px">${canchaHTML(nuevoEquipo("", form))}</div>
          <div class="fila" style="margin-top:14px"><button class="btn acento" id="ok">Empezar el draft</button></div>
        </div>`);
      $$("[data-f]").forEach((b) => (b.onclick = () => { nombreDefecto = $("#nom").value; form = b.dataset.f; render(); }));
      $("#ok").onclick = () => res({ nombre: ($("#nom").value.trim() || "Deportes Maule").slice(0, 22), formacion: form });
    };
    render();
  });
}

// ---------- Draft ----------
// Una elección del draft (arquero, titular o suplente). Devuelve una promesa que se cumple al elegir.
function turnoDraft(eq, usados, rngDe, encabezado = "") {
  return new Promise((resolver) => {
    const iArq = casillaArquero(eq);
    if (iArq >= 0 && !eq.casillas[iArq].jug) {
      const cands = ofertasArquero(POOL, eq, usados, rngDe);
      pantalla(`${encabezado}<h2>Elige tu arquero</h2><p class="sub">Tres candidatos. El número es lo que rinde en el arco.</p>
        <div class="arqueros">${cands.map((p, k) => fichaHTML(p, {
          nota: `<p class="nota">En el arco rinde <strong>${ratingEn(p, eq.casillas[iArq], pie(p))}</strong></p>`,
          botones: `<button class="btn acento" data-k="${k}">Al arco</button>` })).join("")}</div>`);
      $$("[data-k]").forEach((b) => (b.onclick = () => {
        const p = cands[+b.dataset.k]; colocar(eq, iArq, p); usados.add(p.id); resolver();
      }));
      return;
    }
    let oferta = nuevaOferta(POOL, eq, usados, rngDe);
    const render = () => {
      const titular = libres(eq).length > 0;
      const botones = titular
        ? `${eq.banca.length < TAM_BANCA ? `<button class="btn sec" id="banca">A la banca (${eq.banca.length}/${TAM_BANCA})</button>` : ""}
           <button class="btn sec" id="cambiar" ${eq.rerolls > 0 ? "" : "disabled"}>Cambiar (${eq.rerolls})</button>`
        : `<button class="btn acento" id="banca">Agregar a la banca</button>`;
      const instr = titular ? "Toca una casilla de la cancha para ponerlo ahí. El número de cada casilla es lo que rendiría en ese puesto."
        : `Ahora la banca. Suplente ${eq.banca.length + 1} de ${TAM_BANCA}.`;
      pantalla(`${encabezado}<div class="draft"><div>${canchaHTML(eq, { oferta, clic: titular })}${bancaHTML(eq)}</div>
        <div><h2>${esc(eq.nombre)}</h2><p class="sub">${instr}</p>${fichaHTML(oferta, { botones })}</div></div>`);
      $$("[data-slot]").forEach((b) => (b.onclick = () => { colocar(eq, +b.dataset.slot, oferta); usados.add(oferta.id); resolver(); }));
      const bb = $("#banca");
      if (bb) bb.onclick = () => { aBanca(eq, oferta); usados.add(oferta.id); resolver(); };
      const bc = $("#cambiar");
      if (bc) bc.onclick = () => { if (eq.rerolls > 0) { eq.rerolls--; oferta = nuevaOferta(POOL, eq, usados, rngDe); render(); } };
    };
    render();
  });
}

async function draftCompletoUI(eq, usados, rngDe, encabezado) {
  while (!draftCompleto(eq)) await turnoDraft(eq, usados, rngDe, encabezado);
}

// ---------- Objetos ----------
function asignarObjetos(eq, inventario, titulo = "Reparte tus objetos") {
  return new Promise((res) => {
    const render = () => {
      const usadosObj = new Map(eq.casillas.filter((c) => c.jug.obj).map((c) => [c.jug.obj, c]));
      pantalla(`<h2>${titulo}</h2><p class="sub">Un objeto por jugador. Cada objeto se puede usar una vez.</p>
        <div class="carta"><div class="lista-j">${eq.casillas.map((c, i) => `<div class="it">${img(c.jug.p)}
          <div><b>${c.etq}</b> ${esc(nombreCorto(c.jug.p))}<div class="nota">${c.jug.obj ? esc(OBJETOS[c.jug.obj].efecto) : ""}</div></div>
          <select data-i="${i}" aria-label="Objeto de ${esc(c.jug.p.n)}"><option value="">Sin objeto</option>
          ${inventario.map((o) => `<option value="${o}" ${c.jug.obj === o ? "selected" : ""}>${OBJETOS[o].n}${usadosObj.has(o) && usadosObj.get(o) !== c ? " (en uso)" : ""}</option>`).join("")}</select></div>`).join("")}</div>
        <div class="fila" style="margin-top:14px"><button class="btn acento" id="ok">Listo</button></div></div>`);
      $$("select[data-i]").forEach((s) => (s.onchange = () => {
        const c = eq.casillas[+s.dataset.i];
        for (const o of eq.casillas) if (o !== c && o.jug.obj === s.value && s.value) o.jug.obj = null;
        c.jug.obj = s.value || null;
        render();
      }));
      $("#ok").onclick = () => res();
    };
    render();
  });
}

// ---------- Previa y partido ----------
function prePartido(A, B, { titulo = "Previa del partido", boton = "Jugar el partido", extra = "", onObjetos = null } = {}) {
  return new Promise((res) => {
    const vA = valoracion(A), vB = valoracion(B);
    pantalla(`<h2>${titulo}</h2>${extra}
      <div class="vs"><div><h3 class="marca-a">${esc(A.nombre)} · ${A.formacion} · rating ${vA.TOTAL}</h3><p class="sub">${A.ciudad ? procedencia(A) : "Tu club"}</p>${canchaHTML(A)}${bancaHTML(A)}</div>
      <div><h3 class="marca-a" style="border-color:var(--b)">${esc(B.nombre)} · ${B.formacion} · rating ${vB.TOTAL}</h3><p class="sub">${B.ciudad ? procedencia(B) : "Tu club"}${B.lider ? ` · <span class="chip leg">Club de gimnasio · DT ${esc(B.lider.n)}, tipo ${TIPOS_ES[B.lider.t]}</span>` : ""}</p>${canchaHTML(B, { colorBase: "var(--b)" })}${bancaHTML(B)}</div></div>
      <div class="fila" style="margin-top:16px">${onObjetos ? `<button class="btn sec" id="obj">Ordenar objetos</button>` : ""}<button class="btn acento" id="ok">${boton}</button></div>`);
    $("#ok").onclick = () => res();
    if (onObjetos) $("#obj").onclick = async () => { await onObjetos(); res(await prePartido(A, B, { titulo, boton, extra, onObjetos })); };
  });
}

const minutoNum = (m) => (m ? m.split("+").reduce((s, x) => s + +x, 0) : null);

// Posición en la mini cancha. A ataca hacia la derecha y B hacia la izquierda.
const posMini = (lado, c) => (lado === "A" ? [4 + c.y * 0.72, 9 + c.x * 0.82] : [96 - c.y * 0.72, 91 - c.x * 0.82]);

function miniCancha(A, B) {
  const jug = (eq, lado) => eq.casillas.map((c, i) => {
    const [x, y] = posMini(lado, c);
    return `<div class="mj ${lado}" data-l="${lado}" data-i="${i}" style="left:${x}%;top:${y}%" data-x="${x}" data-y="${y}">
      ${img(c.jug.p)}<div class="sb" style="background:var(--${lado.toLowerCase()})"></div></div>`;
  }).join("");
  return `<div class="mini" id="mini">
    <div class="l" style="left:50%;top:-2px;bottom:-2px;width:0"></div>
    <div class="l" style="left:50%;top:50%;width:18%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%"></div>
    <div class="l" style="left:-2px;top:22%;bottom:22%;width:13%"></div><div class="l" style="right:-2px;top:22%;bottom:22%;width:13%"></div>
    <div class="arco" style="left:0"></div><div class="arco" style="right:0"></div>
    ${jug(A, "A")}${jug(B, "B")}<div class="bal" id="bal" style="left:50%;top:50%"></div></div>`;
}

// Mueve la mini cancha según la línea del relato que se está leyendo
function animador(res, A, B) {
  const mini = $("#mini"), bal = $("#bal");
  const mapa = new Map();
  for (const [eq, lado] of [[A, "A"], [B, "B"]]) {
    eq.casillas.forEach((c, i) => mapa.set(c.jug.p, mini.querySelector(`.mj[data-l="${lado}"][data-i="${i}"]`)));
  }
  let evActual = null;
  const pos = (el) => [+el.dataset.x, +el.dataset.y];
  const pelota = (x, y) => { bal.style.left = `${x}%`; bal.style.top = `${y}%`; };
  const reset = () => mapa.forEach((el) => { el.classList.remove("on"); el.style.left = `${el.dataset.x}%`; el.style.top = `${el.dataset.y}%`; });
  const avanzar = (el, dx) => { if (!el) return; el.classList.add("on"); el.style.left = `${Math.max(3, Math.min(97, +el.dataset.x + dx))}%`; };
  return (l) => {
    if (l.sale && l.entra) {
      const el = mapa.get(l.sale);
      if (el) {
        el.querySelector("img").src = urlSprite(l.entra);
        mapa.delete(l.sale); mapa.set(l.entra, el);
        el.classList.remove("cambio"); void el.offsetWidth; el.classList.add("cambio");
      }
      return;
    }
    if (l.tipo === "inicio" || l.tipo === "entretiempo") { reset(); pelota(50, 50); evActual = null; return; }
    if (l.ev === null || l.ev === undefined) return;
    const ev = res.eventos[l.ev];
    const dir = ev.equipo === "A" ? 1 : -1;
    if (evActual !== l.ev) { reset(); evActual = l.ev; }
    const crea = mapa.get(ev.crea), fin = mapa.get(ev.finaliza), def = mapa.get(ev.defiende), arq = mapa.get(ev.arquero);
    if (l.f === "crea" && crea) { avanzar(crea, 4 * dir); pelota(...pos(crea)); }
    else if (l.f === "duelo" && fin) { avanzar(fin, 8 * dir); if (def) def.classList.add("on"); const [x, y] = pos(fin); pelota(x + 8 * dir, y); }
    else if (l.f === "recupera" && def) { def.classList.add("on"); pelota(...pos(def)); }
    else if (l.f === "remate" && fin) { avanzar(fin, 12 * dir); const [, y] = pos(fin); pelota(dir > 0 ? 88 : 12, (y + 50) / 2); }
    else if (l.f === "gol") {
      pelota(dir > 0 ? 99 : 1, 50);
      if (l.tipo === "gol") { const f = document.createElement("div"); f.className = "flash"; f.textContent = "¡GOL!"; mini.appendChild(f); setTimeout(() => f.remove(), 1700); }
    } else if (l.f === "atajada" && arq) { arq.classList.add("on"); pelota(...pos(arq)); }
  };
}

async function verPartido(res, A, B, { titulo = "", lado = "A", extraFinal = "" } = {}) {
  const lineas = filtrar(res.lineas, CONFIG.detalle);
  pantalla(`${titulo ? `<h3>${titulo}</h3>` : ""}
    <div class="tablero"><div class="marcador"><div class="eq marca-a">${esc(A.nombre)}</div>
      <div><div class="res" id="res">0 - 0</div><div class="reloj" id="reloj">0'</div></div>
      <div class="eq b marca-b">${esc(B.nombre)}</div></div>${miniCancha(A, B)}</div>
    <div class="controles">${[1, 2, 4].map((v) => `<button class="btn sec ${CONFIG.velocidad === v ? "on" : ""}" data-v="${v}">x${v}</button>`).join("")}
      <button class="btn sec" id="saltar">Saltar al final</button>
      <button class="btn sec ver-cancha" id="vercancha">${CONFIG.sinCancha ? "Mostrar cancha" : "Ocultar cancha"}</button></div>
    <div class="relato" id="relato"></div><div id="fin"></div>`);
  if (CONFIG.sinCancha) $("#mini").classList.add("oculta");
  $("#vercancha").onclick = () => {
    CONFIG.sinCancha = !CONFIG.sinCancha; guardarConfig();
    $("#mini").classList.toggle("oculta", CONFIG.sinCancha);
    $("#vercancha").textContent = CONFIG.sinCancha ? "Mostrar cancha" : "Ocultar cancha";
  };
  const animar = animador(res, A, B);
  const ctl = { saltar: false };
  $$("[data-v]").forEach((b) => (b.onclick = () => { CONFIG.velocidad = +b.dataset.v; guardarConfig(); $$("[data-v]").forEach((x) => x.classList.toggle("on", x === b)); }));
  $("#saltar").onclick = () => { ctl.saltar = true; };
  const cont = $("#relato"), resEl = $("#res"), reloj = $("#reloj");
  const goles = { A: 0, B: 0 };
  let relojMin = 0;
  const esperar = async (seg) => {
    let t = seg * 1000;
    while (t > 0 && !ctl.saltar) { await dormir(Math.min(60, t)); t -= 60 * CONFIG.velocidad; }
  };
  for (const l of lineas) {
    let destino = minutoNum(l.m);
    if (l.tipo === "entretiempo") destino = 45;
    if (l.tipo === "final") destino = 90;
    if (destino !== null) while (relojMin < destino) { relojMin++; reloj.textContent = `${relojMin}'`; await esperar(0.15); }
    if (l.tipo === "gol") { await esperar(1.2); goles[l.lado]++; resEl.textContent = `${goles.A} - ${goles.B}`; }
    const d = document.createElement("div");
    const clase = l.tipo === "marcador" ? "marcador-l" : l.tipo;
    d.className = `lin ${l.lado || ""} ${clase}`;
    d.innerHTML = `${l.m !== null && l.tipo !== "marcador" ? `<span class="m">${l.m}'</span>` : ""}<span>${esc(l.t)}</span>`;
    cont.appendChild(d);
    if (!ctl.saltar) { animar(l); d.scrollIntoView({ block: "end", behavior: "smooth" }); }
    await esperar(0.5 + l.t.length / 40);
  }
  resEl.textContent = `${res.goles[0]} - ${res.goles[1]}` + (res.penales ? ` (${res.penales[0]}-${res.penales[1]} p)` : "");
  reloj.textContent = "Final";
  $$(".controles [data-v], #saltar").forEach((b) => b.remove());
  const [ladoFig, fig] = res.figura;
  const tabla = (L) => `<table class="notas">${res.jugadores.filter(([x]) => x === L).map(([, j]) =>
    `<tr><td>${img(j.p)}</td><td>${j.c.etq} ${esc(nombreCorto(j.p))}${j.titular ? "" : " <small>(entró)</small>"}</td>
    <td>${"⚽".repeat(j.goles)}${j.asist ? ` <small>${j.asist} asist.</small>` : ""}</td><td class="nota-n">${Math.max(1, Math.min(10, j.nota)).toFixed(1)}</td></tr>`).join("")}</table>`;
  return new Promise((ok) => {
    $("#fin").innerHTML = `<div class="carta" style="margin-top:14px">
      <div class="fila">${img(fig.p, 'style="width:90px;height:90px;object-fit:contain;image-rendering:pixelated"')}
      <div><h3 style="margin:0">Figura del partido</h3><b>${esc(fig.n)}</b> (${esc(ladoFig === "A" ? A.nombre : B.nombre)}) · nota ${Math.min(10, fig.nota).toFixed(1)}</div></div>
      ${extraFinal}
      <div class="vs" style="margin-top:12px"><div><h3 class="marca-a">${esc(A.nombre)}</h3>${tabla("A")}</div>
      <div><h3 class="marca-a" style="border-color:var(--b)">${esc(B.nombre)}</h3>${tabla("B")}</div></div>
      <div class="fila" style="margin-top:14px"><button class="btn acento" id="seguir">Continuar</button></div></div>`;
    $("#fin").scrollIntoView({ behavior: "smooth" });
    $("#seguir").onclick = () => ok();
  });
}

const insigniasHTML = (nuevas) => nuevas.map((k) => `<div class="aviso">★ Nueva insignia. ${COL.INSIGNIAS[k][0]}. ${COL.INSIGNIAS[k][1]}</div>`).join("");

// ---------- Amistoso ----------
async function amistoso() {
  const rng = new Azar();
  const { nombre, formacion } = await armarEquipo("Amistoso contra la CPU");
  const eq = miEntrenador(nuevoEquipo(nombre, formacion));
  const usados = new Set();
  await draftCompletoUI(eq, usados, () => rng);
  const cpu = equipoClub(sortearClubes(rng, 1)[0], rng, usados);
  await prePartido(eq, cpu);
  const res = simular(eq, cpu, rng);
  const col = COL.cargar();
  const nuevas = [...COL.registrarEquipo(col, eq), ...COL.registrarPartido(col, res, "A")];
  COL.guardar(col);
  await verPartido(res, eq, cpu, { extraFinal: insigniasHTML(nuevas) });
  inicio();
}

// ---------- Copa roguelike ----------
const RONDAS = [["Primera ronda", 1, 0], ["Octavos de final", 1, 2], ["Cuartos de final", 2, 4], ["Semifinal", 2, 6], ["Final", 3, 9]];
const ENTRENO = 3;

function opcionesRecompensa(rng, inventario) {
  const sinUsar = Object.keys(OBJETOS).filter((o) => !inventario.includes(o));
  const tipos = rng.shuffle(["entreno", "fichaje", "objeto", "objeto"]);
  const ops = [];
  for (const t of tipos) {
    if (ops.length === 3) break;
    if (t === "objeto") { if (!sinUsar.length) continue; const o = rng.choice(sinUsar); sinUsar.splice(sinUsar.indexOf(o), 1); ops.push(["objeto", o]); }
    else ops.push([t, null]);
  }
  return ops;
}
const textoRec = ([t, o]) => t === "objeto" ? [`Objeto · ${OBJETOS[o].n}`, OBJETOS[o].efecto]
  : t === "entreno" ? ["Entrenamiento", `+${ENTRENO} en los dos atributos clave del puesto de un jugador.`]
    : ["Fichaje", "Te ofrecen un Pokémon nuevo para reemplazar a alguien."];

function elegirJugador(eq, titulo, { banca = false, extra = "", cancelar = "" } = {}) {
  return new Promise((res) => {
    const lista = [...eq.casillas.map((c) => [c, c.jug]), ...(banca ? eq.banca.map((b) => [null, b]) : [])];
    pantalla(`<h2>${titulo}</h2>${extra}<div class="lista-j">${lista.map(([c, j], i) =>
      `<button class="it" data-i="${i}">${img(j.p)}<span><b>${c ? c.etq : "SUP"}</b> ${esc(nombreCorto(j.p))}</span>
      <span class="nota-n">${c ? ratingEn(j.p, c, j.perfil) : ""}</span></button>`).join("")}</div>
      ${cancelar ? `<div class="fila" style="margin-top:12px"><button class="btn sec" id="cancelar">${cancelar}</button></div>` : ""}`);
    $$("[data-i]").forEach((b) => (b.onclick = () => res(lista[+b.dataset.i])));
    if (cancelar) $("#cancelar").onclick = () => res(null);
  });
}

async function aplicarRecompensa(rec, eq, inventario, usados, rng) {
  const [t, o] = rec;
  if (t === "objeto") { inventario.push(o); await asignarObjetos(eq, inventario, `Ganaste ${OBJETOS[o].n}. Reparte tus objetos`); }
  else if (t === "entreno") {
    const [c, j] = await elegirJugador(eq, "Entrenamiento", { extra: `<p class="sub">El jugador que elijas suma +${ENTRENO} en los dos atributos clave de su puesto.</p>` });
    const claves = Object.entries(PESOS[c.rol]).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k]) => k);
    j.p = mejorar(j.p, ENTRENO, claves);
  } else {
    const p = ofrecer(POOL, { casillas: [], banca: [] }, usados, rng);
    const sel = await elegirJugador(eq, "Fichaje", { banca: true, cancelar: "No fichar",
      extra: `<p class="sub">Llega este Pokémon al club. Elige a quién reemplaza.</p><div style="max-width:520px;margin-bottom:12px">${fichaHTML(p)}</div>` });
    if (sel) { usados.add(p.id); sel[1].p = p; sel[1].perfil = pie(p); }
  }
}

async function copa(delDia = false) {
  const rng = new Azar();
  const fecha = new Date().toISOString().slice(0, 10);
  const semilla = `copa-del-dia-${fecha}`;
  const { nombre, formacion } = await armarEquipo(delDia ? `Copa del día · ${fecha}` : "Copa roguelike");
  const eq = miEntrenador(nuevoEquipo(nombre, formacion));
  eq.canteranos = true;
  const usados = new Set();
  const rngDe = delDia ? (e) => derivar(semilla, "oferta", e.nOferta, e.banca.length, libres(e).map((i) => e.casillas[i].rol).join()) : () => rng;
  await draftCompletoUI(eq, usados, rngDe);
  const inventario = [];
  const rivales = sortearClubes(delDia ? derivar(semilla, "nombres") : rng, RONDAS.length);
  const col = COL.cargar();
  let huboPenales = false, rondaFinal = 0, difTotal = 0;
  for (let n = 1; n <= RONDAS.length; n++) {
    const [ronda, calidad, nObj] = RONDAS[n - 1];
    const nuevas = COL.registrarEquipo(col, eq);
    const rr = delDia ? derivar(semilla, "rival", n) : rng;
    const rival = equipoClub(rivales[n - 1], rr, delDia ? new Set() : new Set(usados), calidad);
    autoAsignar(rival, rr.sample(Object.keys(OBJETOS), nObj));
    await prePartido(eq, rival, { titulo: `${ronda} · Copa${delDia ? " del día" : ""}`, extra: insigniasHTML(nuevas),
      onObjetos: inventario.length ? () => asignarObjetos(eq, inventario) : null });
    const res = simular(eq, rival, delDia ? derivar(semilla, "partido", n) : rng, { eliminatoria: true });
    if (res.penales) huboPenales = true;
    rondaFinal = n + (res.ganador === "A" && n === RONDAS.length ? 1 : 0);
    difTotal += res.goles[0] - res.goles[1];
    const evos = revisarEvoluciones(POR_ID, eq, res, delDia ? derivar(semilla, "evo", n) : rng);
    const nuevas2 = COL.registrarPartido(col, res, "A");
    if (evos.length) COL.dar(col, "evolucion", nuevas2);
    col.mejorCopa = Math.max(col.mejorCopa, n);
    const gane = res.ganador === "A";
    let extra = evos.map((e) => `<div class="aviso">${img(e.despues, 'style="width:48px;height:48px;vertical-align:middle"')} ${esc(e.texto)}</div>`).join("") + insigniasHTML(nuevas2);
    if (gane && n === RONDAS.length) {
      col.copas++;
      const nv = [];
      COL.dar(col, "campeon", nv);
      if (!huboPenales) COL.dar(col, "copa_perfecta", nv);
      extra += `<div class="aviso">🏆 ¡${esc(eq.nombre)} es campeón de la Copa!</div>` + insigniasHTML(nv);
    } else if (!gane) extra += `<div class="aviso">Eliminados en ${ronda.toLowerCase()}. Se acabó la copa.</div>`;
    COL.guardar(col);
    await verPartido(res, eq, rival, { titulo: ronda, extraFinal: extra });
    if (!gane || n === RONDAS.length) break;
    const r2 = delDia ? derivar(semilla, "recompensa", n) : rng;
    const ops = opcionesRecompensa(r2, inventario);
    const elegida = await new Promise((ok) => {
      pantalla(`<h2>¡Pasaste de ronda!</h2><p class="sub">Elige tu recompensa.</p><div class="recompensas">${ops.map((o, i) => {
        const [t, d] = textoRec(o); return `<button class="recompensa" data-i="${i}"><b>${t}</b>${d}</button>`;
      }).join("")}</div>`);
      $$("[data-i]").forEach((b) => (b.onclick = () => ok(ops[+b.dataset.i])));
    });
    await aplicarRecompensa(elegida, eq, inventario, usados, r2);
  }
  COL.guardar(col);
  if (delDia) {
    col.copasDia = col.copasDia || {};
    const oficial = !col.copasDia[fecha];
    const puntaje = Math.max(0, rondaFinal * 100 + 50 + difTotal);
    let aviso = "";
    if (oficial) {
      col.copasDia[fecha] = { puntaje, equipo: eq.nombre };
      COL.guardar(col);
      if (NUBE.usuario()) {
        try {
          const ok = await NUBE.enviarCopaDia(fecha, { equipo: eq.nombre, puntaje, ronda: Math.min(6, rondaFinal),
            dif: Math.max(-60, Math.min(60, difTotal)), campeon: rondaFinal > RONDAS.length });
          aviso = ok ? "Tu resultado quedó en el ranking de hoy." : "Ya tenías un resultado registrado hoy en tu cuenta.";
        } catch (e) { aviso = "No se pudo enviar el resultado al ranking."; }
      } else if (NUBE.nubeActiva()) aviso = "Entra con Google para que tus copas del día cuenten en el ranking.";
    } else aviso = "Este intento fue de práctica. El oficial de hoy ya estaba registrado.";
    await rankingDia(`<div class="aviso">Puntaje ${puntaje}. ${aviso}</div>`);
    return;
  }
  inicio();
}

async function rankingDia(extra = "") {
  const fecha = new Date().toISOString().slice(0, 10);
  pantalla(`<h2>Ranking de la Copa del día · ${fecha}</h2>${extra}<div class="carta" id="rk"><p class="sub">Cargando...</p></div>
    <div class="fila" style="margin-top:14px"><button class="btn acento" id="volver">Volver al inicio</button></div>`);
  $("#volver").onclick = inicio;
  if (!NUBE.nubeActiva()) { $("#rk").innerHTML = `<p class="sub">El ranking estará disponible cuando conectemos las cuentas.</p>`; return; }
  try {
    const filas = await NUBE.rankingCopaDia(fecha);
    const yo = NUBE.usuario()?.uid;
    $("#rk").innerHTML = filas.length ? `<table class="ranking" style="width:100%;border-collapse:collapse">${filas.map((r, i) =>
      `<tr style="${r.uid === yo ? "background:#fff6cc;font-weight:600" : ""}"><td>${i + 1}</td><td>${r.foto ? `<img src="${esc(r.foto)}" alt="" referrerpolicy="no-referrer">` : ""}</td>
       <td>${esc(r.nombre)}<br><small style="color:var(--suave)">${esc(r.equipo)}</small></td>
       <td>${r.campeon ? "🏆" : `Ronda ${r.ronda}`}</td><td>${r.dif > 0 ? "+" : ""}${r.dif}</td><td class="nota-n">${r.puntaje}</td></tr>`).join("")}</table>`
      : `<p class="sub">Todavía nadie juega la copa de hoy. ¡Sé el primero!</p>`;
  } catch (e) { $("#rk").innerHTML = `<p class="sub">No se pudo cargar el ranking.</p>`; }
}

// ---------- Liga Bebé ----------
// Todos contra todos, ida y vuelta. Con un número impar de equipos, uno descansa cada fecha.
function fixtureIdaVuelta(n) {
  const ids = [...Array(n).keys()];
  if (n % 2) ids.push(-1);
  const m = ids.length, rondas = [];
  let arr = [...ids];
  for (let r = 0; r < m - 1; r++) {
    const ps = [];
    for (let i = 0; i < m / 2; i++) {
      const a = arr[i], b = arr[m - 1 - i];
      if (a !== -1 && b !== -1) ps.push(r % 2 ? [b, a] : [a, b]);
    }
    rondas.push(ps);
    arr = [arr[0], arr[m - 1], ...arr.slice(1, m - 1)];
  }
  return [...rondas, ...rondas.map((ps) => ps.map(([a, b]) => [b, a]))];
}

function tablaLigaHTML(equipos, tabla) {
  const orden = equipos.map((e, i) => i).sort((x, y) => tabla[y].pts - tabla[x].pts
    || (tabla[y].gf - tabla[y].gc) - (tabla[x].gf - tabla[x].gc) || tabla[y].gf - tabla[x].gf);
  return `<table class="notas tabla-liga"><tr><td>#</td><td>Equipo</td><td>PJ</td><td>G</td><td>E</td><td>P</td><td>DG</td><td><b>Pts</b></td></tr>
    ${orden.map((i, k) => { const t = tabla[i], dg = t.gf - t.gc;
      return `<tr class="${i === 0 ? "mio" : ""}"><td>${k + 1}</td><td>${esc(equipos[i].nombre)}${equipos[i].ciudad ? `<br><small style="color:var(--suave)">${equipos[i].ciudad}</small>` : ""}</td><td>${t.pj}</td><td>${t.g}</td><td>${t.e}</td><td>${t.p}</td><td>${dg > 0 ? "+" : ""}${dg}</td><td class="nota-n">${t.pts}</td></tr>`; }).join("")}</table>`;
}

async function ligaBebe() {
  const rng = new Azar();
  const { nombre, formacion } = await armarEquipo("Liga Bebé");
  const eq = miEntrenador(nuevoEquipo(nombre, formacion));
  eq.soloBebes = true;
  const usados = new Set();
  await draftCompletoUI(eq, usados, () => rng,
    `<div class="aviso">Liga Bebé. Solo salen Pokémon en su primera etapa. Evolucionan durante la liga si sacan nota 7 o cuando suman 3 partidos.</div>`);
  const region = rng.choice(REGIONES);
  eq.ligaRegion = region;
  const equipos = [eq, ...sortearClubes(rng, 4, region).map((c) => equipoClub(c, rng, usados, 1, { soloBebes: true }))];
  const tabla = equipos.map(() => ({ pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, pts: 0 }));
  const fechas = fixtureIdaVuelta(equipos.length);
  const col = COL.cargar();
  COL.registrarEquipo(col, eq); COL.guardar(col);
  const anotar = (i, gf, gc) => {
    const t = tabla[i]; t.pj++; t.gf += gf; t.gc += gc;
    if (gf > gc) { t.g++; t.pts += 3; } else if (gf === gc) { t.e++; t.pts += 1; } else t.p++;
  };
  for (let f = 0; f < fechas.length; f++) {
    const partidos = fechas[f];
    const mio = partidos.find(([a, b]) => a === 0 || b === 0);
    await new Promise((ok) => {
      pantalla(`<h2>Liga Bebé de ${region} · fecha ${f + 1} de ${fechas.length}</h2>
        <div class="vs"><div class="carta">${tablaLigaHTML(equipos, tabla)}</div>
        <div><h3>Partidos de la fecha</h3><div class="lista-j">${partidos.map(([a, b]) => `<div class="it" style="grid-template-columns:1fr auto 1fr">
          <b>${esc(equipos[a].nombre)}</b><span>vs</span><b style="text-align:right">${esc(equipos[b].nombre)}</b></div>`).join("")}</div>
          ${mio ? "" : `<div class="aviso">Te toca fecha libre. Tus jugadores descansan.</div>`}
          <div class="fila" style="margin-top:14px"><button class="btn acento" id="ok">${mio ? "Ir a mi partido" : "Ver los resultados"}</button></div></div></div>`);
      $("#ok").onclick = ok;
    });
    const resultados = [];
    for (const [a, b] of partidos) {
      const esMio = a === 0 || b === 0;
      if (esMio) await prePartido(equipos[a], equipos[b], { titulo: `Fecha ${f + 1} · Liga Bebé` });
      const res = simular(equipos[a], equipos[b], rng);
      anotar(a, res.goles[0], res.goles[1]); anotar(b, res.goles[1], res.goles[0]);
      const evos = [...revisarEvoluciones(POR_ID, equipos[a], res, rng).map((e) => ({ ...e, eq: equipos[a] })),
        ...revisarEvoluciones(POR_ID, equipos[b], res, rng).map((e) => ({ ...e, eq: equipos[b] }))];
      resultados.push({ a, b, res, evos });
      if (esMio) {
        const lado = a === 0 ? "A" : "B";
        const nuevas = COL.registrarPartido(col, res, lado);
        const propias = evos.filter((e) => e.eq === eq);
        if (propias.length) COL.dar(col, "evolucion", nuevas);
        COL.guardar(col);
        const extra = propias.map((e) => `<div class="aviso">${img(e.despues, 'style="width:48px;height:48px;vertical-align:middle"')} ${esc(e.texto)}</div>`).join("") + insigniasHTML(nuevas);
        await verPartido(res, equipos[a], equipos[b], { titulo: `Fecha ${f + 1}`, extraFinal: extra });
      }
    }
    COL.registrarEquipo(col, eq); COL.guardar(col);
    await new Promise((ok) => {
      const evosOtros = resultados.flatMap((r) => r.evos.filter((e) => e.eq !== eq));
      pantalla(`<h2>Resultados · fecha ${f + 1}</h2>
        <div class="vs"><div><div class="lista-j">${resultados.map(({ a, b, res }) => `<div class="it" style="grid-template-columns:1fr auto 1fr">
          <b>${esc(equipos[a].nombre)}</b><span class="nota-n">${res.goles[0]} - ${res.goles[1]}</span><b style="text-align:right">${esc(equipos[b].nombre)}</b></div>`).join("")}</div>
          ${evosOtros.length ? `<h3 style="margin-top:14px">Evoluciones en otros equipos</h3>${evosOtros.map((e) => `<div class="nota">${img(e.despues, 'style="width:36px;height:36px;vertical-align:middle"')} ${esc(e.eq.nombre)}. ${esc(e.antes.n)} evolucionó a ${esc(e.despues.n)}.</div>`).join("")}` : ""}</div>
        <div class="carta">${tablaLigaHTML(equipos, tabla)}</div></div>
        <div class="fila" style="margin-top:14px"><button class="btn acento" id="ok">${f + 1 < fechas.length ? "Siguiente fecha" : "Ver la tabla final"}</button></div>`);
      $("#ok").onclick = ok;
    });
  }
  const orden = equipos.map((e, i) => i).sort((x, y) => tabla[y].pts - tabla[x].pts
    || (tabla[y].gf - tabla[y].gc) - (tabla[x].gf - tabla[x].gc) || tabla[y].gf - tabla[x].gf);
  const campeon = equipos[orden[0]];
  const nuevas = [];
  if (orden[0] === 0) COL.dar(col, "liga_bebe", nuevas);
  COL.guardar(col);
  enJuego = false;
  pantalla(`<div class="hero"><div><h1>🏆 ${esc(campeon.nombre)}</h1><p>${orden[0] === 0 ? "¡Campeón de la Liga Bebé!" : `Campeón de la Liga Bebé. Terminaste en el puesto ${orden.indexOf(0) + 1}.`}</p></div></div>
    ${insigniasHTML(nuevas)}
    <div class="vs"><div><h3>Así terminó tu equipo</h3>${canchaHTML(eq)}${bancaHTML(eq)}</div><div class="carta">${tablaLigaHTML(equipos, tabla)}</div></div>
    <div class="fila" style="margin-top:14px"><button class="btn acento" id="ok">Volver al inicio</button></div>`);
  $("#ok").onclick = inicio;
}

// ---------- Copa en vivo ----------
const VIDAS = 10;
const dano = (dif, ronda, penales) => (penales ? 1 : 1 + Math.min(3, dif)) + (ronda >= 5 ? 1 : 0) + (ronda >= 9 ? 1 : 0);

async function copaVivo() {
  const rng = new Azar();
  const conf = await new Promise((ok) => {
    let n = 2;
    const render = () => {
      pantalla(`<h2>Copa en vivo</h2><p class="sub">De 2 a 8 jugadores en este dispositivo. Todos parten con ${VIDAS} vidas y juegan todas las rondas. El que pierde baja vidas según la diferencia de goles. Gana el último que queda con vidas.</p>
        <div class="carta" style="max-width:640px"><label>Jugadores</label>
        <div class="form-grid">${[2, 3, 4, 5, 6, 7, 8].map((k) => `<button class="form-btn ${k === n ? "on" : ""}" data-n="${k}">${k}</button>`).join("")}</div>
        <div style="margin-top:12px" class="grid">${Array.from({ length: n }, (_, i) => `<div class="fila" style="flex-wrap:nowrap">
          <input type="text" id="n${i}" maxlength="22" value="Equipo ${i + 1}" aria-label="Nombre del equipo ${i + 1}">
          <select id="f${i}" style="width:120px" aria-label="Formación del equipo ${i + 1}">${Object.keys(FORMACIONES).map((f) => `<option>${f}</option>`).join("")}</select></div>`).join("")}</div>
        <div class="fila" style="margin-top:14px"><button class="btn acento" id="ok">Empezar el draft</button></div></div>`);
      $$("[data-n]").forEach((b) => (b.onclick = () => { n = +b.dataset.n; render(); }));
      $("#ok").onclick = () => ok(Array.from({ length: n }, (_, i) => ({ nombre: ($(`#n${i}`).value.trim() || `Equipo ${i + 1}`).slice(0, 22), formacion: $(`#f${i}`).value })));
    };
    render();
  });
  const jug = conf.map((c, i) => {
    const eq = nuevoEquipo(c.nombre, c.formacion); eq.canteranos = true;
    if (i === 0) miEntrenador(eq); else { const [s, n] = rng.choice(ENTRENADORES.slice(0, 20)); eq.entrenador = s; eq.dt = n; }
    return { eq, vidas: VIDAS, inv: [], dif: 0 };
  });
  const usados = new Set();
  let vuelta = 0;
  while (!jug.every((j) => draftCompleto(j.eq))) {
    vuelta++;
    const orden = vuelta % 2 ? jug : [...jug].reverse();
    for (const j of orden) {
      if (draftCompleto(j.eq)) continue;
      await overlay(`Turno de ${esc(j.eq.nombre)}`, `Draft · vuelta ${vuelta} de ${11 + TAM_BANCA}. Pásale el dispositivo y que nadie más mire.`);
      await turnoDraft(j.eq, usados, () => rng, `<p class="sub">Vuelta ${vuelta} de ${11 + TAM_BANCA} · turno de <b>${esc(j.eq.nombre)}</b></p>`);
    }
  }
  const col = COL.cargar();
  jug.forEach((j) => COL.registrarEquipo(col, j.eq));
  COL.guardar(col);
  const tabla = () => `<table class="tabla-vidas">${[...jug].sort((a, b) => b.vidas - a.vidas || b.dif - a.dif).map((j) =>
    `<tr><td><b>${esc(j.eq.nombre)}</b></td><td>${j.vidas > 0 ? `<span class="corazones">${"♥".repeat(j.vidas)}</span> ${j.vidas}` : "Eliminado"}</td><td>${j.dif > 0 ? "+" : ""}${j.dif}</td></tr>`).join("")}</table>`;
  let ultimo = new Map();
  for (let ronda = 1; ronda <= 15; ronda++) {
    let vivos = jug.filter((j) => j.vidas > 0);
    if (vivos.length <= 1) break;
    rng.shuffle(vivos);
    for (let i = 0; i + 1 < vivos.length; i += 2) {
      if (ultimo.get(vivos[i]) === vivos[i + 1] && i + 2 < vivos.length) [vivos[i + 1], vivos[i + 2]] = [vivos[i + 2], vivos[i + 1]];
    }
    const cruces = [];
    for (let i = 0; i + 1 < vivos.length; i += 2) cruces.push([vivos[i], vivos[i + 1]]);
    if (vivos.length % 2) {
      const f = equipoClub(sortearClubes(rng, 1)[0], rng, new Set(), 1 + Math.min(2, Math.floor(ronda / 3)));
      f.nombre += " (CPU)";
      autoAsignar(f, rng.sample(Object.keys(OBJETOS), Math.min(14, ronda)));
      cruces.push([vivos[vivos.length - 1], { eq: f, cpu: true }]);
    }
    await new Promise((ok) => {
      pantalla(`<h2>Ronda ${ronda}</h2><div class="carta">${tabla()}</div><h3 style="margin-top:16px">Partidos</h3>
        <div class="lista-j">${cruces.map(([a, b]) => `<div class="it" style="grid-template-columns:1fr auto 1fr"><b>${esc(a.eq.nombre)}</b><span>vs</span><b style="text-align:right">${esc(b.eq.nombre)}</b></div>`).join("")}</div>
        <div class="fila" style="margin-top:14px"><button class="btn acento" id="ok">Jugar la ronda</button></div>`);
      $("#ok").onclick = ok;
    });
    for (const [a, b] of cruces) {
      ultimo.set(a, b); ultimo.set(b, a);
      const res = simular(a.eq, b.eq, rng, { eliminatoria: true });
      const [ga, gb] = res.goles;
      const [gana, pierde] = res.ganador === "A" ? [a, b] : [b, a];
      const d = dano(Math.abs(ga - gb), ronda, !!res.penales);
      if (!a.cpu) a.dif += ga - gb;
      if (!b.cpu) b.dif += gb - ga;
      let extra = "";
      for (const [x, l] of [[a, "A"], [b, "B"]]) {
        if (x.cpu) continue;
        COL.registrarPartido(col, res, l);
        revisarEvoluciones(POR_ID, x.eq, res, rng).forEach((e) => { extra += `<div class="aviso">${esc(x.eq.nombre)} · ${esc(e.texto)}</div>`; });
      }
      if (!pierde.cpu) { pierde.vidas -= d; extra += `<div class="aviso">${esc(pierde.eq.nombre)} pierde ${d} vida${d > 1 ? "s" : ""}.</div>`; }
      COL.guardar(col);
      await verPartido(res, a.eq, b.eq, { titulo: `Ronda ${ronda}`, extraFinal: extra });
    }
    vivos = jug.filter((j) => j.vidas > 0);
    if (vivos.length <= 1) break;
    for (const j of [...vivos].sort((x, y) => x.vidas - y.vidas || x.dif - y.dif)) {
      await overlay(`Recompensa de ${esc(j.eq.nombre)}`, `Tienes ${j.vidas} vidas. Elige primero el que va peor.`);
      const ops = opcionesRecompensa(rng, j.inv);
      const el = await new Promise((ok) => {
        pantalla(`<h2>${esc(j.eq.nombre)} · recompensa</h2><div class="recompensas">${ops.map((o, i) => {
          const [t, d] = textoRec(o); return `<button class="recompensa" data-i="${i}"><b>${t}</b>${d}</button>`;
        }).join("")}</div>`);
        $$("[data-i]").forEach((b) => (b.onclick = () => ok(ops[+b.dataset.i])));
      });
      await aplicarRecompensa(el, j.eq, j.inv, usados, rng);
    }
  }
  const campeon = [...jug].sort((a, b) => b.vidas - a.vidas || b.dif - a.dif)[0];
  enJuego = false;
  pantalla(`<div class="hero"><div><h1>🏆 ${esc(campeon.eq.nombre)}</h1><p>¡Campeón de la Copa en vivo!</p></div></div>
    <div class="vs"><div>${canchaHTML(campeon.eq)}</div><div class="carta">${tabla()}</div></div>
    <div class="fila" style="margin-top:14px"><button class="btn acento" id="ok">Volver al inicio</button></div>`);
  $("#ok").onclick = inicio;
}

// ---------- Colección ----------
function coleccion() {
  const c = COL.cargar();
  const finales = POOL.length;
  pantalla(`<h2>Mi colección</h2><p class="sub">Se guarda en este navegador. No da ventaja en la cancha.</p>
    <div class="grid modos"><div class="carta"><b>Pokédex</b><h1>${c.pokedex.length}<small style="font-size:18px">/${finales}</small></h1></div>
    <div class="carta"><b>Partidos</b><h1>${c.partidos}</h1><span class="nota">${c.victorias} victorias · ${c.goles} goles</span></div>
    <div class="carta"><b>Copas</b><h1>${c.copas}</h1><span class="nota">Mejor ronda alcanzada ${c.mejorCopa}</span></div></div>
    <h3 style="margin-top:18px">Shinies (${c.shinies.length})</h3>
    <div class="banca">${c.shinies.length ? c.shinies.map((s) => `<div class="s" title="${esc(s.n)} · ${s.fecha}">${img({ ...POR_ID.get(s.id), shiny: true })}</div>`).join("") : "<span class='nota'>Todavía ninguno. Salen 1 de cada 256.</span>"}</div>
    <h3 style="margin-top:18px">Insignias (${Object.keys(c.insignias).length}/${Object.keys(COL.INSIGNIAS).length})</h3>
    <div class="insignias">${Object.entries(COL.INSIGNIAS).map(([k, [n, d]]) => `<div class="insignia ${c.insignias[k] ? "" : "no"}"><b>${c.insignias[k] ? "★" : "·"} ${n}</b><span class="nota">${c.insignias[k] ? c.insignias[k] : d}</span></div>`).join("")}</div>`);
}

// ---------- Ajustes ----------
function ajustes() {
  const muestra = [25, 6, 94].map((i) => POR_ID.get(i)).filter(Boolean);
  pantalla(`<h2>Ajustes</h2>
    <h3>Estilo de sprite</h3><p class="sub">Los estilos antiguos no tienen a todos los Pokémon. Los que falten se muestran con un estilo de respaldo.</p>
    <div class="estilos">${Object.entries(RUTAS).map(([k, r]) => `<button class="estilo ${CONFIG.estilo === k ? "on" : ""}" data-e="${k}">
      <div class="muestras">${muestra.map((p) => img(p, "", k)).join("")}</div><span>${r[3]}</span></button>`).join("")}</div>
    <h3 style="margin-top:18px">Tu entrenador</h3><p class="sub">Aparece en tu banca como director técnico.</p>
    <div class="estilos">${ENTRENADORES.map(([k, n]) => `<button class="estilo ${(CONFIG.entrenador || "red") === k ? "on" : ""}" data-t="${k}">
      <div class="muestras">${imgEntrenador(k)}</div><span>${n}</span></button>`).join("")}</div>
    <h3 style="margin-top:18px">Relato</h3>
    <div class="fila">${[["completo", "Completo, minuto a minuto"], ["resumen", "Resumen"], ["goles", "Solo goles"]].map(([k, t]) => `<button class="btn ${CONFIG.detalle === k ? "acento" : "sec"}" data-d="${k}">${t}</button>`).join("")}</div>
    <h3 style="margin-top:18px">Velocidad del relato</h3>
    <div class="fila">${[[1, "Normal"], [2, "Rápida"], [4, "Muy rápida"]].map(([k, t]) => `<button class="btn ${CONFIG.velocidad === k ? "acento" : "sec"}" data-v="${k}">${t}</button>`).join("")}</div>`);
  $$("[data-e]").forEach((b) => (b.onclick = () => { CONFIG.estilo = b.dataset.e; guardarConfig(); ajustes(); }));
  $$("[data-t]").forEach((b) => (b.onclick = () => { CONFIG.entrenador = b.dataset.t; guardarConfig(); ajustes(); }));
  $$("[data-d]").forEach((b) => (b.onclick = () => { CONFIG.detalle = b.dataset.d; guardarConfig(); ajustes(); }));
  $$("[data-v]").forEach((b) => (b.onclick = () => { CONFIG.velocidad = +b.dataset.v; guardarConfig(); ajustes(); }));
}

// ---------- Inicio ----------
const BALON_SVG = `<svg class="balon-esc" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#fff" stroke="#111" stroke-width="4"/>
  <polygon points="50,30 68,43 61,64 39,64 32,43" fill="#111"/><g stroke="#111" stroke-width="4" fill="none">
  <path d="M50 30V8M68 43l20-8M61 64l13 18M39 64L26 82M32 43l-20-8"/></g></svg>`;
// Pokémon que salen en la portada. Se sortean en cada visita.
const PORTADA = [25, 445, 448, 6, 658, 94, 143, 150, 384, 257, 815, 812, 818, 133, 448, 700, 778, 887, 1007, 249];
const arte = (p) => `<img src="${BASE}other/official-artwork/${p.id}.png" alt="${esc(p.n)}" loading="lazy">`;

function inicio() {
  enJuego = false;
  const r = new Azar();
  const ids = r.sample([...new Set(PORTADA)].filter((i) => POR_ID.has(i) && i !== 25), 4);
  const [p1, p2, p3, p4] = ids.map((i) => POR_ID.get(i));
  const pika = POR_ID.get(25);
  const nubes = [[6, 18, 160, 46], [38, 8, 220, 60], [70, 26, 180, 48], [88, 6, 140, 40], [22, 52, 120, 30]]
    .map(([x, y, w, h]) => `<div class="nube" style="left:${x}%;top:${y}px;width:${w}px;height:${h}px"></div>`).join("");
  const modo = (id, spriteId, titulo, texto) => `<button class="modo" data-m="${id}">${img(POR_ID.get(spriteId))}<div><b>${titulo}</b><span>${texto}</span></div></button>`;
  pantalla(`<section class="estadio">
      <div class="capa" style="top:0;height:150px">${nubes}</div>
      <div class="capa techo"></div><div class="capa gradas"></div><div class="capa pasto"></div>
      <div class="titulo"><h1>Trofeo de Campeones</h1>
        <p>Arma tu once Pokémon casilla por casilla y mira el partido relatado minuto a minuto.</p></div>
      <div class="escena">
        <div class="pk fondo" style="left:14%">${arte(p3)}</div><div class="pk fondo" style="left:86%">${arte(p4)}</div>
        <div class="pk lado" style="left:28%">${arte(p1)}</div><div class="pk lado" style="left:72%">${arte(p2)}</div>
        <div class="pk centro" style="left:50%">${arte(pika)}</div>
        <div style="position:absolute;left:calc(50% + 48px);bottom:0">${BALON_SVG}</div>
      </div>
      <div class="vidrio">
        <div class="sec">${modo("amistoso", 25, "Amistoso", "Draft y partido contra la CPU.")}
          ${modo("dia", 249, "Copa del día", "La misma copa para todos hoy.")}</div>
        <h3 class="sec-titulo">Copas</h3>
        <div class="sec">${modo("copa", 445, "Copa roguelike", "Cinco eliminatorias, recompensas y canteranos.")}
          ${modo("liga", 172, "Liga Bebé", "5 equipos, ida y vuelta. Tus bebés evolucionan partido a partido.")}</div>
        <h3 class="sec-titulo">Online</h3>
        <div class="sec">${modo("vivo", 94, "Copa en vivo", "De 2 a 8 jugadores con vidas. Por ahora en el mismo dispositivo.")}</div>
        <div class="pildoras"><button class="pildora" data-m="coleccion">${img(POR_ID.get(143))} Mi colección</button>
          <button class="pildora" data-m="ajustes">${img(POR_ID.get(137))} Ajustes</button>
          ${NUBE.nubeActiva() ? `<button class="pildora" data-m="ranking">${img(POR_ID.get(249))} Ranking de hoy</button>` : ""}</div>
      </div>
    </section>`);
  const acciones = { amistoso, copa: () => copa(false), dia: () => copa(true), liga: ligaBebe, vivo: copaVivo, coleccion, ajustes, ranking: () => rankingDia() };
  const juegos = ["amistoso", "copa", "dia", "liga", "vivo"];
  $$("[data-m]").forEach((b) => (b.onclick = () => { enJuego = juegos.includes(b.dataset.m); acciones[b.dataset.m](); }));
}

// ---------- Arranque ----------
document.getElementById("ir-inicio").onclick = () => {
  if (enJuego && !confirm("¿Salir al inicio? Se pierde la partida en curso.")) return;
  inicio();
};
(async () => {
  pantalla(`<p class="sub">Cargando Pokémon...</p>`);
  try {
    const datos = await (await fetch("data/pokemon.json")).json();
    ESTILOS = datos.estilos; POOL = datos.pokemon;
    POR_ID = new Map(POOL.map((p) => [p.id, p]));
    const destinos = new Set(POOL.flatMap((p) => p.evo || []));
    PREVIA = new Map(POOL.flatMap((p) => (p.evo || []).map((h) => [h, p.id])));
    for (const p of POOL) p.bebe = !!p.evo && !destinos.has(p.id);   // primera etapa evolutiva
    inicio();
  } catch (e) {
    pantalla(`<div class="aviso">No se pudieron cargar los datos. Recarga la página.</div>`);
    return;
  }
  // Cuentas (solo si Firebase está configurado)
  const cuenta = document.getElementById("cuenta");
  let subida = null;
  COL.enGuardar((c) => {
    if (!NUBE.usuario()) return;
    clearTimeout(subida);
    subida = setTimeout(() => NUBE.subirColeccion(c).catch(() => {}), 1500);
  });
  try {
    await NUBE.iniciarNube(async (u) => {
      if (!u) {
        cuenta.innerHTML = `<button class="btn acento" id="entrar">Entrar con Google</button>`;
        cuenta.querySelector("#entrar").onclick = () => NUBE.entrar().catch(() => alert("No se pudo iniciar sesión."));
        return;
      }
      cuenta.innerHTML = `${u.photoURL ? `<img src="${esc(u.photoURL)}" alt="" referrerpolicy="no-referrer">` : ""}
        <button class="btn sec" id="salir" title="${esc(u.displayName || "")}">Salir</button>`;
      cuenta.querySelector("#salir").onclick = () => NUBE.salir();
      try {
        const nube = await NUBE.bajarColeccion();
        const junta = COL.fusionar(COL.cargar(), nube);
        COL.guardar(junta);
      } catch (e) { /* sin conexión: se sincroniza la próxima vez */ }
    });
  } catch (e) { /* Firebase no disponible: el juego sigue sin cuentas */ }
})();
