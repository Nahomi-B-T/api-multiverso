const BASE = process.env.BASE_URL || 'http://localhost:3000';

async function ronda(nombre, total, concurrencia, hacer) {
  const tiempos = [];
  const codigos = {};
  let i = 0;
  async function worker() {
    while (i < total) {
      i++;
      const t0 = Date.now();
      const r = await hacer();
      tiempos.push(Date.now() - t0);
      codigos[r.status] = (codigos[r.status] || 0) + 1;
    }
  }
  const inicio = Date.now();
  await Promise.all(Array.from({ length: concurrencia }, worker));
  const totalMs = Date.now() - inicio;
  tiempos.sort((a, b) => a - b);
  const prom = Math.round(tiempos.reduce((a, b) => a + b, 0) / tiempos.length);
  const p95 = tiempos[Math.floor(tiempos.length * 0.95)];
  console.log(nombre);
  console.log(`  peticiones: ${total} | concurrencia: ${concurrencia} | tiempo total: ${totalMs} ms`);
  console.log(`  promedio: ${prom} ms | p95: ${p95} ms | máximo: ${tiempos[tiempos.length - 1]} ms | códigos: ${JSON.stringify(codigos)}\n`);
}

(async () => {
  await ronda('Lectura válida: GET /api/heroes', 300, 10, () => fetch(BASE + '/api/heroes'));
  await ronda('Token inválido: GET /auth/me', 200, 10, () =>
    fetch(BASE + '/auth/me', { headers: { Authorization: 'Bearer token.invalido.x' } }));
  await ronda('Recurso inexistente: GET /api/heroes/abc', 200, 10, () => fetch(BASE + '/api/heroes/abc'));
  await ronda('JSON malformado: POST /api/heroes', 200, 10, () =>
    fetch(BASE + '/api/heroes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"nombre":' }));
})();