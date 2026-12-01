// Definición de cada juego. Para sumar uno nuevo, agregarlo a JUEGOS con sus categorías.
// Cada categoría tiene `opciones(puntajesDelJugador)`: lista de { v: valor, t: texto } para elegir.
// "Tachar" (0) lo agrega la app a todas las categorías.

function opcionesNumero(n) {
  return () => [1, 2, 3, 4, 5].map(k => ({ v: n * k, t: `${n * k}`, d: k === 1 ? "1 dado" : `${k} dados` }));
}

function opcionesJuego(normal, servido, palabra) {
  return () => [
    { v: normal, t: `${normal}` },
    { v: servido, t: `${servido}`, d: palabra },
  ];
}

const JUEGOS = {
  generala: {
    nombre: "Generala",
    descripcion: "5 dados · 11 categorías",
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
    reglas: [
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
};
