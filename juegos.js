// Definición de cada juego. Para sumar uno nuevo, agregarlo a JUEGOS.
//
// tipo "categorias" (Generala): planilla fija de categorías; cada una tiene
//   `opciones(puntajesDelJugador)` = lista de { v, t, d } para elegir. "Tachar" (0) lo agrega la app.
// tipo "rondas" (10.000, Dame más): en cada ronda se anota un número por jugador.
//   `ajustes`: opciones que se eligen al empezar (quedan en partida.config); `config` = valores por defecto.
//   config.rondas > 0 = cantidad fija de rondas; 0 = libres hasta llegar a config.meta.
// `validar(valor, contexto)` devuelve un texto de error o null.

function opcionesNumero(n) {
  return () => [1, 2, 3, 4, 5].map(k => ({ v: n * k, t: `${n * k}`, d: k === 1 ? "1 dado" : `${k} dados` }));
}

function opcionesJuego(normal, servido, palabra) {
  return () => [
    { v: normal, t: `${normal}` },
    { v: servido, t: `${servido}`, d: palabra },
  ];
}

const miles = n => n.toLocaleString("es-AR");

const JUEGOS = {
  generala: {
    nombre: "Generala",
    descripcion: "5 dados · 11 categorías",
    tipo: "categorias",
    maxJugadores: 10,
    categorias: [
      { id: "1", nombre: "1", opciones: opcionesNumero(1) },
      { id: "2", nombre: "2", opciones: opcionesNumero(2) },
      { id: "3", nombre: "3", opciones: opcionesNumero(3) },
      { id: "4", nombre: "4", opciones: opcionesNumero(4) },
      { id: "5", nombre: "5", opciones: opcionesNumero(5) },
      { id: "6", nombre: "6", opciones: opcionesNumero(6) },
      { id: "E", nombre: "Escalera", opciones: opcionesJuego(20, 25, "servida") },
      { id: "F", nombre: "Full", opciones: opcionesJuego(30, 35, "servido") },
      { id: "P", nombre: "Póker", opciones: opcionesJuego(40, 45, "servido") },
      { id: "G", nombre: "Generala", opciones: opcionesJuego(50, 55, "servida") },
      {
        id: "DG", nombre: "Doble Generala",
        opciones: p => [{ v: 100, t: "100", bloqueada: !(p.G > 0), d: p.G > 0 ? "" : "primero hay que anotar la Generala" }],
      },
    ],
    reglas: () => [
      "Del 1 al 6: la suma de los dados de ese número.",
      "Escalera 20 (servida 25): 1-2-3-4-5, 2-3-4-5-6 o 3-4-5-6-1.",
      "Full 30 (servido 35): tres iguales y dos iguales.",
      "Póker 40 (servido 45): cuatro iguales.",
      "Generala 50 (servida 55): cinco iguales.",
      "Doble Generala 100: solo si ya se anotó la Generala.",
      "Cualquier casillero se puede tachar (vale 0).",
      "Termina cuando todos llenan las 11 categorías. Gana el que más suma.",
    ],
  },

  diezmil: {
    nombre: "10.000",
    descripcion: "dados · el primero en llegar gana",
    tipo: "rondas",
    maxJugadores: 10,
    negativos: false,
    rapidos: [0, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 1000],
    config: { rondas: 0, meta: 10000, minimo: 0, exacto: "no", cierre: "vuelta" },
    ajustes: [
      { campo: "meta", texto: "Puntos para ganar", tipo: "paso", min: 1000, max: 50000, paso: 1000, formato: miles },
      { campo: "minimo", texto: "Mínimo para entrar (el primer turno que suma)", tipo: "opcion",
        opciones: [[0, "Sin mínimo"], [500, "500"], [750, "750"], [1000, "1.000"]] },
      { campo: "exacto", texto: "Para ganar", tipo: "opcion",
        opciones: [["no", "Llegar o pasarse"], ["si", "Llegar justo"]] },
      { campo: "cierre", texto: "Cuando alguien llega", tipo: "opcion",
        opciones: [["vuelta", "Se termina la vuelta"], ["primero", "Gana en el acto"]] },
    ],
    validar(v, { antes, config }) {
      if (v < 0) return "No puede ser negativo.";
      if (v % 50) return "En el 10.000 los puntos van de 50 en 50.";
      if (config.minimo && antes === 0 && v > 0 && v < config.minimo) return `Para entrar hace falta hacer ${miles(config.minimo)} en un turno.`;
      if (config.exacto === "si" && antes + v > config.meta) return `Se pasa de ${miles(config.meta)}: ese turno vale 0.`;
      return null;
    },
    reglas: c => [
      `Gana el primero que llega a ${miles(c.meta)} puntos${c.exacto === "si" ? " justos (si se pasa, el turno vale 0)" : ""}.`,
      c.minimo ? `Para entrar hay que hacer al menos ${miles(c.minimo)} en un turno.` : "Sin mínimo para entrar.",
      c.cierre === "vuelta" ? "Cuando alguien llega, se termina la vuelta: gana el que más suma." : "Cuando alguien llega, gana en el acto.",
      "En cada turno se anota lo que sumó el jugador (0 si no hizo nada o se pasó).",
      "Puntaje habitual: cada 1 = 100, cada 5 = 50; tres iguales = el número × 100 (tres 1 = 1.000).",
      "Las opciones se eligen al empezar la partida.",
    ],
  },

  damemas: {
    nombre: "Dame más",
    descripcion: "cartas · 6 rondas",
    tipo: "rondas",
    maxJugadores: 10,
    negativos: true,
    config: { rondas: 6 },
    ajustes: [
      { campo: "rondas", texto: "Cantidad de rondas", tipo: "paso", min: 1, max: 20, paso: 1 },
    ],
    validar: () => null,
    reglas: c => [
      `Se juegan ${c.rondas} rondas.`,
      "En cada ronda se anotan los puntos de cada jugador (pueden ser negativos con el botón ±).",
      `Al final se suman las ${c.rondas} rondas y gana el que más suma.`,
    ],
  },
};
