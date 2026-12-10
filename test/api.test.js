require('dotenv').config();
const jwt = require('jsonwebtoken');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const KEY = process.env.SECRET_KEY;
const ahora = Math.floor(Date.now() / 1000);

const firmar = (rol) => jwt.sign({ sub: '1', usuario: 'prueba-' + rol, rol }, KEY, { expiresIn: '5m' });
const director = firmar('director');
const agente = firmar('agente');
const expirado = jwt.sign({ sub: '1', usuario: 'prueba', rol: 'director', iat: ahora - 100, exp: ahora - 10 }, KEY);
const partes = director.split('.');
const alterado = [partes[0], partes[1], (partes[2][0] === 'A' ? 'B' : 'A') + partes[2].slice(1)].join('.');

let ok = 0, fail = 0;

async function prueba(nombre, req, esperado, extra) {
  const headers = { 'Content-Type': 'application/json' };
  if (req.token) headers.Authorization = 'Bearer ' + req.token;
  const t0 = Date.now();
  const r = await fetch(BASE + req.path, {
    method: req.method || 'GET',
    headers,
    body: req.body ? JSON.stringify(req.body) : undefined,
    redirect: 'manual',
  });
  const ms = Date.now() - t0;
  let data = null;
  try { data = await r.json(); } catch {}
  const pasa = r.status === esperado && (!extra || extra(data));
  pasa ? ok++ : fail++;
  console.log(`${pasa ? 'OK   ' : 'FALLA'} | ${String(r.status).padEnd(3)} (esperado ${esperado}) | ${String(ms).padStart(3)} ms | ${nombre}`);
}

(async () => {
  console.log(`Probando ${BASE}\n`);
  await prueba('GET /health responde ok (cambio v1.1)', { path: '/health' }, 200, d => d.status === 'ok');

  // Funcionales: lectura pública
  await prueba('GET /api/heroes devuelve la lista', { path: '/api/heroes' }, 200, d => Array.isArray(d) && d.length >= 2);
  await prueba('GET /api/heroes/1 devuelve un héroe', { path: '/api/heroes/1' }, 200, d => d.id === 1);
  await prueba('GET /api/heroes/999 no existe', { path: '/api/heroes/999' }, 404);
  await prueba('GET /api/misiones devuelve la lista', { path: '/api/misiones' }, 200, d => Array.isArray(d));
  await prueba('GET /api/misiones/999 no existe', { path: '/api/misiones/999' }, 404);

  // Autenticación y JWT
  await prueba('GET /auth/github redirige a GitHub', { path: '/auth/github' }, 302);
  await prueba('GET /auth/me sin token', { path: '/auth/me' }, 401);
  await prueba('GET /auth/me con token de director', { path: '/auth/me', token: director }, 200, d => d.rol === 'director');
  await prueba('POST /api/heroes sin token', { method: 'POST', path: '/api/heroes', body: { nombre: 'Hulk', poder: 98 } }, 401);
  await prueba('POST /api/heroes con token alterado', { method: 'POST', path: '/api/heroes', token: alterado, body: { nombre: 'Hulk', poder: 98 } }, 401, d => d.error === 'Token inválido');
  await prueba('POST /api/heroes con token expirado', { method: 'POST', path: '/api/heroes', token: expirado, body: { nombre: 'Hulk', poder: 98 } }, 401, d => d.error === 'Token expirado');

  // Roles
  await prueba('POST /api/heroes con rol agente', { method: 'POST', path: '/api/heroes', token: agente, body: { nombre: 'Hulk', poder: 98 } }, 403);
  await prueba('PATCH asignar con rol agente', { method: 'PATCH', path: '/api/misiones/1/asignar', token: agente, body: { heroesIds: [1] } }, 403);

  // Validaciones y recursos inexistentes con rol autorizado
  await prueba('POST /api/heroes con datos inválidos', { method: 'POST', path: '/api/heroes', token: director, body: { nombre: '', poder: 500 } }, 400);
  await prueba('PUT /api/heroes/999 no existe', { method: 'PUT', path: '/api/heroes/999', token: director, body: { nombre: 'X', poder: 10 } }, 404);
  await prueba('PATCH asignar con arreglo vacío', { method: 'PATCH', path: '/api/misiones/1/asignar', token: director, body: { heroesIds: [] } }, 400);
  await prueba('PATCH asignar héroe inexistente', { method: 'PATCH', path: '/api/misiones/1/asignar', token: director, body: { heroesIds: [999] } }, 404);
  await prueba('PATCH asignar misión inexistente', { method: 'PATCH', path: '/api/misiones/999/asignar', token: director, body: { heroesIds: [1] } }, 404);

  // Operaciones exitosas
  await prueba('POST /api/heroes con director crea héroe', { method: 'POST', path: '/api/heroes', token: director, body: { nombre: 'Hulk', poder: 98, universo: 'Tierra-616' } }, 201, d => d.nombre === 'Hulk');
  await prueba('PATCH asignar con director', { method: 'PATCH', path: '/api/misiones/1/asignar', token: director, body: { heroesIds: [1, 2] } }, 200, d => d.heroesAsignados.includes(1) && d.heroesAsignados.includes(2));

  console.log(`\nResultado: ${ok} pasaron, ${fail} fallaron, total ${ok + fail}`);
  process.exit(fail ? 1 : 0);
})();