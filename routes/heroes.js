const router = require('express').Router();
const { heroes } = require('../data/db');
const { verificarToken, permitirRoles } = require('../middleware/auth');

router.get('/', (req, res) => res.json(heroes));

router.get('/:id', (req, res) => {
  const h = heroes.find(x => x.id === Number(req.params.id));
  if (!h) return res.status(404).json({ error: 'Héroe no encontrado' });
  res.json(h);
});

router.post('/', verificarToken, permitirRoles('comandante', 'director'), (req, res) => {
  const { nombre, poder, universo } = req.body;
  if (!nombre || typeof poder !== 'number' || poder < 0 || poder > 100) {
    return res.status(400).json({ error: 'nombre (string) y poder (número 0-100) son obligatorios' });
  }
  const nuevo = {
    id: heroes.length ? Math.max(...heroes.map(h => h.id)) + 1 : 1,
    nombre,
    poder,
    universo: universo || 'Desconocido',
  };
  heroes.push(nuevo);
  res.status(201).json(nuevo);
});

router.put('/:id', verificarToken, permitirRoles('comandante', 'director'), (req, res) => {
  const h = heroes.find(x => x.id === Number(req.params.id));
  if (!h) return res.status(404).json({ error: 'Héroe no encontrado' });
  const { nombre, poder, universo } = req.body;
  if (!nombre || typeof poder !== 'number') return res.status(400).json({ error: 'Datos inválidos' });
  Object.assign(h, { nombre, poder, universo: universo || h.universo });
  res.json(h);
});

module.exports = router;