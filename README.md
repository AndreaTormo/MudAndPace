<div align="center">

##  ⛰️ MUD AND PACE

<br>
<br>

![Estado](https://img.shields.io/badge/Estado-En%20desarrollo-E0A526?style=for-the-badge&logo=github&logoColor=white)
![Trail Running](https://img.shields.io/badge/Trail%20Running-8B5A2B?style=for-the-badge&logo=strava&logoColor=white)
![Montaña](https://img.shields.io/badge/Monta%C3%B1a-4A6741?style=for-the-badge&logo=mountdotcom&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT-C2793A?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

</div>

---

MudAndPace es una plataforma web centrada en el mundo del trail running, concebida para explorar experiencias de montaña y acercar a los corredores a la emoción de las carreras de trail, inspiradas en circuitos como UTMB World Series y Golden Trail World Series (GTWS).

El proyecto está desarrollado con **Angular 18** para el frontend, una **API REST con Node.js, Express y MongoDB (replica set `rs0`)** para el backend principal, un **servidor de IA** (Groq + Open-Meteo) y un **API Gateway** en Express. Incluye tienda de experiencias y salidas, carrito con idempotencia, reservas temporales de 15 minutos con Stripe y pagos simulados, comentarios con moderación y analítica de sentimiento.

## ✨ Funcionalidades

### Frontend
- Autenticación con cookies `httpOnly`, refresco automático de sesión, perfil editable con avatar (URL o subida de imagen) y logout.
- Guards `authGuard`, `adminGuard` y `guestGuard`; interceptores para refresco de sesión ante `401` (con `returnUrl`), loading y errores en español.
- Tienda (`/shop`, `/shop/experiences`) con detalle de salidas, plazas disponibles, valoraciones y comentarios.
- Cesta (`/shop/cart`) con formulario de participantes (validación de DNI/NIE/pasaporte), cuenta atrás en vivo de los 15 minutos de reserva y recuperación de reservas pendientes tras recargar la página.
- Mis reservas (`/bookings`) con filtros, cuenta atrás en vivo y pago pendiente con Stripe.
- Vista de calendario mensual en `/events` solo para `ADMIN`, con agenda en móvil y eventos de varios días.
- Eventos con al menos 3 modalidades propias (`variants`) con distancia, desnivel y precio; detalle con mapa OpenStreetMap.
- Panel de administración: gestión de eventos y salidas (con papelera y restauración), categorías, organizadores, ubicaciones, usuarios (rol y activación), pedidos/reservas, moderación de comentarios (`/admin/comments`), perfiles (`/admin/profiles`) y analítica de sentimiento (`/admin/analytics`).
- Gestión del estado con Angular Signals y componentes standalone con `ChangeDetectionStrategy.OnPush`.

### Backend
- Autenticación JWT (`access_tokens` y `refresh_tokens` en MongoDB), RBAC (`USER`/`ADMIN`) y ABAC para usuarios, perfiles y pedidos.
- API REST para eventos, salidas (`departures`), referencias, tienda, comentarios y valoraciones.
- Carrito con control de concurrencia optimista (`X-Expected-Version`) e `Idempotency-Key`.
- Checkout transaccional con reserva temporal de plazas (`15 min`), asignación de dorsales (`bibNumber`), prevención de DNI duplicado por salida y cancelación voluntaria.
- Pagos con Stripe (`PaymentIntent`, confirmación idempotente, webhook firmado, cancelación de intents expirados y reembolso automático si un cobro llega tras expirar la reserva) + PayPal y Google Pay simulados en desarrollo.
- Integridad referencial entre eventos, salidas, pedidos, tickets y carrito (bloqueo de borrado con reservas activas/históricas).
- Worker periódico (`BookingExpirationService`) que libera plazas y cancela pedidos vencidos cada 60 s.
- Validación estricta con Zod (`.strict()`) y Mongoose, rate limiting, Helmet, CORS y logging con Morgan.

## 🧰 Tecnologías

| Área | Tecnologías |
|---|---|
| Frontend | Angular 18, TypeScript, HTML, CSS |
| Estado y formularios | Angular Signals, Reactive Forms |
| Estilos e interfaz | Tailwind CSS, SweetAlert2 |
| Mapas | OpenStreetMap embebido (sin dependencias) |
| Backend | Node.js, Express |
| Base de datos | MongoDB, Mongoose |
| Autenticación | JWT, bcryptjs |
| Validación | Zod |
| Middleware y utilidades | Helmet, Morgan, express-rate-limit |
| Comunicación | API REST sobre HTTP |

## 🏗️ Arquitectura

MudAndPace está dividido en cuatro aplicaciones npm independientes orquestadas desde la raíz:

```text
MudAndPace/
├── api_gateway/           # Gateway Express (puerto 4000)
├── backend/               # API Express + Mongoose (puerto 3000)
│   └── src/
│       ├── config/        # Acceso a la conexión de base de datos
│       ├── database/      # Conexión, índices, migraciones y seeders
│       ├── controllers/   # Controladores HTTP
│       ├── middlewares/   # Auth, RBAC, idempotencia, validación, uploads y errores
│       ├── models/        # Modelos de Mongoose
│       ├── repositories/  # Acceso a datos y operaciones atómicas
│       ├── routes/        # Endpoints de la API
│       ├── services/      # Lógica de negocio, checkout, pagos y expiración
│       ├── utils/         # Transacciones, JWT, AppError, Stripe, slugify, sku…
│       ├── validators/    # Esquemas Zod
│       ├── app.js
│       ├── migrate.js     # npm run migrate; ejecución explícita
│       └── seed.js        # npm run seed; ejecución explícita
├── backend_agent_ia/      # Asistente Groq + clima + sentimiento (puerto 3001)
└── frontend/              # App Angular 18 standalone (puerto 4200)
    └── src/
        ├── environments/  # Configuración por entorno
        └── app/
            ├── core/      # Guards, interceptors, models, services y stores (Signals)
            ├── features/  # auth, shop, bookings, events, profile, admin
            ├── layouts/
            └── shared/
```

### Flujo de datos

En el frontend, las páginas interactúan con stores de signals, que utilizan los servicios y `ApiService` para realizar peticiones HTTP mediante `HttpClient`. El backend recibe las peticiones a través de sus rutas, aplica autenticación/autorización, ejecuta la lógica de negocio y accede a MongoDB mediante repositorios y modelos de Mongoose.

## ⚙️ Requisitos

- Node.js 18 o superior y npm.
- MongoDB 6 o superior configurado como replica set `rs0` (requerido por las transacciones del carrito y checkout) o Docker.
- Los paquetes del frontend y del backend instalados.

## 🚀 Instalación y ejecución

`npm start` arranca MongoDB automáticamente si el puerto 27017 no responde (`mongodb://localhost:27017/trail_running`, replica set `rs0`, obligatorio para las transacciones del carrito, checkout y pagos), sin necesidad de administrador. Si tienes el servicio `MongoDB` de Windows corriendo en modo standalone, detenlo antes (`Stop-Service MongoDB` en PowerShell administrador) para que pueda iniciarse `rs0`. Para gestionarlo por separado:

```bash
npm run mongo:local:start   # arranca el mongod local en .mongo/
npm run mongo:local:stop    # lo detiene
npm run mongo:status        # debe indicar rs0 PRIMARY
```

Si no tienes MongoDB instalado, Docker es una alternativa opcional: `npm run mongo:up` (y `npm run mongo:down` para apagarlo). No uses el servicio local y Docker a la vez, comparten el puerto 27017.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Revisa `.env` y configura, como mínimo, `MONGODB_URI` y `JWT_SECRET`. La API no arranca sin `JWT_SECRET`.

```bash
npm run migrate   # migraciones explícitas; no se ejecutan al arrancar la API
npm run seed      # carga destructiva de datos de ejemplo; no se ejecuta al arrancar la API
npm run dev
```

La API estará disponible en `http://localhost:3000`.

### 2. Servidor de IA

```bash
cd backend_agent_ia
npm install
cp .env.example .env
npm run dev
```

Configura `GROQ_API_KEY` en `backend_agent_ia/.env`. El asistente y el clima estarán disponibles en `http://localhost:3001/api/v1/agent` (health en `http://localhost:3001/health`).

### 3. API Gateway

```bash
cd api_gateway
npm install
cp .env.example .env
npm run dev
```

Escucha en `http://localhost:4000`. Enruta `/api/v1/agent/**` al servidor de IA (3001) y el resto de `/api/v1/**` y `/uploads/**` a la API principal (3000). `GET /health` comprueba ambos servicios. Desde la raíz del repo, `npm start` levanta gateway, API, IA y frontend a la vez.

### 4. Datos de ejemplo (opcional)

```bash
cd backend
npm run seed
```

El seed repuebla eventos, salidas, hosts, categorías, ubicaciones, experiencias, imágenes, comentarios y valoraciones de ejemplo. No borra usuarios ni perfiles, pero sí el contenido existente. Deja 14 eventos, 42 salidas y 13 ubicaciones; todos los eventos incluyen al menos 3 modalidades (`UTMB Mont-Blanc 2027` usa `OCC`, `CCC` y `UTMB`, y `Val d'Aran by UTMB 2027` usa `20K`, `50K` y `100K`).

### 5. Frontend

```bash
cd frontend
npm install
npm start
```

Angular arrancará el servidor de desarrollo en `http://localhost:4200/`.

El frontend utiliza por defecto la API configurada en `src/environments/environment.development.ts`: tanto `API_URL` como `AI_API_URL` apuntan al gateway en `http://localhost:4000/api/v1`.

## 🔌 API REST

Base URL: `http://localhost:4000/api/v1` (gateway → API en `http://localhost:3000`)

Todo requiere autenticación salvo `/auth/*`, `/health` y `/uploads`. Envía el token con `Authorization: Bearer <token>`.

### Auth

| Método | Endpoint | Descripción |
|---|---|---|
| `POST` | `/auth/register` | Registro |
| `POST` | `/auth/login` | Login |
| `POST` | `/auth/verify-email` | Verifica email |
| `POST` | `/auth/resend-verification` | Reenvía verificación |
| `POST` | `/auth/forgot-password` | Solicita reset |
| `POST` | `/auth/reset-password` | Cambia contraseña |

### Usuarios

| Método | Endpoint | Acceso |
|---|---|---|
| `POST` | `/users/register` | Público; registra USER |
| `POST` | `/users` | Solo `ADMIN`; crea usuario |
| `GET` | `/users` | Solo `ADMIN`; lista usuarios |
| `GET` | `/users/:id` | Propio usuario o `ADMIN` |
| `PATCH` | `/users/:id` | Propio usuario o `ADMIN`; el rol y estado solo los cambia `ADMIN` |
| `PATCH` | `/users/:id/activation` | Solo `ADMIN`; activa o desactiva y revoca las sesiones |
| `DELETE` | `/users/:id` | Solo `ADMIN`; borrado lógico |

### Perfil

| Método | Endpoint | Acceso / Descripción |
|---|---|---|
| `GET` | `/profile/me` | Autenticado |
| `PATCH` | `/profile/me` | Autenticado |
| `POST` | `/profile/me/avatar` | Autenticado; multipart con campo `avatar` (JPG/PNG/WebP, 5 MB) |
| `GET` | `/profile` | Solo `ADMIN`; lista usuarios y perfiles |
| `GET` | `/profile/:userId` | Propio usuario o `ADMIN` |
| `PATCH` | `/profile/:userId` | Propio usuario o `ADMIN` |

### Eventos

| Método | Endpoint | Acceso / Descripción |
|---|---|---|
| `GET` | `/events` | Lista eventos y aplica filtros |
| `GET` | `/events/:id` | Obtiene un evento por ID |
| `GET` | `/events/slug/:slug` | Obtiene un evento por slug |
| `GET` | `/events/:id/images` | Imágenes del evento |
| `GET` | `/events/deleted` | Solo `ADMIN`; papelera |
| `POST` | `/events` | Solo `ADMIN`; crea |
| `PUT` | `/events/:id` | Solo `ADMIN`; actualiza |
| `PATCH` | `/events/:id/publish` | Solo `ADMIN`; publica |
| `PATCH` | `/events/:id/unpublish` | Solo `ADMIN`; pasa a borrador |
| `PATCH` | `/events/:id/soft-delete` | Solo `ADMIN`; papelera |
| `PATCH` | `/events/:id/restore` | Solo `ADMIN`; restaura |
| `DELETE` | `/events/:id` | Solo `ADMIN`; papelera |
| `DELETE` | `/events/:id/permanent` | Solo `ADMIN`; elimina definitivamente |
| `POST` | `/events/:id/images` | Solo `ADMIN`; sube imágenes |
| `PATCH` | `/events/:id/images/:imageId/cover` | Solo `ADMIN`; marca portada |
| `DELETE` | `/events/:id/images/:imageId` | Solo `ADMIN`; elimina imagen |

Filtros de listado: `status` (`published`, `draft`, `all`), `categoryId`, `locationId`, `hostId`, `minDistance`, `maxDistance`, `fromDate`, `toDate`, `isActive`.

Las modalidades se guardan en el array embebido `variants` de cada evento, con `name`, `distanceKm`, `elevationGain` y `price`. Cada evento debe tener al menos 3 modalidades. No hay endpoints propios de modalidades. Los filtros `minDistance`/`maxDistance` tienen en cuenta tanto la distancia principal como las modalidades.

### Referencias

| Método | Endpoint | Descripción |
|---|---|---|
| `GET` | `/references/categories` | Lista categorías activas |
| `GET` | `/references/locations` | Lista ubicaciones activas |
| `GET` | `/references/hosts` | Lista organizadores activos |
| `GET` | `/references/:kind/admin` | Solo `ADMIN`; lista la entidad para administración |
| `POST` | `/references/:kind` | Solo `ADMIN`; crea categoría, organizador o ubicación |
| `PATCH` | `/references/:kind/:id` | Solo `ADMIN`; actualiza la entidad |
| `DELETE` | `/references/:kind/:id` | Solo `ADMIN`; la desactiva si tiene eventos asociados; si no, la elimina |
| `PATCH` | `/references/:kind/:id/restore` | Solo `ADMIN`; restaura una entidad desactivada lógicamente |

### Tienda, Cesta, Checkout, Pagos y Reservas

| Método | Endpoint | Acceso / Descripción |
|---|---|---|
| `GET` | `/shop/events` | Catálogo público de experiencias |
| `GET` | `/shop/events/:slug` | Detalle público de experiencia |
| `GET` | `/shop/events/:slug/departures` | Salidas públicas de la experiencia |
| `GET` | `/cart` | Obtiene la cesta activa del usuario autenticado |
| `POST` | `/cart/items` | Añade salida (requiere sesión, `Idempotency-Key` y `X-Expected-Version`) |
| `PATCH` | `/cart/items/:itemId` | Cambia cantidad (`Idempotency-Key` + `X-Expected-Version`) |
| `DELETE` | `/cart/items/:itemId` | Elimina ítem (`Idempotency-Key` + `X-Expected-Version`) |
| `POST` | `/checkout` | Reserva plazas 15 min, asigna dorsales y crea pedido/pago (`Idempotency-Key` + `X-Expected-Version`) |
| `POST` | `/checkout/:orderId/cancel` | Cancela reserva `pending_payment` y libera plazas al instante |
| `POST` | `/payments_stripe/:orderId/intent` | Crea o recupera `PaymentIntent` de Stripe |
| `POST` | `/payments_stripe/:orderId/confirm` | Confirma pago Stripe (`Idempotency-Key`) |
| `POST` | `/payments_stripe/webhook/stripe` | Webhook firmado de Stripe (`succeeded`, `payment_failed`, `canceled`, `charge.refunded`) |
| `POST` | `/payments_paypal/:orderId/pay` | Pago simulado PayPal (solo dev con `ENABLE_SIMULATED_PAYMENTS=true`) |
| `POST` | `/payments_google/:orderId/pay` | Pago simulado Google Pay (solo dev con `ENABLE_SIMULATED_PAYMENTS=true`) |
| `GET` | `/bookings` | Lista reservas/tickets del usuario autenticado |
| `GET` | `/bookings/:id` | Detalle de una reserva |

### Asistente, clima y sentimiento (servidor de IA)

Base URL: `http://localhost:4000/api/v1` (gateway → IA en `http://localhost:3001`)

| Método | Endpoint | Descripción |
|---|---|---|
| `POST` | `/agent/chat` | Chat con el asistente (Groq) |
| `GET` | `/agent/weather` | Previsión meteorológica (Open-Meteo) |
| `GET` | `/agent/comments/:departureId/summary` | Resumen IA de comentarios de una salida |
| `GET` | `/agent/comments/sentiment` | Análisis de sentimiento global (solo `ADMIN`) |

Comprobación del estado de los servidores:

```text
GET http://localhost:4000/health   # gateway (comprueba ambos servicios)
GET http://localhost:3000/health
GET http://localhost:3001/health
```

## 🛡️ Validación y gestión de errores

- El backend valida los datos con Zod y Mongoose; los esquemas son `.strict()`.
- La API devuelve errores con una estructura uniforme: `{ error: { code, message, details? } }`.
- El frontend centraliza el tratamiento de errores HTTP, incluidos los de validación, auth, permisos,
  tiempos de espera y respuestas no válidas.
- Los formularios del frontend validan los campos obligatorios.

## 🔧 Configuración

### Backend

Configura las variables necesarias en `.env`:

Los orígenes permitidos para CORS se definen con `CORS_ORIGIN`; se pueden separar varios mediante comas.

### Frontend

La configuración se encuentra en:

- `src/environments/environment.ts`
- `src/environments/environment.development.ts`

La URL base de la API se define mediante `API_URL` y la del asistente mediante `AI_API_URL` (ambas apuntan al gateway), y el tiempo máximo de espera de las peticiones mediante `requestTimeout`. El gateway lee sus targets de `api_gateway/.env` (`API_TARGET`, `AI_TARGET`, `CORS_ORIGIN`, `PORT`). Los upstreams HTTPS se validan siempre con una CA pública; no hay opción para desactivar la validación TLS.

## 📦 Scripts disponibles

### Gateway

| Comando | Descripción |
|---|---|
| `npm run dev` | Inicia el gateway en modo desarrollo |
| `npm start` | Inicia el gateway con Node |
| `npm test` | Ejecuta las pruebas del gateway con `node --test` |

### Frontend

| Comando | Descripción |
|---|---|
| `npm start` | Inicia Angular en modo desarrollo |
| `npm run build` | Genera la compilación de producción |

La compilación de producción se genera en `dist/trail_running_frontend_v3/`.

### Backend

| Comando | Descripción |
|---|---|
| `npm run dev` | Inicia la API en modo desarrollo |
| `npm start` | Inicia la API con Node |
| `npm run seed` | Carga los datos de ejemplo |
| `npm test` | Ejecuta los tests unitarios y de seguridad con Jest |

### Servidor de IA (`backend_agent_ia/`)

| Comando | Descripción |
|---|---|
| `npm run dev` | Inicia el servidor IA en modo desarrollo |
| `npm start` | Inicia el servidor IA con Node |
| `npm test` | Ejecuta los tests de resumen y sentimiento con Jest |

## 🤝 Contribuciones

Si quieres contribuir al proyecto:

1. Haz un fork del repositorio.
2. Crea una rama para tu cambio.
3. Realiza los cambios y comprueba que la aplicación compila.
4. Abre un pull request.
