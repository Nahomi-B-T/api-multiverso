# API del Multiverso (RA Unidad IV: Docker, pruebas y liberación)

API REST en Node.js + Express para gestionar héroes y misiones del multiverso (datos en memoria). Incluye inicio de sesión con GitHub (OAuth), emisión y validación de JWT y control de acceso por roles (agente, comandante y director). Esta versión añade su contenerización con Docker, pruebas automatizadas sobre el contenedor y la documentación de liberación.

## Requisitos

- Docker Desktop (probado con Docker 29.10.1)
- Node.js 20 o superior (solo para ejecutar los scripts de prueba desde la computadora)
- Una OAuth App de GitHub (Settings, Developer settings, OAuth Apps)

## Estructura del proyecto

```
api-multiverso/
├── Dockerfile
├── .dockerignore
├── .env.example        (plantilla sin secretos)
├── .env                (local, NO se sube al repositorio)
├── server.js
├── data/db.js
├── middleware/auth.js
├── routes/ (auth.js, heroes.js, misiones.js)
├── public/index.html
└── test/ (api.test.js, carga.js)
```

## Configuración de variables de entorno

1. Copia la plantilla y completa los valores reales:

```cmd
copy .env.example .env
```

2. Variables:

| Variable | Descripción |
|---|---|
| `PORT` | Puerto del servidor dentro del contenedor (3000) |
| `SECRET_KEY` | Clave para firmar y verificar los JWT |
| `GITHUB_CLIENT_ID` | Client ID de la OAuth App |
| `GITHUB_CLIENT_SECRET` | Client Secret de la OAuth App |
| `GITHUB_CALLBACK_URL` | `http://localhost:3000/auth/github/callback` (debe coincidir con la OAuth App) |
| `DIRECTORES` | Usuarios de GitHub con rol director, separados por comas |
| `COMANDANTES` | Usuarios de GitHub con rol comandante, separados por comas |

Para generar una `SECRET_KEY` segura:

```cmd
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

El archivo `.env` no se versiona (`.gitignore`) ni entra a la imagen (`.dockerignore`). Los secretos llegan al contenedor solo al ejecutarlo, con `--env-file`.

## Construcción de la imagen (docker build)

```cmd
docker build -t api-multiverso:v1.1 -t api-multiverso:latest .
```

La versión `v1.0` corresponde a la primera contenerización y `v1.1` al cambio verificado con regresión (ver sección de liberación). Para construir una versión anterior, haz checkout de su etiqueta de Git:

```cmd
git checkout v1.0
docker build -t api-multiverso:v1.0 .
```

## Ejecución del contenedor (docker run)

```cmd
docker run -d --name api-multiverso --env-file .env -e APP_VERSION=v1.1 -p 3000:3000 api-multiverso:v1.1
```

- `-d`: ejecuta en segundo plano.
- `--env-file .env`: pasa las variables de entorno sin copiar el archivo a la imagen.
- `-p 3000:3000`: publica el puerto 3000 del contenedor en el puerto 3000 de la computadora.
- `-e APP_VERSION`: versión que reporta el endpoint `/health`.

Verificación:

```cmd
docker ps
docker logs api-multiverso
curl http://localhost:3000/health
```

La aplicación y la interfaz web quedan disponibles en `http://localhost:3000`. Comandos útiles:

```cmd
docker logs -f api-multiverso     (ver logs en vivo)
docker stop api-multiverso        (detener)
docker rm -f api-multiverso       (eliminar el contenedor)
```

## Endpoints principales

| Endpoint | Acceso | Respuestas |
|---|---|---|
| `GET /health` | Público | 200 |
| `GET /auth/github` y `/auth/github/callback` | Público | Redirección y emisión del JWT |
| `GET /auth/me` | Token válido | 200, 401 |
| `GET /api/heroes`, `/api/heroes/:id` | Público | 200, 404 |
| `POST /api/heroes` | Comandante o director | 201, 400, 401, 403 |
| `PUT /api/heroes/:id` | Comandante o director | 200, 400, 404, 401, 403 |
| `GET /api/misiones`, `/api/misiones/:id` | Público | 200, 404 |
| `POST /api/misiones` | Comandante o director | 201, 400, 401, 403 |
| `PATCH /api/misiones/:id/asignar` | Solo director | 200, 400, 404, 401, 403 |

## Pruebas sobre el servicio en contenedor

Con el contenedor corriendo y el servidor local apagado:

```cmd
node test\api.test.js
node test\carga.js
```

- `test/api.test.js` (pruebas funcionales y de integración): firma tokens de prueba con la `SECRET_KEY` del `.env`, igual a la que recibió el contenedor, y verifica 21 casos: lectura pública, redirección de login, JWT sin token, alterado y expirado (401), roles insuficientes (403), validaciones (400), recursos inexistentes (404) y operaciones exitosas (200 y 201). Termina con código distinto de cero si alguna falla.
- `test/carga.js` (carga básica): 300 peticiones válidas y 600 con entradas inválidas (token inválido, recurso inexistente y JSON malformado), con concurrencia de 10.
- Además se revisaron `docker logs`, `docker stats` y `docker ps` durante las pruebas.

## Liberación del software

### Pruebas ejecutadas

| Prueba | Resultado |
|---|---|
| Funcionales y de integración sobre v1.0 | 20 de 20 pasaron |
| Regresión sobre v1.1 (mismas 20 más la del cambio) | 21 de 21 pasaron |
| Carga: `GET /api/heroes`, 300 peticiones | Todas 200; promedio 21 ms, p95 46 ms, máximo 124 ms |
| Carga: token inválido, 200 peticiones | Todas 401; promedio 18 ms, p95 26 ms |
| Carga: recurso inexistente, 200 peticiones | Todas 404; promedio 15 ms, p95 21 ms |
| Carga: JSON malformado, 200 peticiones | Todas 400; promedio 17 ms, p95 30 ms |
| `docker stats` después de la carga | CPU 0.00 %, memoria 32.69 MiB, contenedor estable |

### Cambio verificado tras reconstruir

Entre `v1.0` y `v1.1` se hizo un cambio controlado en `server.js`:

1. Se agregó un registro de peticiones (método, ruta, código y tiempo) para poder revisar el comportamiento en `docker logs`.
2. Se agregó el endpoint `GET /health`, que devuelve estado, versión y tiempo de actividad.

Se reconstruyó la imagen (`v1.1`), se recreó el contenedor y se repitió la suite de pruebas: las 20 pruebas anteriores siguieron pasando y la nueva (`/health`) también, por lo que no hubo regresiones.

La revisión de logs detectó un defecto: el registro mostraba la ruta relativa al router (por ejemplo `GET /` en lugar de `GET /api/heroes`). Se corrigió usando `req.originalUrl` sin la cadena de consulta (`?...`), lo que además evita registrar el código temporal de OAuth. Se reconstruyó `v1.1`, se repitieron las 21 pruebas (todas pasaron) y los logs quedaron correctos.

### Políticas aplicadas

- **Control de versiones:** Git con commits descriptivos y etiquetas anotadas `v1.0` y `v1.1`, publicadas en GitHub.
- **Separación de configuración y secretos:** `.env` real fuera del repositorio y de la imagen (`.gitignore` y `.dockerignore`), `.env.example` sin valores reales y variables inyectadas con `--env-file` en cada entorno. Cada entorno (local, pruebas, producción) debe usar su propio `.env` con su propia `SECRET_KEY` y sus propias credenciales de OAuth.
- **Versionado de imágenes:** etiquetas `v1.0`, `v1.1` y `latest`. `latest` siempre apunta a la versión más reciente y las versiones anteriores se conservan para volver atrás.
- **Seguridad del contenedor:** imagen base `node:20-alpine`, dependencias instaladas con `npm ci --omit=dev` y proceso ejecutado como usuario `node`, sin privilegios de administrador.
- **Control de acceso:** JWT con expiración de 1 hora y verificación de roles en el servidor (401 sin identidad válida, 403 sin permiso).
- **Registros sin datos sensibles:** los logs no incluyen tokens ni cadenas de consulta.

### Herramientas empleadas

- **Docker Desktop:** construcción de imágenes y ejecución del contenedor (`docker build`, `docker run`, `docker ps`, `docker logs`, `docker stats`).
- **Scripts de prueba propios** (Node.js, `fetch` y `jsonwebtoken`): pruebas automatizadas funcionales, de regresión y de carga.
- **Postman:** pruebas manuales de la Unidad III y verificación del flujo de inicio de sesión con GitHub.
- **curl:** comprobación del endpoint `/health`.
- **Git y GitHub:** control de versiones, etiquetas y publicación del código.
- **Visual Studio Code:** edición del código.

### Cómo queda publicada la aplicación

La aplicación se ejecuta como un contenedor Docker que publica el puerto 3000 (`-p 3000:3000`). Se accede en `http://localhost:3000` y su estado se consulta en `http://localhost:3000/health`. Para llevarla a otro servidor, ese entorno debe tener su propio `.env` y la imagen se obtiene de un registro de imágenes (por ejemplo Docker Hub) o se construye desde el repositorio con `docker build`; después se ejecuta el mismo `docker run` con su `--env-file`. En un servidor real también habría que actualizar `GITHUB_CALLBACK_URL` y la OAuth App con la URL pública y servir la aplicación por HTTPS. En esta práctica solo se ejecutó en entorno local.
