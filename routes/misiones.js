const router = require('express').Router();
const { heroes, misiones } = require('../data/db');
const { verificarToken, permitirRoles } = require('../middleware/auth');

router.get('/', (req, res) => res.json(misiones));

router.get('/:id', (req, res) => {
  const m = misiones.find(x => x.id === Number(req.params.id));
  if (!m) return res.status(404).json({ error: 'Misión no encontrada' });
  res.json(m);
});

router.post('/', verificarToken, permitirRoles('comandante', 'director'), (req, res) => {
  const { titulo, riesgo } = req.body;
  if (!titulo || typeof riesgo !== 'number' || riesgo < 1 || riesgo > 10) {
    return res.status(400).json({ error: 'titulo y riesgo (1-10) son obligatorios' });
  }
  const nueva = {
    id: misiones.length ? Math.max(...misiones.map(m => m.id)) + 1 : 1,
    titulo,
    riesgo,
    heroesAsignados: [],
  };
  misiones.push(nueva);
  res.status(201).json(nueva);
});

// Acción EXCLUSIVA de director: asignar héroes a una misión
router.patch('/:id/asignar', verificarToken, permitirRoles('director'), (req, res) => {
  const m = misiones.find(x => x.id === Number(req.params.id));
  if (!m) return res.status(404).json({ error: 'Misión no encontrada' });

  const { heroesIds } = req.body;
  if (!Array.isArray(heroesIds) || heroesIds.length === 0) {
    return res.status(400).json({ error: 'heroesIds debe ser un arreglo no vacío' });
  }
  const inexistentes = heroesIds.filter(id => !heroes.some(h => h.id === id));
  if (inexistentes.length) return res.status(404).json({ error: `Héroes inexistentes: ${inexistentes}` });

  m.heroesAsignados = [...new Set([...m.heroesAsignados, ...heroesIds])];
  res.json(m);
});

module.exports = router;