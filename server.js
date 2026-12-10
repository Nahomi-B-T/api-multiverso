require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
app.use(express.json());

// Registro de peticiones: método, ruta, código de respuesta y tiempo
app.use((req, res, next) => {
  const inicio = Date.now();
  res.on('finish', () => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${Date.now() - inicio}ms`);
  });
  next();
});

// Estado del servicio y versión
app.get('/health', (req, res) =>
  res.json({ status: 'ok', version: process.env.APP_VERSION || 'dev', uptime: Math.round(process.uptime()) }));

app.use(express.static(path.join(__dirname, 'public')));

app.use('/auth', require('./routes/auth'));
app.use('/api/heroes', require('./routes/heroes'));
app.use('/api/misiones', require('./routes/misiones'));

app.listen(process.env.PORT || 3000, () =>
  console.log(`Servidor en http://localhost:${process.env.PORT || 3000}`));