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
  const base = { recientes: [], partida: null, historial: [], torneo: null, torneos: [], reglasTorneo: { ...REGLAS_TORNEO } };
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
const num = x => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace(".", ","));

function puntajesDe(p, j) {
  const r = {};
  for (const c of JUEGOS[p.juego].categorias) r[c.id] = p.puntajes[c.id][j];
  return r;
}

function total(p, j) {
  return JUEGOS[p.juego].categorias.reduce((s, c) => s + (p.puntajes[c.id][j] || 0), 0);
}

function llenas(p, j) {
  return JUEGOS[p.juego].categorias.filter(c => p.puntajes[c.id][j] != null).length;
}

function completa(p) {
  const n = JUEGOS[p.juego].categorias.length;
  return p.jugadores.every((_, j) => llenas(p, j) === n);
}

// El que tiene menos casilleros anotados; a igualdad, el primero en el orden.
function turno(p) {
  let mejor = 0;
  p.jugadores.forEach((_, j) => { if (llenas(p, j) < llenas(p, mejor)) mejor = j; });
  return mejor;
}

function ganadores(totales) {
  const max = Math.max(...totales);
  return totales.map((t, j) => (t === max ? j : -1)).filter(j => j >= 0);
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
  empezar(t.juego, orden, { torneo: t.id, numero: k + 1 });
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
  const [ruta, arg] = location.hash.replace(/^#\/?/, "").split("/");
  window.scrollTo(0, 0);
  ({ "": inicio, nueva, partida: pantallaPartida, resultado, historial, reglas, torneo: pantallaTorneo }[ruta] || inicio)(arg);
}

window.addEventListener("hashchange", mostrar);

// ------------------------------------------------------------------ inicio
function inicio() {
  encabezado("Anotador");
  const p = datos.partida;
  const t = datos.torneo;
  const n = p ? JUEGOS[p.juego].categorias.length * p.jugadores.length : 0;
  const hechas = p ? p.jugadores.reduce((s, _, j) => s + llenas(p, j), 0) : 0;
  $pantalla.innerHTML = `
    ${t ? `<button class="tarjeta destacada" data-ir="torneo">
      <span class="chico">Torneo en curso · ${esc(JUEGOS[t.juego].nombre)}</span>
      <strong>🏆 ${esc(textoPartidas(t))}</strong>
      <span>${t.jugadores.map(esc).join(" · ")}</span>
    </button>` : ""}
    ${p && !(t && p.torneo === t.id) ? `<button class="tarjeta destacada" data-ir="partida">
      <span class="chico">Continuar partida</span>
      <strong>${esc(JUEGOS[p.juego].nombre)}</strong>
      <span>${p.jugadores.map(esc).join(" · ")}</span>
      <span class="progreso"><span style="width:${Math.round(hechas / n * 100)}%"></span></span>
    </button>` : ""}
    <button class="boton primario grande" data-ir="nueva">Nueva partida</button>
    <button class="boton grande" data-ir="nueva/torneo">Nuevo torneo</button>
    <button class="boton grande" data-ir="historial">Historial y estadísticas</button>
    <h2 class="seccion">Juegos</h2>
    ${Object.entries(JUEGOS).map(([k, j]) => `
      <button class="tarjeta" data-ir="reglas/${k}"><strong>${esc(j.nombre)}</strong><span class="chico">${esc(j.descripcion)} · ver reglas</span></button>`).join("")}`;
  $pantalla.querySelectorAll("[data-ir]").forEach(b => b.onclick = () => ir(b.dataset.ir));
}

// ------------------------------------------------------------------ nueva partida / nuevo torneo
let borrador = null;

function paso(campo, valor, texto, { min = 0, max = 99 } = {}) {
  return `<div class="ajuste"><span>${texto}</span>
    <div class="paso" data-campo="${campo}" data-min="${min}" data-max="${max}">
      <button type="button" data-d="-1" aria-label="Menos">−</button>
      <strong>${campo === "partidas" && !valor ? "∞" : valor}</strong>
      <button type="button" data-d="1" aria-label="Más">+</button>
    </div></div>`;
}

function opcion(campo, valor, opciones) {
  return `<div class="chips">${opciones.map(([v, t]) =>
    `<button type="button" class="chip ${v === valor ? "elegido" : ""}" data-campo="${campo}" data-valor="${v}">${t}</button>`).join("")}</div>`;
}

function nueva(modo) {
  const esTorneo = modo === "torneo";
  if (!borrador || borrador.torneo !== esTorneo) {
    borrador = { torneo: esTorneo, juego: Object.keys(JUEGOS)[0], jugadores: [], reglas: { ...datos.reglasTorneo } };
  }
  encabezado(esTorneo ? "Nuevo torneo" : "Nueva partida", { volver: "" });
  const b = borrador;
  const r = b.reglas;
  const juego = JUEGOS[b.juego];
  const sugeridos = datos.recientes.filter(n => !b.jugadores.includes(n));
  $pantalla.innerHTML = `
    <h2 class="seccion">Juego</h2>
    <div class="chips">${Object.entries(JUEGOS).map(([k, j]) =>
      `<button class="chip ${k === b.juego ? "elegido" : ""}" data-juego="${k}">${esc(j.nombre)}</button>`).join("")}</div>
    <h2 class="seccion">Jugadores <span class="chico">(en orden de juego, hasta ${juego.maxJugadores})</span></h2>
    <ol class="lista">${b.jugadores.map((n, i) => `<li>
      <span>${esc(n)}</span>
      <button class="icono" data-subir="${i}" aria-label="Subir" ${i ? "" : "disabled"}>↑</button>
      <button class="icono" data-quitar="${i}" aria-label="Quitar">✕</button></li>`).join("") || `<li class="vacio">Todavía no hay jugadores</li>`}</ol>
    <form id="agregar" class="agregar">
      <input id="nombre" placeholder="Nombre" maxlength="20" autocomplete="off" enterkeyhint="done">
      <button class="boton">Agregar</button>
    </form>
    ${sugeridos.length ? `<div class="chips">${sugeridos.map(n => `<button class="chip" data-reciente="${esc(n)}">+ ${esc(n)}</button>`).join("")}</div>` : ""}
    ${esTorneo ? `
      <h2 class="seccion">Reglas del torneo</h2>
      <div class="ajustes">
        ${paso("partidas", r.partidas, "Cantidad de partidas <small>(∞ = sin límite)</small>", { min: 0, max: 50 })}
        ${paso("ganador", r.ganador, "Puntos al ganador de cada partida")}
        ${paso("segundo", r.segundo, "Puntos al segundo de cada partida")}
        ${paso("bonus", r.bonus, "Puntos extra al que más suma en la general")}
        <div class="ajuste columna"><span>Si empatan una partida (o la general)</span>
          ${opcion("empate", r.empate, [["todos", "Todos suman completo"], ["reparte", "Se reparten"]])}</div>
        <div class="ajuste columna"><span>Si al final empatan en puntos</span>
          ${opcion("desempate", r.desempate, [["general", "Gana el que más sumó"], ["compartido", "Campeones compartidos"]])}</div>
      </div>` : ""}
    <button id="empezar" class="boton primario grande" ${b.jugadores.length >= (esTorneo ? 2 : 1) ? "" : "disabled"}>
      ${esTorneo ? "Empezar torneo" : "Empezar"}</button>`;

  const otra = () => nueva(modo);
  const agregar = nombre => {
    nombre = nombre.trim();
    if (!nombre || b.jugadores.some(n => n.toLowerCase() === nombre.toLowerCase())) return;
    if (b.jugadores.length >= juego.maxJugadores) return;
    b.jugadores.push(nombre);
    otra();
  };
  $pantalla.querySelectorAll("[data-juego]").forEach(x => x.onclick = () => { b.juego = x.dataset.juego; otra(); });
  $pantalla.querySelectorAll("[data-reciente]").forEach(x => x.onclick = () => agregar(x.dataset.reciente));
  $pantalla.querySelectorAll("[data-quitar]").forEach(x => x.onclick = () => { b.jugadores.splice(+x.dataset.quitar, 1); otra(); });
  $pantalla.querySelectorAll("[data-subir]").forEach(x => x.onclick = () => {
    const i = +x.dataset.subir;
    [b.jugadores[i - 1], b.jugadores[i]] = [b.jugadores[i], b.jugadores[i - 1]];
    otra();
  });
  $pantalla.querySelectorAll(".paso button").forEach(x => x.onclick = () => {
    const p = x.closest(".paso");
    const c = p.dataset.campo;
    r[c] = Math.min(+p.dataset.max, Math.max(+p.dataset.min, r[c] + +x.dataset.d));
    otra();
  });
  $pantalla.querySelectorAll(".chip[data-campo]").forEach(x => x.onclick = () => { r[x.dataset.campo] = x.dataset.valor; otra(); });
  document.getElementById("agregar").onsubmit = e => {
    e.preventDefault();
    agregar(document.getElementById("nombre").value);
    document.getElementById("nombre")?.focus();
  };
  document.getElementById("empezar").onclick = async () => {
    if (esTorneo) {
      if (datos.torneo && !await confirmar({
        titulo: "Hay un torneo en curso", texto: "Si empezás otro, el actual se da por terminado con las partidas jugadas.",
        aceptar: "Empezar igual", peligro: true,
      })) return;
      if (!await pisarPartida("Si empezás el torneo, la partida sin terminar se pierde.")) return;
      if (datos.torneo) finalizarTorneo(datos.torneo);
      datos.reglasTorneo = { ...r };
      datos.torneo = { id: id(), juego: b.juego, jugadores: [...b.jugadores], reglas: { ...r }, resultados: [], inicio: new Date().toISOString() };
      datos.partida = null;
      borrador = null;
      jugarTorneo();
    } else {
      if (!await pisarPartida("Si empezás otra, la anterior se pierde.")) return;
      empezar(b.juego, b.jugadores);
      borrador = null;
    }
  };
}

function empezar(juego, jugadores, extra = {}) {
  const puntajes = {};
  for (const c of JUEGOS[juego].categorias) puntajes[c.id] = jugadores.map(() => null);
  datos.partida = { id: id(), juego, jugadores: [...jugadores], puntajes, inicio: new Date().toISOString(), movimientos: [], ...extra };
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
    volver: t ? "torneo" : "",
    acciones: `<button class="icono" id="deshacer" aria-label="Deshacer" ${p.movimientos.length ? "" : "disabled"}>↶</button>
               <button class="icono" id="ver-reglas" aria-label="Reglas">?</button>`,
  });
  const tu = turno(p);
  const totales = p.jugadores.map((_, j) => total(p, j));
  const lider = Math.max(...totales) > 0 ? ganadores(totales) : [];
  $pantalla.innerHTML = `
    <div class="tablero"><table>
      <thead><tr><th></th>${p.jugadores.map((n, j) =>
        `<th class="${j === tu ? "turno" : ""}">${esc(n)}</th>`).join("")}</tr></thead>
      <tbody>${juego.categorias.map(c => `<tr><th>${esc(c.nombre)}</th>${p.jugadores.map((_, j) => {
        const v = p.puntajes[c.id][j];
        return `<td class="${j === tu ? "turno" : ""} ${v === 0 ? "tachado" : ""}" data-c="${c.id}" data-j="${j}">${v == null ? "" : v === 0 ? "✕" : v}</td>`;
      }).join("")}</tr>`).join("")}</tbody>
      <tfoot><tr><th>Total</th>${totales.map((s, j) =>
        `<td class="${j === tu ? "turno" : ""} ${lider.includes(j) ? "lider" : ""}">${s}</td>`).join("")}</tr></tfoot>
    </table></div>
    <p class="ayuda">Le toca a <strong>${esc(p.jugadores[tu])}</strong>. Tocá un casillero para anotar.</p>`;

  $pantalla.querySelectorAll("td[data-c]").forEach(td => td.onclick = () => anotar(td.dataset.c, +td.dataset.j));
  document.getElementById("deshacer").onclick = deshacer;
  document.getElementById("ver-reglas").onclick = () => ir(`reglas/${p.juego}`);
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
      poner(cat, j, b.dataset.v === "borrar" ? null : +b.dataset.v);
    });
  });
}

function poner(cat, j, valor) {
  const p = datos.partida;
  p.movimientos.push({ cat, j, antes: p.puntajes[cat][j] });
  p.puntajes[cat][j] = valor;
  guardar();
  if (completa(p)) terminar();
  else pantallaPartida();
}

function deshacer() {
  const p = datos.partida;
  const m = p.movimientos.pop();
  if (!m) return;
  p.puntajes[m.cat][m.j] = m.antes;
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
    orden.map(([n, t], i) => `${i + 1}. ${n}: ${t}`).join("\n");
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
      <span>${nombresGanadores.length > 1 ? "empataron" : "ganó"} con ${h.totales[h.ganadores[0]]} puntos</span>
    </div>
    <ol class="lista posiciones">${orden.map(o => `<li class="${o.gana ? "gana" : ""}"><span>${esc(o.n)}</span><strong>${o.t}</strong></li>`).join("")}</ol>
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
    empezar(h.juego, [...h.jugadores.slice(1), h.jugadores[0]]);
  });
  document.getElementById("siguiente")?.addEventListener("click", jugarTorneo);
  document.getElementById("compartir").onclick = () => compartir(textoResultado(h));
  document.getElementById("tablero").onclick = () => verPlanilla(h);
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

function verPlanilla(h) {
  const p = h.partida;
  const juego = JUEGOS[p.juego];
  abrirHoja(`<h2>Planilla</h2><div class="tablero"><table>
    <thead><tr><th></th>${p.jugadores.map(n => `<th>${esc(n)}</th>`).join("")}</tr></thead>
    <tbody>${juego.categorias.map(c => `<tr><th>${esc(c.nombre)}</th>${p.jugadores.map((_, j) => {
      const v = p.puntajes[c.id][j];
      return `<td class="${v === 0 ? "tachado" : ""}">${v === 0 ? "✕" : v ?? ""}</td>`;
    }).join("")}</tr>`).join("")}</tbody>
    <tfoot><tr><th>Total</th>${h.totales.map(t => `<td>${t}</td>`).join("")}</tr></tfoot>
  </table></div><div class="botones"><button class="boton" data-cerrar>Cerrar</button></div>`);
}

// ------------------------------------------------------------------ torneo
function textoTorneo(t, tabla) {
  return `🏆 Torneo de ${JUEGOS[t.juego].nombre} (${textoPartidas(t)})\n` +
    (t.fin ? `Ganó: ${tabla.campeones.join(" y ")}\n` : "") +
    tabla.filas.map((f, i) => `${i + 1}. ${f.nombre}: ${num(f.puntos)} pts (general ${f.general})`).join("\n");
}

function pantallaTorneo(tid) {
  const t = buscarTorneo(tid);
  if (!t) return ir("");
  const enCurso = datos.torneo && datos.torneo.id === t.id;
  const tabla = tablaTorneo(t);
  const r = t.reglas;
  const partidaEnJuego = enCurso && datos.partida && datos.partida.torneo === t.id;
  encabezado(`Torneo · ${JUEGOS[t.juego].nombre}`, { volver: enCurso ? "" : "historial" });
  $pantalla.innerHTML = `
    ${t.fin ? `<div class="ganador"><div class="trofeo">🏆</div>
      <strong>${tabla.campeones.map(esc).join(" y ")}</strong>
      <span>${tabla.campeones.length > 1 ? "ganaron" : "ganó"} el torneo</span></div>`
      : `<p class="chico centro">Partidas: ${esc(textoPartidas(t))}${r.bonus && t.resultados.length ? " · el bonus de la general es provisorio" : ""}</p>`}
    <div class="tablero"><table class="stats">
      <thead><tr><th></th><th>Pts</th><th>Ganó</th>${r.bonus ? "<th>Bonus</th>" : ""}<th>General</th></tr></thead>
      <tbody>${tabla.filas.map(f => `<tr class="${tabla.campeones.includes(f.nombre) ? "gana" : ""}">
        <th>${esc(f.nombre)}</th><td><strong>${num(f.puntos)}</strong></td><td>${f.ganadas}</td>
        ${r.bonus ? `<td>${f.bonus ? "+" + num(f.bonus) : ""}</td>` : ""}<td>${f.general}</td></tr>`).join("")}</tbody>
    </table></div>
    ${enCurso ? `<button class="boton primario grande" id="jugar">${partidaEnJuego ? `Continuar partida ${datos.partida.numero}` :
      `Jugar partida ${t.resultados.length + 1}${r.partidas ? ` de ${r.partidas}` : ""}`}</button>` : ""}
    ${t.resultados.length ? `<h2 class="seccion">Partidas</h2>
      <div class="tablero"><table class="stats">
        <thead><tr><th></th>${t.jugadores.map(n => `<th>${esc(n)}</th>`).join("")}</tr></thead>
        <tbody>${t.resultados.map(res => {
          const max = Math.max(...t.jugadores.map(n => res.totales[n] ?? 0));
          return `<tr data-id="${res.id}"><th>${res.numero}</th>${t.jugadores.map(n =>
            `<td class="${res.totales[n] === max ? "lider" : ""}">${res.totales[n] ?? ""}</td>`).join("")}</tr>`;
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
    else { datos.torneo = null; guardar(); ir(""); }
  });
}

// ------------------------------------------------------------------ historial
function historial() {
  encabezado("Historial", { volver: "" });
  const stats = {};
  for (const h of datos.historial) {
    h.jugadores.forEach((n, j) => {
      const s = stats[n] ||= { jugadas: 0, ganadas: 0, suma: 0, mejor: 0, torneos: 0 };
      s.jugadas++; s.suma += h.totales[j]; s.mejor = Math.max(s.mejor, h.totales[j]);
      if (h.ganadores.includes(j)) s.ganadas++;
    });
  }
  for (const t of datos.torneos) for (const n of tablaTorneo(t).campeones) if (stats[n]) stats[n].torneos++;
  const conTorneos = datos.torneos.length > 0;
  const filas = Object.entries(stats).sort((a, b) => b[1].torneos - a[1].torneos || b[1].ganadas - a[1].ganadas || b[1].jugadas - a[1].jugadas);
  $pantalla.innerHTML = datos.historial.length || conTorneos ? `
    <h2 class="seccion">Estadísticas</h2>
    <div class="tablero"><table class="stats">
      <thead><tr><th></th>${conTorneos ? "<th>🏆</th>" : ""}<th>Ganó</th><th>Jugó</th><th>Prom.</th><th>Mejor</th></tr></thead>
      <tbody>${filas.map(([n, s]) => `<tr><th>${esc(n)}</th>${conTorneos ? `<td>${s.torneos}</td>` : ""}<td>${s.ganadas}</td><td>${s.jugadas}</td>
        <td>${Math.round(s.suma / s.jugadas)}</td><td>${s.mejor}</td></tr>`).join("")}</tbody>
    </table></div>
    ${conTorneos ? `<h2 class="seccion">Torneos</h2>
      ${datos.torneos.map(t => `<button class="tarjeta" data-torneo="${t.id}">
        <span class="chico">${esc(JUEGOS[t.juego].nombre)} · ${fecha(t.fin)} · ${esc(textoPartidas(t))}</span>
        <strong>🏆 ${tablaTorneo(t).campeones.map(esc).join(" y ")}</strong>
        <span>${t.jugadores.map(esc).join(" · ")}</span></button>`).join("")}` : ""}
    <h2 class="seccion">Partidas</h2>
    ${datos.historial.map(h => `<button class="tarjeta" data-id="${h.id}">
      <span class="chico">${esc(JUEGOS[h.juego].nombre)} · ${fecha(h.fin)}${h.partida.torneo ? ` · torneo, partida ${h.partida.numero}` : ""}</span>
      <strong>${h.ganadores.map(j => esc(h.jugadores[j])).join(" y ")} · ${h.totales[h.ganadores[0]]}</strong>
      <span>${h.jugadores.map((n, j) => `${esc(n)} ${h.totales[j]}`).join(" · ")}</span></button>`).join("")}`
    : `<p class="vacio">Todavía no terminaron ninguna partida.</p>`;
  $pantalla.querySelectorAll("[data-id]").forEach(b => b.onclick = () => ir(`resultado/${b.dataset.id}`));
  $pantalla.querySelectorAll("[data-torneo]").forEach(b => b.onclick = () => ir(`torneo/${b.dataset.torneo}`));
}

// ------------------------------------------------------------------ reglas
function reglas(juego) {
  const j = JUEGOS[juego] || JUEGOS.generala;
  encabezado(`Reglas · ${j.nombre}`, { volver: datos.partida && datos.partida.juego === juego ? "partida" : "" });
  $pantalla.innerHTML = `<ul class="reglas">${j.reglas.map(r => `<li>${esc(r)}</li>`).join("")}</ul>`;
}

// ------------------------------------------------------------------ arranque
mostrar();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
