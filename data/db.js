const heroes = [
  { id: 1, nombre: 'Spider-Man', poder: 85, universo: 'Tierra-616' },
  { id: 2, nombre: 'Thor', poder: 95, universo: 'Asgard' },
];

const misiones = [
  { id: 1, titulo: 'Defender Nueva York', riesgo: 7, heroesAsignados: [] },
  { id: 2, titulo: 'Recuperar el Tesseract', riesgo: 9, heroesAsignados: [] },
];

module.exports = { heroes, misiones };