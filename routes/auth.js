const router = require('express').Router();
const jwt = require('jsonwebtoken');
const { verificarToken } = require('../middleware/auth');

const lista = (v) => (v || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

function asignarRol(login) {
  const l = login.toLowerCase();
  if (lista(process.env.DIRECTORES).includes(l)) return 'director';
  if (lista(process.env.COMANDANTES).includes(l)) return 'comandante';
  return 'agente';
}

// 1) Redirige al usuario a GitHub
router.get('/github', (req, res) => {
  const url = new URL('https://github.com/login/oauth/authorize');
  url.searchParams.set('client_id', process.env.GITHUB_CLIENT_ID);
  url.searchParams.set('redirect_uri', process.env.GITHUB_CALLBACK_URL);
  url.searchParams.set('scope', 'read:user');
  res.redirect(url.toString());
});

// 2) GitHub regresa aquí con ?code=...
router.get('/github/callback', async (req, res) => {
  const { code } = req.query;
  if (!code) return res.status(400).json({ error: 'Falta el código de autorización' });

  try {
    // Cambia el code por un access_token de GitHub
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: process.env.GITHUB_CALLBACK_URL,
      }),
    });
    const { access_token } = await tokenRes.json();
    if (!access_token) return res.status(401).json({ error: 'GitHub rechazó el código' });

    // Obtiene la identidad del usuario
    const userRes = await fetch('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${access_token}`, 'User-Agent': 'api-multiverso' },
    });
    const gh = await userRes.json();

    // Asigna rol y firma NUESTRO JWT
    const rol = asignarRol(gh.login);
    const token = jwt.sign(
      { sub: String(gh.id), usuario: gh.login, rol },
      process.env.SECRET_KEY,
      { expiresIn: '1h' }
    );
    res.redirect(`/#token=${token}`);
  } catch (e) {
    res.status(500).json({ error: 'Error en el login externo' });
  }
});

// Estado del usuario (para probar y para la interfaz)
router.get('/me', verificarToken, (req, res) => res.json(req.user));

module.exports = router;