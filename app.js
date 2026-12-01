// Anotador: partidas, torneos, jugadores e historial. Todo se guarda en el teléfono (localStorage).
"use strict";

const CLAVE = "anotador-v1";
const $pantalla = document.getElementById("pantalla");
const $titulo = document.getElementById("titulo");
const $acciones = document.getElementById("acciones");
const $volver = document.getElementById("volver");
const $hoja = document.getElementById("hoja");

// Reglas del torneo por defecto. Las que elige el usuario quedan como base para el próximo.
const REGLAS_TORNEO = {
  partidas: 6,        // 0 = sin límite (se termina a mano)
  ganador: 1,         // puntos al ganador de cada partida
  segundo: 0,         // puntos al segundo de cada partida
  empate: "todos",    // empate en una partida: "todos" suman completo | "reparte"
  bonus: 1,           // puntos extra al que más suma en la general (todas las partidas juntas)
  desempate: "general", // empate en puntos al final: "general" (gana el que más sumó) | "compartido"
};

// ------------------------------------------------------------------ datos
function cargar() {
  const base = { recientes: [], usuarios: null, partida: null, historial: [], torneo: null, torneos: [], reglasTorneo: { ...REGLAS_TORNEO }, ajustes: {} };
  try {
    const d = JSON.parse(localStorage.getItem(CLAVE));
    if (d) return { ...base, ...d, reglasTorneo: { ...REGLAS_TORNEO, ...d.reglasTorneo } };
  } catch (e) { /* sin datos o almacenamiento bloqueado */ }
  return base;
}

const datos = cargar();

function guardar() {
  try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (e) { /* sigue en memoria */ }
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const fecha = iso => new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" }) +
  " " + new Date(iso).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
const num = x => (Number.isInteger(x) ? x.toLocaleString("es-AR") : x.toFixed(1).replace(".", ","));

// ------------------------------------------------------------------ usuarios
// Las partidas guardan los nombres; el usuario agrega la foto o el avatar.
const COLORES = ["#1f7a4d", "#2e6fd8", "#c0392b", "#d4891c", "#8e44ad", "#16a085", "#d63384", "#5d6b64"];
const EMOJIS = ["🐱", "🐶", "🦊", "🐻", "🐼", "🐸", "🦁", "🐯", "🐵", "🦄", "🐙", "🐧", "🌵", "⚽", "🎲", "🃏", "⭐", "🔥", "👑", "🍀"];

const usuario = nombre => datos.usuarios.find(u => u.nombre.toLowerCase() === String(nombre).toLowerCase());

function crearUsuario(nombre) {
  const u = { id: id(), nombre, foto: null, emoji: "", color: COLORES[datos.usuarios.length % COLORES.length] };
  datos.usuarios.push(u);
  return u;
}

// Foto: recortada redonda. Sticker: entero (con transparencia) sobre el color del usuario.
const imagenAvatar = (x, tam) => x.sticker
  ? `<img class="avatar ${tam} sticker" src="${x.foto}" style="background:${x.color}" alt="">`
  : `<img class="avatar ${tam}" src="${x.foto}" alt="">`;

function avatar(nombre, tam = "") {
  const u = usuario(nombre);
  if (u && u.foto) return imagenAvatar(u, tam);
  const color = u ? u.color : "#5d6b64";
  const dentro = u && u.emoji ? u.emoji : esc(String(nombre).trim().charAt(0).toUpperCase() || "?");
  return `<span class="avatar ${tam} ${u && u.emoji ? "con-emoji" : ""}" style="background:${color}">${dentro}</span>`;
}

// Cambia el nombre en todos lados: partidas, torneos e historial.
function renombrar(viejo, nuevo) {
  const cambiar = lista => lista && lista.forEach((n, i) => { if (n === viejo) lista[i] = nuevo; });
  const p = datos.partida;
  if (p) cambiar(p.jugadores);
  for (const h of datos.historial) { cambiar(h.jugadores); if (h.partida !== p) cambiar(h.partida.jugadores); }
  for (const t of [datos.torneo, ...datos.torneos].filter(Boolean)) {
    cambiar(t.jugadores);
    for (const r of t.resultados) if (viejo in r.totales) { r.totales[nuevo] = r.totales[viejo]; delete r.totales[viejo]; }
  }
  cambiar(datos.recientes);
}

// Achica la imagen a un cuadrado de 160 px (para que entre en el teléfono sin ocupar lugar).
// Foto: recorta al centro y va en JPEG. Sticker: entra completo y va en PNG (conserva la transparencia).
function leerFoto(archivo, sticker = false) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 160;
      const g = c.getContext("2d");
      if (sticker) {
        // Recorta el borde transparente para que el dibujo llene el círculo.
        const t = document.createElement("canvas");
        const k0 = Math.min(1, 512 / Math.max(img.width, img.height));
        t.width = Math.round(img.width * k0); t.height = Math.round(img.height * k0);
        const tg = t.getContext("2d");
        tg.drawImage(img, 0, 0, t.width, t.height);
        const px = tg.getImageData(0, 0, t.width, t.height).data;
        let x0 = t.width, y0 = t.height, x1 = -1, y1 = -1;
        for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) {
          if (px[(y * t.width + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        if (x1 < 0) { x0 = 0; y0 = 0; x1 = t.width - 1; y1 = t.height - 1; }
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
        const k = 116 / Math.max(bw, bh); // deja margen para que entre en el círculo
        g.drawImage(t, x0, y0, bw, bh, (160 - bw * k) / 2, (160 - bh * k) / 2, bw * k, bh * k);
      } else {
        const lado = Math.min(img.width, img.height);
        g.drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 160, 160);
      }
      URL.revokeObjectURL(url);
      res(sticker ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("No se pudo leer la foto")); };
    img.src = url;
  });
}

const porRondas = juego => JUEGOS[juego].tipo === "rondas";
const configDe = juego => ({ ...JUEGOS[juego].config, ...(datos.ajustes[juego] || {}) });

// ------------------------------------------------------------------ cuentas de una partida
function puntajesDe(p, j) {
  const r = {};
  for (const c of JUEGOS[p.juego].categorias) r[c.id] = p.puntajes[c.id][j];
  return r;
}

function total(p, j, salvo = null) {
  if (porRondas(p.juego)) return p.rondas.reduce((s, fila, r) => s + (r === salvo ? 0 : fila[j] || 0), 0);
  return JUEGOS[p.juego].categorias.reduce((s, c) => s + (p.puntajes[c.id][j] || 0), 0);
}

function llenas(p, j) {
  return JUEGOS[p.juego].categorias.filter(c => p.puntajes[c.id][j] != null).length;
}

const rondaLlena = fila => fila.every(v => v != null);

function completa(p) {
  if (!porRondas(p.juego)) {
    const n = JUEGOS[p.juego].categorias.length;
    return p.jugadores.every((_, j) => llenas(p, j) === n);
  }
  const c = p.config;
  if (c.rondas) return p.rondas.length === c.rondas && p.rondas.every(rondaLlena);
  const alguienLlego = p.jugadores.some((_, j) => total(p, j) >= c.meta);
  if (c.cierre === "primero") return alguienLlego;
  return alguienLlego && rondaLlena(p.rondas[p.rondas.length - 1]);
}

// A quién le toca. Categorías: el que tiene menos casilleros (a igualdad, el primero).
// Rondas: el primer casillero vacío de la ronda en curso.
function turno(p) {
  if (!porRondas(p.juego)) {
    let mejor = 0;
    p.jugadores.forEach((_, j) => { if (llenas(p, j) < llenas(p, mejor)) mejor = j; });
    return { r: null, j: mejor };
  }
  const r = p.rondas.findIndex(f => !rondaLlena(f));
  if (r >= 0) return { r, j: p.rondas[r].findIndex(v => v == null) };
  return { r: p.rondas.length, j: 0 };
}

function progreso(p) {
  if (porRondas(p.juego)) {
    const c = p.config;
    if (c.rondas) return p.rondas.flat().filter(v => v != null).length / (c.rondas * p.jugadores.length);
    return Math.min(1, Math.max(0, ...p.jugadores.map((_, j) => total(p, j))) / c.meta);
  }
  return p.jugadores.reduce((s, _, j) => s + llenas(p, j), 0) / (JUEGOS[p.juego].categorias.length * p.jugadores.length);
}

function ganadores(totales) {
  const max = Math.max(...totales);
  return totales.map((t, j) => (t === max ? j : -1)).filter(j => j >= 0);
}

// Planilla en HTML. Con `tu` resalta al que le toca y deja tocar los casilleros.
function planillaHTML(p, tu = null) {
  const totales = p.jugadores.map((_, j) => total(p, j));
  const lider = Math.max(...totales) > 0 ? ganadores(totales) : [];
  const col = j => (tu && j === tu.j ? "turno" : "");
  const cab = `<th></th>${p.jugadores.map((n, j) => `<th class="${col(j)} con-avatar">${avatar(n, "chico")}<span>${esc(n)}</span></th>`).join("")}`;
  const filaTotal = th => `<tr class="fila-total"><${th}>Total</${th}>${totales.map((s, j) =>
    `<td class="${col(j)} ${lider.includes(j) ? "lider" : ""}">${num(s)}</td>`).join("")}</tr>`;
  const celda = (v, attrs, cls) => `<td class="${cls} ${v === 0 ? "tachado" : ""}" ${tu ? attrs : ""}>${
    v == null ? "" : v === 0 && !porRondas(p.juego) ? "✕" : num(v)}</td>`;

  if (!porRondas(p.juego)) {
    return `<div class="tablero"><table><thead><tr>${cab}</tr></thead>
      <tbody>${JUEGOS[p.juego].categorias.map(c => `<tr><th>${esc(c.nombre)}</th>${p.jugadores.map((_, j) =>
        celda(p.puntajes[c.id][j], `data-c="${c.id}" data-j="${j}"`, col(j))).join("")}</tr>`).join("")}</tbody>
      <tfoot>${filaTotal("th")}</tfoot></table></div>`;
  }
  // Por rondas: el total arriba (con muchas rondas queda siempre a la vista).
  const filas = Math.max(p.rondas.length, tu && tu.r != null ? tu.r + 1 : 0);
  let cuerpo = "";
  for (let r = 0; r < filas; r++) {
    const fila = p.rondas[r] || p.jugadores.map(() => null);
    cuerpo += `<tr><th>${r + 1}</th>${p.jugadores.map((_, j) => celda(fila[j], `data-r="${r}" data-j="${j}"`,
      `${col(j)} ${tu && tu.r === r && tu.j === j ? "actual" : ""}`)).join("")}</tr>`;
  }
  return `<div class="tablero"><table><thead><tr>${cab}</tr>${filaTotal("th")}</thead><tbody>${cuerpo}</tbody></table></div>`;
}

// ------------------------------------------------------------------ torneos
function buscarTorneo(tid) {
  if (datos.torneo && (!tid || datos.torneo.id === tid)) return datos.torneo;
  return datos.torneos.find(t => t.id === tid) || null;
}

function textoPartidas(t) {
  return t.reglas.partidas ? `${t.resultados.length} de ${t.reglas.partidas}` : `${t.resultados.length} jugadas`;
}

// Reparte `puntos` entre los nombres; con "todos", cada uno suma completo.
function dar(fila, nombres, puntos, modo, campo) {
  if (!puntos || !nombres.length) return;
  const cada = modo === "reparte" ? puntos / nombres.length : puntos;
  for (const n of nombres) { fila[n][campo] += cada; fila[n].puntos += cada; }
}

// Tabla del torneo: puntos por partida + bonus de la general. El bonus se muestra
// provisorio mientras el torneo sigue.
function tablaTorneo(t) {
  const r = t.reglas;
  const fila = {};
  for (const n of t.jugadores) fila[n] = { nombre: n, puntos: 0, porPartidas: 0, bonus: 0, ganadas: 0, general: 0 };
  for (const res of t.resultados) {
    const tot = t.jugadores.map(n => res.totales[n] ?? 0);
    t.jugadores.forEach((n, j) => { fila[n].general += tot[j]; });
    const max = Math.max(...tot);
    const primeros = t.jugadores.filter((_, j) => tot[j] === max);
    primeros.forEach(n => fila[n].ganadas++);
    dar(fila, primeros, r.ganador, r.empate, "porPartidas");
    const resto = tot.filter(x => x < max);
    if (resto.length && r.segundo) {
      const seg = Math.max(...resto);
      dar(fila, t.jugadores.filter((_, j) => tot[j] === seg), r.segundo, r.empate, "porPartidas");
    }
  }
  if (r.bonus && t.resultados.length) {
    const maxGen = Math.max(...t.jugadores.map(n => fila[n].general));
    dar(fila, t.jugadores.filter(n => fila[n].general === maxGen), r.bonus, r.empate, "bonus");
  }
  const filas = Object.values(fila).sort((a, b) =>
    b.puntos - a.puntos || (r.desempate === "general" ? b.general - a.general : 0));
  let campeones = [];
  if (t.resultados.length) {
    const top = filas.filter(f => f.puntos === filas[0].puntos);
    if (r.desempate === "general" && top.length > 1) {
      const mg = Math.max(...top.map(f => f.general));
      campeones = top.filter(f => f.general === mg).map(f => f.nombre);
    } else campeones = top.map(f => f.nombre);
  }
  return { filas, campeones };
}

function resumenReglas(r) {
  const l = [
    r.partidas ? `${r.partidas} partidas` : "Partidas sin límite",
    `Ganador de cada partida: ${r.ganador} ${r.ganador === 1 ? "punto" : "puntos"}`,
  ];
  if (r.segundo) l.push(`Segundo: ${r.segundo} ${r.segundo === 1 ? "punto" : "puntos"}`);
  if (r.bonus) l.push(`Al que más suma en la general: +${r.bonus}`);
  l.push(r.empate === "reparte" ? "En un empate, los puntos se reparten" : "En un empate, todos suman completo");
  l.push(r.desempate === "general" ? "Empate final: gana el que más sumó en la general" : "Empate final: campeones compartidos");
  return l;
}

function finalizarTorneo(t) {
  t.fin = new Date().toISOString();
  datos.torneos = [t, ...datos.torneos.filter(x => x.id !== t.id)];
  if (datos.torneo && datos.torneo.id === t.id) datos.torneo = null;
}

function jugarTorneo() {
  const t = datos.torneo;
  if (datos.partida && datos.partida.torneo === t.id) return ir("partida");
  const k = t.resultados.length;
  const n = t.jugadores.length;
  // En cada partida empieza el siguiente jugador.
  const orden = [...t.jugadores.slice(k % n), ...t.jugadores.slice(0, k % n)];
  empezar(t.juego, orden, t.config || configDe(t.juego), { torneo: t.id, numero: k + 1 });
}

// ------------------------------------------------------------------ hoja (ventana de abajo)
function abrirHoja(html, alAbrir) {
  $hoja.innerHTML = `<div class="hoja">${html}</div>`;
  $hoja.onclick = e => { if (e.target === $hoja || e.target.closest("[data-cerrar]")) $hoja.close(); };
  $hoja.showModal();
  if (alAbrir) alAbrir($hoja);
}

function confirmar({ titulo, texto = "", aceptar, peligro = false }) {
  return new Promise(res => {
    abrirHoja(`<h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ""}
      <div class="botones">
        <button class="boton ${peligro ? "peligro" : "primario"}" data-si>${esc(aceptar)}</button>
        <button class="boton" data-cerrar>Cancelar</button>
      </div>`, h => {
      h.querySelector("[data-si]").onclick = () => { h.close(); res(true); };
      h.addEventListener("close", () => res(false), { once: true });
    });
  });
}

function avisar(titulo, texto = "") {
  abrirHoja(`<h2>${esc(titulo)}</h2>${texto ? `<p>${esc(texto)}</p>` : ""}
    <div class="botones"><button class="boton" data-cerrar>Entendido</button></div>`);
}

async function compartir(texto) {
  try {
    if (navigator.share) await navigator.share({ text: texto });
    else { await navigator.clipboard.writeText(texto); avisar("Copiado", "Pegalo donde quieras."); }
  } catch (e) { /* el usuario canceló */ }
}

// Si hay una partida suelta sin terminar, pregunta antes de pisarla.
async function pisarPartida(texto) {
  return !datos.partida || confirmar({ titulo: "Hay una partida sin terminar", texto, aceptar: "Seguir igual", peligro: true });
}

// ------------------------------------------------------------------ navegación
function ir(ruta) { location.hash = ruta; }

function encabezado(titulo, { volver = null, acciones = "" } = {}) {
  $titulo.textContent = titulo;
  $volver.hidden = volver === null;
  $volver.onclick = () => ir(volver);
  $acciones.innerHTML = acciones;
}

function mostrar() {
  const [ruta, ...args] = location.hash.replace(/^#\/?/, "").split("/");
  window.scrollTo(0, 0);
  ({ "": inicio, juego: pantallaJuego, nueva, partida: pantallaPartida, resultado, historial, reglas, torneo: pantallaTorneo,
    usuarios, datos: pantallaDatos }[ruta] || inicio)(...args);
}

window.addEventListener("hashchange", mostrar);

// ------------------------------------------------------------------ inicio
// Lo que está en curso de un juego: la partida suelta y el torneo.
function enCursoDe(k) {
  const t = datos.torneo && datos.torneo.juego === k ? datos.torneo : null;
  const p = datos.partida && datos.partida.juego === k && !(t && datos.partida.torneo === t.id) ? datos.partida : null;
  return { p, t };
}

function inicio() {
  encabezado("Anotador");
  $pantalla.innerHTML = `
    <h2 class="seccion">¿A qué juegan?</h2>
    ${Object.entries(JUEGOS).map(([k, j]) => {
      const { p, t } = enCursoDe(k);
      const estado = [p ? "partida empezada" : "", t ? `torneo en curso (${textoPartidas(t)})` : ""].filter(Boolean).join(" · ");
      return `<button class="tarjeta juego ${estado ? "destacada" : ""}" data-ir="juego/${k}">
        <strong>${esc(j.nombre)}</strong><span class="chico">${esc(j.descripcion)}</span>
        ${estado ? `<span class="estado">▶ ${esc(estado)}</span>` : ""}</button>`;
    }).join("")}
    <h2 class="seccion">Más</h2>
    <button class="boton grande con-avatares" data-ir="usuarios"><span>Usuarios</span>
      <span class="pila">${datos.usuarios.slice(0, 5).map(u => avatar(u.nombre, "chico")).join("")}</span></button>
    <button class="boton grande" data-ir="historial">Historial y estadísticas</button>
    <button class="boton grande" data-ir="datos">Pasar datos a otro teléfono</button>`;
  $pantalla.querySelectorAll("[data-ir]").forEach(b => b.onclick = () => ir(b.dataset.ir));
}

function pantallaJuego(k) {
  const j = JUEGOS[k];
  if (!j) return ir("");
  encabezado(j.nombre, { volver: "" });
  const { p, t } = enCursoDe(k);
  $pantalla.innerHTML = `
    ${p ? `<button class="tarjeta destacada" data-ir="partida">
      <span class="chico">Continuar partida empezada</span>
      <strong>${p.jugadores.map(esc).join(" · ")}</strong>
      <span class="chico">Empezó ${fecha(p.inicio)}</span>
      <span class="progreso"><span style="width:${Math.round(progreso(p) * 100)}%"></span></span>
    </button>` : ""}
    ${t ? `<button class="tarjeta destacada" data-ir="torneo">
      <span class="chico">Continuar torneo en curso</span>
      <strong>🏆 ${esc(textoPartidas(t))}</strong>
      <span>${t.jugadores.map(esc).join(" · ")}</span>
    </button>` : ""}
    <button class="boton primario grande" data-ir="nueva/${k}">Nueva partida</button>
    <button class="boton grande" data-ir="nueva/${k}/torneo">Nuevo torneo</button>
    <button class="boton grande" data-ir="reglas/${k}">Reglas</button>
    <button class="boton grande" id="historial-juego">Historial de ${esc(j.nombre)}</button>`;
  $pantalla.querySelectorAll("[data-ir]").forEach(b => b.onclick = () => ir(b.dataset.ir));
  document.getElementById("historial-juego").onclick = () => { juegoHistorial = k; ir("historial"); };
}

// ------------------------------------------------------------------ nueva partida / nuevo torneo
let borrador = null;

function paso(grupo, campo, valor, texto, { min = 0, max = 99, paso: salto = 1, formato = null } = {}) {
  const ver = campo === "partidas" && !valor ? "∞" : formato ? formato(valor) : valor;
  return `<div class="ajuste"><span>${texto}</span>
    <div class="paso" data-grupo="${grupo}" data-campo="${campo}" data-min="${min}" data-max="${max}" data-salto="${salto}">
      <button type="button" data-d="-1" aria-label="Menos">−</button>
      <strong>${ver}</strong>
      <button type="button" data-d="1" aria-label="Más">+</button>
    </div></div>`;
}

function opcion(grupo, campo, valor, opciones) {
  return `<div class="chips">${opciones.map(([v, t]) =>
    `<button type="button" class="chip ${v === valor ? "elegido" : ""}" data-grupo="${grupo}" data-campo="${campo}"
      data-valor="${v}" data-numero="${typeof v === "number"}">${t}</button>`).join("")}</div>`;
}

function ajustesHTML(juego, config) {
  const a = JUEGOS[juego].ajustes || [];
  if (!a.length) return "";
  return `<h2 class="seccion">Opciones de ${esc(JUEGOS[juego].nombre)}</h2><div class="ajustes">${a.map(x => x.tipo === "paso"
    ? paso("config", x.campo, config[x.campo], esc(x.texto), x)
    : `<div class="ajuste columna"><span>${esc(x.texto)}</span>${opcion("config", x.campo, config[x.campo], x.opciones)}</div>`).join("")}</div>`;
}

function nueva(k, modo) {
  if (!JUEGOS[k]) return ir("");
  const esTorneo = modo === "torneo";
  if (!borrador || borrador.torneo !== esTorneo || borrador.juego !== k) {
    borrador = { torneo: esTorneo, juego: k, jugadores: [], reglas: { ...datos.reglasTorneo }, config: configDe(k) };
  }
  encabezado(`${esTorneo ? "Nuevo torneo" : "Nueva partida"} · ${JUEGOS[k].nombre}`, { volver: `juego/${k}` });
  const b = borrador;
  const r = b.reglas;
  const juego = JUEGOS[b.juego];
  // Usuarios para sumar: primero los que jugaron hace poco.
  const orden = n => { const i = datos.recientes.indexOf(n); return i < 0 ? 999 : i; };
  const sugeridos = datos.usuarios.map(u => u.nombre).filter(n => !b.jugadores.includes(n))
    .sort((x, y) => orden(x) - orden(y) || x.localeCompare(y));
  $pantalla.innerHTML = `
    <h2 class="seccion">Jugadores <span class="chico">(en orden de juego, hasta ${juego.maxJugadores})</span></h2>
    <ol class="lista">${b.jugadores.map((n, i) => `<li>
      ${avatar(n)}<span>${esc(n)}</span>
      <button class="icono" data-subir="${i}" aria-label="Subir" ${i ? "" : "disabled"}>↑</button>
      <button class="icono" data-quitar="${i}" aria-label="Quitar">✕</button></li>`).join("") || `<li class="vacio">Todavía no hay jugadores</li>`}</ol>
    ${sugeridos.length ? `<div class="chips">${sugeridos.map(n =>
      `<button class="chip con-avatar" data-reciente="${esc(n)}">${avatar(n, "mini")}${esc(n)}</button>`).join("")}</div>` : ""}
    <form id="agregar" class="agregar">
      <input id="nombre" placeholder="Nuevo jugador" maxlength="20" autocomplete="off" enterkeyhint="done">
      <button class="boton">Agregar</button>
    </form>
    ${ajustesHTML(b.juego, b.config)}
    ${esTorneo ? `
      <h2 class="seccion">Reglas del torneo</h2>
      <div class="ajustes">
        ${paso("reglas", "partidas", r.partidas, "Cantidad de partidas <small>(∞ = sin límite)</small>", { min: 0, max: 50 })}
        ${paso("reglas", "ganador", r.ganador, "Puntos al ganador de cada partida")}
        ${paso("reglas", "segundo", r.segundo, "Puntos al segundo de cada partida")}
        ${paso("reglas", "bonus", r.bonus, "Puntos extra al que más suma en la general")}
        <div class="ajuste columna"><span>Si empatan una partida (o la general)</span>
          ${opcion("reglas", "empate", r.empate, [["todos", "Todos suman completo"], ["reparte", "Se reparten"]])}</div>
        <div class="ajuste columna"><span>Si al final empatan en puntos</span>
          ${opcion("reglas", "desempate", r.desempate, [["general", "Gana el que más sumó"], ["compartido", "Campeones compartidos"]])}</div>
      </div>` : ""}
    <button id="empezar" class="boton primario grande" ${b.jugadores.length >= (esTorneo ? 2 : 1) ? "" : "disabled"}>
      ${esTorneo ? "Empezar torneo" : "Empezar"}</button>`;

  const otra = () => nueva(k, modo);
  const grupo = g => (g === "reglas" ? r : b.config);
  const agregar = nombre => {
    nombre = nombre.trim();
    if (!nombre || b.jugadores.some(n => n.toLowerCase() === nombre.toLowerCase())) return;
    if (b.jugadores.length >= juego.maxJugadores) return;
    const u = usuario(nombre) || crearUsuario(nombre);
    guardar();
    b.jugadores.push(u.nombre);
    otra();
  };
  $pantalla.querySelectorAll("[data-reciente]").forEach(x => x.onclick = () => agregar(x.dataset.reciente));
  $pantalla.querySelectorAll("[data-quitar]").forEach(x => x.onclick = () => { b.jugadores.splice(+x.dataset.quitar, 1); otra(); });
  $pantalla.querySelectorAll("[data-subir]").forEach(x => x.onclick = () => {
    const i = +x.dataset.subir;
    [b.jugadores[i - 1], b.jugadores[i]] = [b.jugadores[i], b.jugadores[i - 1]];
    otra();
  });
  $pantalla.querySelectorAll(".paso button").forEach(x => x.onclick = () => {
    const p = x.closest(".paso");
    const g = grupo(p.dataset.grupo);
    const c = p.dataset.campo;
    g[c] = Math.min(+p.dataset.max, Math.max(+p.dataset.min, g[c] + x.dataset.d * p.dataset.salto));
    otra();
  });
  $pantalla.querySelectorAll(".chip[data-campo]").forEach(x => x.onclick = () => {
    grupo(x.dataset.grupo)[x.dataset.campo] = x.dataset.numero === "true" ? +x.dataset.valor : x.dataset.valor;
    otra();
  });
  document.getElementById("agregar").onsubmit = e => {
    e.preventDefault();
    agregar(document.getElementById("nombre").value);
    document.getElementById("nombre")?.focus();
  };
  document.getElementById("empezar").onclick = async () => {
    datos.ajustes[b.juego] = { ...b.config };
    if (esTorneo) {
      if (datos.torneo && !await confirmar({
        titulo: "Hay un torneo en curso", texto: "Si empezás otro, el actual se da por terminado con las partidas jugadas.",
        aceptar: "Empezar igual", peligro: true,
      })) return;
      if (!await pisarPartida("Si empezás el torneo, la partida sin terminar se pierde.")) return;
      if (datos.torneo) finalizarTorneo(datos.torneo);
      datos.reglasTorneo = { ...r };
      datos.torneo = {
        id: id(), juego: b.juego, jugadores: [...b.jugadores], reglas: { ...r }, config: { ...b.config },
        resultados: [], inicio: new Date().toISOString(),
      };
      datos.partida = null;
      borrador = null;
      jugarTorneo();
    } else {
      if (!await pisarPartida("Si empezás otra, la anterior se pierde.")) return;
      empezar(b.juego, b.jugadores, b.config);
      borrador = null;
    }
  };
}

function empezar(juego, jugadores, config = {}, extra = {}) {
  const p = { id: id(), juego, jugadores: [...jugadores], config: { ...config }, inicio: new Date().toISOString(), movimientos: [], ...extra };
  const vacia = () => jugadores.map(() => null);
  if (porRondas(juego)) p.rondas = Array.from({ length: config.rondas || 1 }, vacia);
  else {
    p.puntajes = {};
    for (const c of JUEGOS[juego].categorias) p.puntajes[c.id] = vacia();
  }
  datos.partida = p;
  datos.recientes = [...jugadores, ...datos.recientes.filter(n => !jugadores.includes(n))].slice(0, 20);
  guardar();
  ir("partida");
}

// ------------------------------------------------------------------ partida
function pantallaPartida() {
  const p = datos.partida;
  if (!p) return ir("");
  const juego = JUEGOS[p.juego];
  const t = p.torneo ? buscarTorneo(p.torneo) : null;
  encabezado(t ? `${juego.nombre} · ${p.numero}${t.reglas.partidas ? `/${t.reglas.partidas}` : ""}` : juego.nombre, {
    volver: t ? "torneo" : `juego/${p.juego}`,
    acciones: `<button class="icono" id="deshacer" aria-label="Deshacer" ${p.movimientos.length ? "" : "disabled"}>↶</button>
               <button class="icono" id="ver-reglas" aria-label="Reglas">?</button>
               <button class="icono" id="borrar-partida" aria-label="Borrar partida">🗑</button>`,
  });
  const tu = turno(p);
  const rondas = porRondas(p.juego);
  const c = p.config || {};
  let ayuda = `Le toca a <strong>${esc(p.jugadores[tu.j])}</strong>`;
  if (rondas) ayuda += c.rondas ? ` · ronda ${tu.r + 1} de ${c.rondas}` : ` · meta ${num(c.meta)}`;
  $pantalla.innerHTML = `${planillaHTML(p, tu)}<p class="ayuda">${ayuda}. Tocá un casillero para anotar.</p>`;

  $pantalla.querySelectorAll("td[data-j]").forEach(td => td.onclick = () => rondas
    ? anotarRonda(+td.dataset.r, +td.dataset.j)
    : anotar(td.dataset.c, +td.dataset.j));
  $pantalla.querySelector("td.actual")?.scrollIntoView({ block: "nearest" });
  document.getElementById("deshacer").onclick = deshacer;
  document.getElementById("ver-reglas").onclick = () => ir(`reglas/${p.juego}`);
  document.getElementById("borrar-partida").onclick = async () => {
    if (!await confirmar({
      titulo: "¿Borrar esta partida?",
      texto: "Se pierde todo lo anotado y no va al historial." + (t ? " El torneo sigue: la partida se puede volver a jugar." : ""),
      aceptar: "Borrar partida", peligro: true,
    })) return;
    datos.partida = null;
    guardar();
    ir(t ? "torneo" : `juego/${p.juego}`);
  };
}

function anotar(cat, j) {
  const p = datos.partida;
  const c = JUEGOS[p.juego].categorias.find(x => x.id === cat);
  const actual = p.puntajes[cat][j];
  const opciones = c.opciones(puntajesDe(p, j));
  abrirHoja(`
    <h2>${esc(p.jugadores[j])} · ${esc(c.nombre)}</h2>
    <div class="opciones">${opciones.map(o => `
      <button class="opcion ${o.v === actual ? "elegido" : ""}" data-v="${o.v}" ${o.bloqueada ? "disabled" : ""}>
        <strong>${esc(o.t)}</strong>${o.d ? `<span>${esc(o.d)}</span>` : ""}</button>`).join("")}
      <button class="opcion tachar ${actual === 0 ? "elegido" : ""}" data-v="0"><strong>✕</strong><span>tachar</span></button>
    </div>
    <div class="botones">
      ${actual != null ? `<button class="boton" data-v="borrar">Borrar</button>` : ""}
      <button class="boton" data-cerrar>Cancelar</button>
    </div>`, h => {
    h.querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
      h.close();
      poner({ cat, j }, b.dataset.v === "borrar" ? null : +b.dataset.v);
    });
  });
}

// Casillero de un juego por rondas: número libre (con validación del juego).
function anotarRonda(r, j) {
  const p = datos.partida;
  const juego = JUEGOS[p.juego];
  const actual = p.rondas[r]?.[j] ?? null;
  const tu = turno(p);
  const esElTurno = tu.r === r && tu.j === j;
  abrirHoja(`
    <h2>${esc(p.jugadores[j])} · ronda ${r + 1}</h2>
    <p class="chico">Lleva ${num(total(p, j, r))}${p.config.meta ? ` de ${num(p.config.meta)}` : ""}</p>
    <form id="form-ronda" class="numero">
      ${juego.negativos ? `<button type="button" class="boton signo" id="signo" aria-label="Cambiar signo">±</button>` : ""}
      <input id="valor" type="text" inputmode="numeric" pattern="-?[0-9]*" autocomplete="off" enterkeyhint="done"
        value="${actual ?? ""}" placeholder="0">
      <button class="boton primario">Anotar</button>
    </form>
    <p id="error" class="error" hidden></p>
    ${juego.rapidos ? `<div class="chips rapidos">${juego.rapidos.map(v => `<button type="button" class="chip" data-rapido="${v}">${v ? "+" + num(v) : "0 · nada"}</button>`).join("")}</div>` : ""}
    <div class="botones">
      ${actual != null ? `<button class="boton" id="borrar-valor">Borrar</button>` : ""}
      <button class="boton" data-cerrar>Cancelar</button>
    </div>`, h => {
    const $v = h.querySelector("#valor");
    const $e = h.querySelector("#error");
    const anotarValor = v => {
      const err = juego.validar(v, { antes: total(p, j, r), config: p.config });
      if (err) { $e.textContent = err; $e.hidden = false; return; }
      h.close();
      poner({ r, j }, v, esElTurno);
    };
    h.querySelector("#form-ronda").onsubmit = e => {
      e.preventDefault();
      const txt = $v.value.trim().replace(/\./g, "");
      if (!/^-?\d+$/.test(txt)) { $e.textContent = "Escribí un número."; $e.hidden = false; return; }
      anotarValor(parseInt(txt, 10));
    };
    h.querySelector("#signo")?.addEventListener("click", () => {
      $v.value = $v.value.startsWith("-") ? $v.value.slice(1) : "-" + $v.value;
      $v.focus();
    });
    h.querySelectorAll("[data-rapido]").forEach(b => b.onclick = () => anotarValor(+b.dataset.rapido));
    h.querySelector("#borrar-valor")?.addEventListener("click", () => { h.close(); poner({ r, j }, null); });
    $v.focus();
  });
}

function poner(donde, valor, seguir = false) {
  const p = datos.partida;
  if (donde.cat) {
    p.movimientos.push({ cat: donde.cat, j: donde.j, antes: p.puntajes[donde.cat][donde.j] });
    p.puntajes[donde.cat][donde.j] = valor;
  } else {
    while (p.rondas.length <= donde.r) p.rondas.push(p.jugadores.map(() => null));
    p.movimientos.push({ r: donde.r, j: donde.j, antes: p.rondas[donde.r][donde.j] });
    p.rondas[donde.r][donde.j] = valor;
  }
  guardar();
  if (completa(p)) return terminar();
  pantallaPartida();
  // Al anotar el turno de alguien, se abre directo el del siguiente.
  if (seguir) { const tu = turno(p); anotarRonda(tu.r, tu.j); }
}

function deshacer() {
  const p = datos.partida;
  const m = p.movimientos.pop();
  if (!m) return;
  if (m.cat) p.puntajes[m.cat][m.j] = m.antes;
  else {
    p.rondas[m.r][m.j] = m.antes;
    // En los juegos de rondas libres, una ronda que quedó vacía al final se saca.
    while (!p.config.rondas && p.rondas.length > 1 && p.rondas[p.rondas.length - 1].every(v => v == null)) p.rondas.pop();
  }
  guardar();
  pantallaPartida();
}

function terminar() {
  const p = datos.partida;
  const totales = p.jugadores.map((_, j) => total(p, j));
  datos.historial.unshift({
    id: p.id, juego: p.juego, jugadores: p.jugadores, totales, ganadores: ganadores(totales),
    inicio: p.inicio, fin: new Date().toISOString(), partida: p,
  });
  datos.partida = null;
  const t = p.torneo ? buscarTorneo(p.torneo) : null;
  if (t) {
    const porNombre = {};
    p.jugadores.forEach((n, j) => { porNombre[n] = totales[j]; });
    t.resultados.push({ id: p.id, numero: p.numero, totales: porNombre });
    t.resultados.sort((a, b) => a.numero - b.numero);
    if (t.reglas.partidas && t.resultados.length >= t.reglas.partidas) finalizarTorneo(t);
  }
  guardar();
  ir(`resultado/${p.id}`);
}

// ------------------------------------------------------------------ resultado
function textoResultado(h) {
  const orden = h.jugadores.map((n, j) => [n, h.totales[j]]).sort((a, b) => b[1] - a[1]);
  return `${JUEGOS[h.juego].nombre} · ${fecha(h.fin)}\n` +
    orden.map(([n, t], i) => `${i + 1}. ${n}: ${num(t)}`).join("\n");
}

function resultado(hid) {
  const h = datos.historial.find(x => x.id === hid);
  if (!h) return ir("historial");
  const t = h.partida.torneo ? buscarTorneo(h.partida.torneo) : null;
  const enCurso = t && datos.torneo && datos.torneo.id === t.id;
  encabezado(t ? `Partida ${h.partida.numero} del torneo` : "Resultado", { volver: t ? "torneo/" + t.id : "historial" });
  const orden = h.jugadores.map((n, j) => ({ n, t: h.totales[j], gana: h.ganadores.includes(j) })).sort((a, b) => b.t - a.t);
  const nombresGanadores = h.ganadores.map(j => h.jugadores[j]);
  let principal = `<button class="boton primario grande" id="revancha">Revancha</button>`;
  if (t && enCurso) principal = `<button class="boton primario grande" id="siguiente">Siguiente partida (${t.resultados.length + 1}${t.reglas.partidas ? ` de ${t.reglas.partidas}` : ""})</button>
    <button class="boton grande" data-ir="torneo">Ver tabla del torneo</button>`;
  else if (t) principal = `<button class="boton primario grande" data-ir="torneo/${t.id}">🏆 Ver resultado del torneo</button>`;
  $pantalla.innerHTML = `
    <div class="ganador">
      <div class="trofeo">🏆</div>
      <strong>${nombresGanadores.map(esc).join(" y ")}</strong>
      <span>${nombresGanadores.length > 1 ? "empataron" : "ganó"} con ${num(h.totales[h.ganadores[0]])} puntos</span>
    </div>
    <ol class="lista posiciones">${orden.map(o => `<li class="${o.gana ? "gana" : ""}">${avatar(o.n)}<span>${esc(o.n)}</span><strong>${num(o.t)}</strong></li>`).join("")}</ol>
    <p class="chico centro">${esc(JUEGOS[h.juego].nombre)} · ${fecha(h.fin)}</p>
    ${principal}
    <button class="boton grande" id="compartir">Compartir</button>
    <button class="boton grande" id="tablero">Ver planilla</button>
    <button class="boton grande" id="corregir">Corregir (volver a la partida)</button>
    <button class="boton grande peligro-texto" id="borrar">Borrar del historial</button>`;

  $pantalla.querySelectorAll("[data-ir]").forEach(b => b.onclick = () => ir(b.dataset.ir));
  document.getElementById("revancha")?.addEventListener("click", async () => {
    if (!await pisarPartida("Si empezás la revancha, la otra se pierde.")) return;
    // En la revancha empieza el que era segundo; el primero pasa al final.
    empezar(h.juego, [...h.jugadores.slice(1), h.jugadores[0]], h.partida.config || configDe(h.juego));
  });
  document.getElementById("siguiente")?.addEventListener("click", jugarTorneo);
  document.getElementById("compartir").onclick = () => compartir(textoResultado(h));
  document.getElementById("tablero").onclick = () => abrirHoja(`<h2>Planilla</h2>${planillaHTML(h.partida)}
    <div class="botones"><button class="boton" data-cerrar>Cerrar</button></div>`);
  document.getElementById("corregir").onclick = async () => {
    if (t) {
      if (datos.torneo && datos.torneo.id !== t.id) return avisar("Hay otro torneo en curso", "Para corregir una partida de este torneo, primero terminá el otro.");
      if (datos.partida && datos.partida.torneo === t.id) return avisar("Hay una partida del torneo en juego", "Terminala o deshacela antes de corregir esta.");
    }
    if (!await pisarPartida("Si volvés a esta, la otra se pierde.")) return;
    if (t) {
      // Vuelve a estar en curso: se saca este resultado hasta que se termine de nuevo.
      t.resultados = t.resultados.filter(x => x.id !== h.id);
      delete t.fin;
      datos.torneos = datos.torneos.filter(x => x.id !== t.id);
      datos.torneo = t;
    }
    datos.partida = h.partida;
    datos.historial = datos.historial.filter(x => x.id !== h.id);
    guardar();
    ir("partida");
  };
  document.getElementById("borrar").onclick = async () => {
    if (!await confirmar({
      titulo: "¿Borrar esta partida del historial?",
      texto: t ? "También se saca del torneo." : "", aceptar: "Borrar", peligro: true,
    })) return;
    datos.historial = datos.historial.filter(x => x.id !== h.id);
    if (t) t.resultados = t.resultados.filter(x => x.id !== h.id);
    guardar();
    ir(t ? "torneo/" + t.id : "historial");
  };
}

// ------------------------------------------------------------------ torneo
function textoTorneo(t, tabla) {
  return `🏆 Torneo de ${JUEGOS[t.juego].nombre} (${textoPartidas(t)})\n` +
    (t.fin ? `Ganó: ${tabla.campeones.join(" y ")}\n` : "") +
    tabla.filas.map((f, i) => `${i + 1}. ${f.nombre}: ${num(f.puntos)} pts (general ${num(f.general)})`).join("\n");
}

function pantallaTorneo(tid) {
  const t = buscarTorneo(tid);
  if (!t) return ir("");
  const enCurso = datos.torneo && datos.torneo.id === t.id;
  const tabla = tablaTorneo(t);
  const r = t.reglas;
  const partidaEnJuego = enCurso && datos.partida && datos.partida.torneo === t.id;
  encabezado(`Torneo · ${JUEGOS[t.juego].nombre}`, { volver: enCurso ? `juego/${t.juego}` : "historial" });
  $pantalla.innerHTML = `
    ${t.fin ? `<div class="ganador"><div class="trofeo">🏆</div>
      <strong>${tabla.campeones.map(esc).join(" y ")}</strong>
      <span>${tabla.campeones.length > 1 ? "ganaron" : "ganó"} el torneo</span></div>`
      : `<p class="chico centro">Partidas: ${esc(textoPartidas(t))}${r.bonus && t.resultados.length ? " · el bonus de la general es provisorio" : ""}</p>`}
    <div class="tablero"><table class="stats">
      <thead><tr><th></th><th>Pts</th><th>Ganó</th>${r.bonus ? "<th>Bonus</th>" : ""}<th>General</th></tr></thead>
      <tbody>${tabla.filas.map(f => `<tr class="${tabla.campeones.includes(f.nombre) ? "gana" : ""}">
        <th>${esc(f.nombre)}</th><td><strong>${num(f.puntos)}</strong></td><td>${f.ganadas}</td>
        ${r.bonus ? `<td>${f.bonus ? "+" + num(f.bonus) : ""}</td>` : ""}<td>${num(f.general)}</td></tr>`).join("")}</tbody>
    </table></div>
    ${enCurso ? `<button class="boton primario grande" id="jugar">${partidaEnJuego ? `Continuar partida ${datos.partida.numero}` :
      `Jugar partida ${t.resultados.length + 1}${r.partidas ? ` de ${r.partidas}` : ""}`}</button>` : ""}
    ${t.resultados.length ? `<h2 class="seccion">Partidas</h2>
      <div class="tablero"><table class="stats">
        <thead><tr><th></th>${t.jugadores.map(n => `<th>${esc(n)}</th>`).join("")}</tr></thead>
        <tbody>${t.resultados.map(res => {
          const max = Math.max(...t.jugadores.map(n => res.totales[n] ?? 0));
          return `<tr data-id="${res.id}"><th>${res.numero}</th>${t.jugadores.map(n =>
            `<td class="${res.totales[n] === max ? "lider" : ""}">${res.totales[n] == null ? "" : num(res.totales[n])}</td>`).join("")}</tr>`;
        }).join("")}</tbody>
      </table></div>` : ""}
    <h2 class="seccion">Reglas</h2>
    <ul class="reglas">${resumenReglas(r).map(l => `<li>${esc(l)}</li>`).join("")}</ul>
    ${t.resultados.length ? `<button class="boton grande" id="compartir">Compartir</button>` : ""}
    ${enCurso ? `<button class="boton grande peligro-texto" id="terminar">Terminar el torneo ahora</button>` : ""}`;

  document.getElementById("jugar")?.addEventListener("click", jugarTorneo);
  document.getElementById("compartir")?.addEventListener("click", () => compartir(textoTorneo(t, tabla)));
  $pantalla.querySelectorAll("tr[data-id]").forEach(tr => tr.onclick = () => {
    if (datos.historial.some(h => h.id === tr.dataset.id)) ir(`resultado/${tr.dataset.id}`);
  });
  document.getElementById("terminar")?.addEventListener("click", async () => {
    if (!await confirmar({
      titulo: "¿Terminar el torneo ahora?",
      texto: t.resultados.length ? "Se cierra con las partidas jugadas." + (partidaEnJuego ? " La partida en juego se pierde." : "")
        : "No se jugó ninguna partida: el torneo se descarta.",
      aceptar: "Terminar", peligro: true,
    })) return;
    if (partidaEnJuego) datos.partida = null;
    if (t.resultados.length) { finalizarTorneo(t); guardar(); ir("torneo/" + t.id); }
    else { datos.torneo = null; guardar(); ir(`juego/${t.juego}`); }
  });
}

// ------------------------------------------------------------------ historial
let juegoHistorial = null;

function historial() {
  encabezado("Historial", { volver: "" });
  // Las estadísticas son por juego: los puntajes de juegos distintos no se comparan.
  const jugados = [...new Set([...datos.historial.map(h => h.juego), ...datos.torneos.map(t => t.juego)])];
  if (!jugados.includes(juegoHistorial)) juegoHistorial = jugados[0] || null;
  const g = juegoHistorial;
  const partidas = datos.historial.filter(h => h.juego === g);
  const torneos = datos.torneos.filter(t => t.juego === g);
  const stats = {};
  for (const h of partidas) {
    h.jugadores.forEach((n, j) => {
      const s = stats[n] ||= { jugadas: 0, ganadas: 0, suma: 0, mejor: -Infinity, torneos: 0 };
      s.jugadas++; s.suma += h.totales[j]; s.mejor = Math.max(s.mejor, h.totales[j]);
      if (h.ganadores.includes(j)) s.ganadas++;
    });
  }
  for (const t of torneos) for (const n of tablaTorneo(t).campeones) if (stats[n]) stats[n].torneos++;
  const conTorneos = torneos.length > 0;
  const filas = Object.entries(stats).sort((a, b) => b[1].torneos - a[1].torneos || b[1].ganadas - a[1].ganadas || b[1].jugadas - a[1].jugadas);
  $pantalla.innerHTML = g ? `
    ${jugados.length > 1 ? `<div class="chips">${jugados.map(k =>
      `<button class="chip ${k === g ? "elegido" : ""}" data-filtro="${k}">${esc(JUEGOS[k].nombre)}</button>`).join("")}</div>` : ""}
    ${filas.length ? `<h2 class="seccion">Estadísticas · ${esc(JUEGOS[g].nombre)}</h2>
    <div class="tablero"><table class="stats">
      <thead><tr><th></th>${conTorneos ? "<th>🏆</th>" : ""}<th>Ganó</th><th>Jugó</th><th>Prom.</th><th>Mejor</th></tr></thead>
      <tbody>${filas.map(([n, s]) => `<tr><th>${esc(n)}</th>${conTorneos ? `<td>${s.torneos}</td>` : ""}<td>${s.ganadas}</td><td>${s.jugadas}</td>
        <td>${num(Math.round(s.suma / s.jugadas))}</td><td>${num(s.mejor)}</td></tr>`).join("")}</tbody>
    </table></div>` : ""}
    ${conTorneos ? `<h2 class="seccion">Torneos</h2>
      ${torneos.map(t => `<button class="tarjeta" data-torneo="${t.id}">
        <span class="chico">${esc(JUEGOS[t.juego].nombre)} · ${fecha(t.fin)} · ${esc(textoPartidas(t))}</span>
        <strong>🏆 ${tablaTorneo(t).campeones.map(esc).join(" y ")}</strong>
        <span>${t.jugadores.map(esc).join(" · ")}</span></button>`).join("")}` : ""}
    ${partidas.length ? `<h2 class="seccion">Partidas</h2>
    ${partidas.map(h => `<button class="tarjeta" data-id="${h.id}">
      <span class="chico">${esc(JUEGOS[h.juego].nombre)} · ${fecha(h.fin)}${h.partida.torneo ? ` · torneo, partida ${h.partida.numero}` : ""}</span>
      <strong>${h.ganadores.map(j => esc(h.jugadores[j])).join(" y ")} · ${num(h.totales[h.ganadores[0]])}</strong>
      <span>${h.jugadores.map((n, j) => `${esc(n)} ${num(h.totales[j])}`).join(" · ")}</span></button>`).join("")}` : ""}`
    : `<p class="vacio">Todavía no terminaron ninguna partida.</p>`;
  $pantalla.querySelectorAll("[data-filtro]").forEach(b => b.onclick = () => { juegoHistorial = b.dataset.filtro; historial(); });
  $pantalla.querySelectorAll("[data-id]").forEach(b => b.onclick = () => ir(`resultado/${b.dataset.id}`));
  $pantalla.querySelectorAll("[data-torneo]").forEach(b => b.onclick = () => ir(`torneo/${b.dataset.torneo}`));
}

// ------------------------------------------------------------------ usuarios
function usuarios() {
  encabezado("Usuarios", { volver: "", acciones: `<button class="icono" id="nuevo-usuario" aria-label="Nuevo usuario">＋</button>` });
  const lista = [...datos.usuarios].sort((a, b) => a.nombre.localeCompare(b.nombre));
  $pantalla.innerHTML = lista.length ? `
    <p class="chico">Sirven para todos los juegos. Tocá uno para cambiarle el nombre, la foto o el avatar.</p>
    <ul class="lista usuarios">${lista.map(u => `<li data-u="${u.id}">${avatar(u.nombre, "grande")}<span>${esc(u.nombre)}</span><span class="chico">›</span></li>`).join("")}</ul>
    <button class="boton primario grande" id="nuevo-abajo">Agregar usuario</button>`
    : `<p class="vacio">Todavía no hay usuarios.</p><button class="boton primario grande" id="nuevo-abajo">Agregar usuario</button>`;
  $pantalla.querySelectorAll("[data-u]").forEach(li => li.onclick = () => editarUsuario(li.dataset.u));
  document.getElementById("nuevo-usuario").onclick = () => editarUsuario(null);
  document.getElementById("nuevo-abajo").onclick = () => editarUsuario(null);
}

function editarUsuario(uid) {
  const u = datos.usuarios.find(x => x.id === uid);
  const e = u ? { ...u } : { nombre: "", foto: null, sticker: false, emoji: "", color: COLORES[datos.usuarios.length % COLORES.length] };
  const vista = () => {
    if (e.foto) return imagenAvatar(e, "enorme");
    const dentro = e.emoji || esc(e.nombre.trim().charAt(0).toUpperCase() || "?");
    return `<span class="avatar enorme ${e.emoji ? "con-emoji" : ""}" style="background:${e.color}">${dentro}</span>`;
  };
  abrirHoja(`
    <h2>${u ? "Editar usuario" : "Nuevo usuario"}</h2>
    <div class="editor-avatar" id="vista">${vista()}</div>
    <div class="fila-botones">
      <label class="boton">📷 Foto<input type="file" accept="image/*" id="foto" hidden></label>
      <button type="button" class="boton" id="quitar-foto" ${e.foto ? "" : "hidden"}>Quitar imagen</button>
    </div>
    <div class="pegar" id="pegar" contenteditable="true" role="textbox" aria-label="Sticker o emoji del teclado"
      data-ayuda="Tocá acá y elegí un sticker o un emoji del teclado (o pegalo)"></div>
    <form id="form-usuario" class="agregar">
      <input id="nombre-usuario" placeholder="Nombre" maxlength="20" autocomplete="off" value="${esc(e.nombre)}">
    </form>
    <p id="error-usuario" class="error" hidden></p>
    <h3 class="seccion">Color</h3>
    <div class="chips">${COLORES.map(c => `<button type="button" class="color ${c === e.color ? "elegido" : ""}" data-color="${c}" style="background:${c}" aria-label="Color"></button>`).join("")}</div>
    <h3 class="seccion">Avatar <span class="chico">(si no hay foto)</span></h3>
    <div class="chips emojis">
      <button type="button" class="chip ${e.emoji ? "" : "elegido"}" data-emoji="">Inicial</button>
      ${EMOJIS.map(x => `<button type="button" class="chip ${x === e.emoji ? "elegido" : ""}" data-emoji="${x}">${x}</button>`).join("")}
    </div>
    <div class="botones">
      <button class="boton primario" id="guardar-usuario">Guardar</button>
      ${u ? `<button class="boton peligro-texto" id="borrar-usuario">Borrar usuario</button>` : ""}
      <button class="boton" data-cerrar>Cancelar</button>
    </div>`, h => {
    const refrescar = () => {
      h.querySelector("#vista").innerHTML = vista();
      h.querySelector("#quitar-foto").hidden = !e.foto;
      h.querySelectorAll("[data-color]").forEach(b => b.classList.toggle("elegido", b.dataset.color === e.color));
      h.querySelectorAll("[data-emoji]").forEach(b => b.classList.toggle("elegido", b.dataset.emoji === e.emoji));
    };
    const $n = h.querySelector("#nombre-usuario");
    const $err = h.querySelector("#error-usuario");
    $n.oninput = () => { e.nombre = $n.value; refrescar(); };
    h.querySelector("#foto").onchange = async ev => {
      const f = ev.target.files[0];
      if (!f) return;
      try { e.foto = await leerFoto(f); e.sticker = false; refrescar(); }
      catch (er) { $err.textContent = er.message; $err.hidden = false; }
    };
    h.querySelector("#quitar-foto").onclick = () => { e.foto = null; e.sticker = false; refrescar(); };

    // Stickers y emojis del teclado. Según el teclado, el sticker llega pegado como imagen
    // (evento paste) o insertado como <img> dentro de la casilla.
    const $pegar = h.querySelector("#pegar");
    const usarSticker = async blob => {
      try { e.foto = await leerFoto(blob, true); e.sticker = true; $err.hidden = true; refrescar(); }
      catch (er) { $err.textContent = "No se pudo usar ese sticker."; $err.hidden = false; }
    };
    const usarTexto = texto => {
      const partes = [...new Intl.Segmenter("es", { granularity: "grapheme" }).segment(texto)].map(s => s.segment);
      const emoji = partes.find(s => /\p{Extended_Pictographic}/u.test(s));
      if (emoji) { e.emoji = emoji; e.foto = null; e.sticker = false; refrescar(); }
    };
    $pegar.addEventListener("paste", ev => {
      const item = [...(ev.clipboardData?.items || [])].find(i => i.type.startsWith("image/"));
      ev.preventDefault();
      if (item) usarSticker(item.getAsFile());
      else usarTexto(ev.clipboardData?.getData("text") || "");
    });
    $pegar.addEventListener("drop", ev => {
      const f = [...(ev.dataTransfer?.files || [])].find(x => x.type.startsWith("image/"));
      if (f) { ev.preventDefault(); usarSticker(f); }
    });
    $pegar.addEventListener("input", async () => {
      const img = $pegar.querySelector("img");
      const texto = $pegar.textContent;
      $pegar.innerHTML = "";
      if (img && img.src) {
        try { usarSticker(await (await fetch(img.src)).blob()); }
        catch (er) { $err.textContent = "No se pudo usar ese sticker."; $err.hidden = false; }
      } else if (texto) usarTexto(texto);
    });
    h.querySelectorAll("[data-color]").forEach(b => b.onclick = () => { e.color = b.dataset.color; refrescar(); });
    h.querySelectorAll("[data-emoji]").forEach(b => b.onclick = () => { e.emoji = b.dataset.emoji; refrescar(); });
    const guardarUsuario = () => {
      const nombre = $n.value.trim();
      if (!nombre) { $err.textContent = "Falta el nombre."; $err.hidden = false; return; }
      const otro = usuario(nombre);
      if (otro && otro !== u) { $err.textContent = "Ya hay un usuario con ese nombre."; $err.hidden = false; return; }
      if (u) {
        if (u.nombre !== nombre) renombrar(u.nombre, nombre);
        Object.assign(u, { nombre, foto: e.foto, sticker: !!e.sticker, emoji: e.emoji, color: e.color });
      } else datos.usuarios.push({ id: id(), nombre, foto: e.foto, sticker: !!e.sticker, emoji: e.emoji, color: e.color });
      try { guardar(); } catch (er) { /* sin lugar: igual queda en memoria */ }
      h.close();
      usuarios();
    };
    h.querySelector("#form-usuario").onsubmit = ev => { ev.preventDefault(); guardarUsuario(); };
    h.querySelector("#guardar-usuario").onclick = guardarUsuario;
    h.querySelector("#borrar-usuario")?.addEventListener("click", async () => {
      h.close();
      if (!await confirmar({
        titulo: `¿Borrar a ${u.nombre}?`, texto: "Las partidas ya jugadas quedan en el historial con su nombre.",
        aceptar: "Borrar usuario", peligro: true,
      })) return usuarios();
      datos.usuarios = datos.usuarios.filter(x => x !== u);
      guardar();
      usuarios();
    });
  });
}

// ------------------------------------------------------------------ pasar datos entre teléfonos
// Exporta un archivo .json (partidas y torneos terminados; opcional, usuarios con fotos)
// y lo importa sumando lo que falta. Nunca borra nada del teléfono que importa.
let conUsuarios = true;

function pantallaDatos() {
  encabezado("Pasar datos", { volver: "" });
  const fotos = datos.usuarios.filter(u => u.foto).length;
  $pantalla.innerHTML = `
    <h2 class="seccion">Exportar</h2>
    <p class="chico">Arma un archivo con las partidas y los torneos terminados para mandarlo (por WhatsApp, por ejemplo) al otro teléfono.
      Las partidas y torneos en curso no se pasan.</p>
    <div class="ajustes">
      <div class="ajuste"><span>Partidas y torneos <small>(${datos.historial.length} ${datos.historial.length === 1 ? "partida" : "partidas"}, ${datos.torneos.length} ${datos.torneos.length === 1 ? "torneo" : "torneos"})</small></span><strong>✓</strong></div>
      <label class="ajuste"><span>Usuarios con sus fotos y avatares <small>(${datos.usuarios.length} ${datos.usuarios.length === 1 ? "usuario" : "usuarios"}, ${fotos} con foto)</small></span>
        <input type="checkbox" id="con-usuarios" class="interruptor" ${conUsuarios ? "checked" : ""}></label>
    </div>
    <button class="boton primario grande" id="exportar">Exportar y compartir</button>
    <h2 class="seccion">Importar</h2>
    <p class="chico">Elegí el archivo que te mandaron. Se suma lo que falta; no se borra nada de este teléfono.</p>
    <label class="boton grande centro">Elegir archivo<input type="file" id="archivo" accept=".json,application/json,text/plain" hidden></label>`;
  document.getElementById("con-usuarios").onchange = e => { conUsuarios = e.target.checked; };
  document.getElementById("exportar").onclick = exportar;
  document.getElementById("archivo").onchange = async e => {
    const f = e.target.files[0];
    e.target.value = "";
    if (f) importar(await f.text());
  };
}

async function exportar() {
  const paquete = {
    app: "anotador", formato: 1, exportado: new Date().toISOString(),
    historial: datos.historial, torneos: datos.torneos,
    ...(conUsuarios ? { usuarios: datos.usuarios } : {}),
  };
  const hoy = new Date().toISOString().slice(0, 10);
  const archivo = new File([JSON.stringify(paquete)], `anotador-${hoy}.json`, { type: "application/json" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      await navigator.share({ files: [archivo], title: "Anotador", text: "Datos del Anotador" });
      return;
    }
  } catch (e) {
    if (e.name === "AbortError") return; // el usuario canceló
  }
  // Sin "compartir" (por ejemplo, en una computadora): se descarga.
  const a = document.createElement("a");
  a.href = URL.createObjectURL(archivo);
  a.download = archivo.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

async function importar(texto) {
  let p;
  try { p = JSON.parse(texto); } catch (e) { p = null; }
  if (!p || p.app !== "anotador" || !Array.isArray(p.historial)) {
    return avisar("Ese archivo no sirve", "No es un archivo exportado desde el Anotador.");
  }
  const valido = h => h && h.id && JUEGOS[h.juego] && Array.isArray(h.jugadores) && Array.isArray(h.totales) && h.partida;
  const ids = new Set(datos.historial.map(h => h.id));
  const partidas = p.historial.filter(h => valido(h) && !ids.has(h.id));
  const idsT = new Set([...datos.torneos.map(t => t.id), datos.torneo?.id]);
  const torneos = (p.torneos || []).filter(t => t && t.id && t.fin && JUEGOS[t.juego] && Array.isArray(t.resultados) && !idsT.has(t.id));
  const users = (Array.isArray(p.usuarios) ? p.usuarios : []).filter(u => u && typeof u.nombre === "string" && u.nombre.trim())
    .map(u => ({
      nombre: u.nombre.trim().slice(0, 20),
      foto: typeof u.foto === "string" && u.foto.startsWith("data:image/") ? u.foto : null,
      sticker: !!u.sticker,
      emoji: typeof u.emoji === "string" ? u.emoji.slice(0, 8) : "",
      color: /^#[0-9a-f]{6}$/i.test(u.color) ? u.color : COLORES[0],
    }));
  const nuevos = users.filter(u => !usuario(u.nombre));
  // Solo se actualiza un usuario existente si en el archivo tiene foto o avatar (para no borrarle la foto de acá).
  const actualizados = users.filter(u => {
    const ya = usuario(u.nombre);
    return ya && (u.foto || u.emoji) && (ya.foto !== u.foto || ya.emoji !== u.emoji || ya.color !== u.color);
  });
  if (!partidas.length && !torneos.length && !nuevos.length && !actualizados.length) {
    return avisar("No hay nada nuevo", "Este teléfono ya tiene todo lo del archivo.");
  }
  const lineas = [
    `${partidas.length} ${partidas.length === 1 ? "partida nueva" : "partidas nuevas"}`,
    `${torneos.length} ${torneos.length === 1 ? "torneo nuevo" : "torneos nuevos"}`,
  ];
  if (users.length) lineas.push(`${nuevos.length} usuarios nuevos y ${actualizados.length} con foto o avatar actualizado`);
  if (!await confirmar({
    titulo: "¿Importar estos datos?",
    texto: lineas.join(" · ") + ". Si un usuario ya existe con el mismo nombre, toma la foto y el avatar del archivo.",
    aceptar: "Importar",
  })) return;
  datos.historial = [...datos.historial, ...partidas].sort((a, b) => (b.fin || "").localeCompare(a.fin || ""));
  datos.torneos = [...datos.torneos, ...torneos].sort((a, b) => (b.fin || "").localeCompare(a.fin || ""));
  for (const u of nuevos) datos.usuarios.push({ id: id(), ...u });
  for (const u of actualizados) Object.assign(usuario(u.nombre), { foto: u.foto, sticker: u.sticker, emoji: u.emoji, color: u.color });
  // Los que jugaron en el otro teléfono también quedan como usuarios.
  for (const n of partidas.flatMap(h => h.jugadores)) if (!usuario(n)) crearUsuario(n);
  guardar();
  avisar("Listo", lineas.join(" · ") + ".");
  pantallaDatos();
}

// ------------------------------------------------------------------ reglas
function reglas(juego) {
  const j = JUEGOS[juego] || JUEGOS.generala;
  const p = datos.partida;
  const enJuego = p && p.juego === juego;
  encabezado(`Reglas · ${j.nombre}`, { volver: enJuego ? "partida" : `juego/${juego}` });
  const config = enJuego ? p.config : configDe(juego);
  $pantalla.innerHTML = `<ul class="reglas">${j.reglas(config).map(r => `<li>${esc(r)}</li>`).join("")}</ul>`;
}

// ------------------------------------------------------------------ arranque
// Partidas guardadas antes de que existiera config (versión 1, solo Generala).
if (datos.partida && !datos.partida.config) datos.partida.config = {};
// Antes de los usuarios: se crean con los nombres que ya jugaron.
if (!datos.usuarios) {
  datos.usuarios = [];
  const nombres = [...datos.recientes, ...datos.historial.flatMap(h => h.jugadores), ...(datos.partida?.jugadores || [])];
  for (const n of nombres) if (!usuario(n)) crearUsuario(n);
  guardar();
}
mostrar();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
