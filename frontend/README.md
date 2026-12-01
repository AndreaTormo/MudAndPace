# Mud and Pace — Frontend

Aplicación Angular 18 para consultar y administrar eventos de trail running, con autenticación JWT,
perfil de usuario y control de acceso por roles. Consume todas las APIs a través del gateway en
`http://localhost:4000/api/v1` (que enruta a la API Express y al servidor de IA).

## Requisitos

- Node.js 18 o superior con npm
- El gateway levantado en `http://localhost:4000` (ver `../api_gateway`)
- La API y MongoDB levantados en `http://localhost:3000` (ver `../backend`)
- El servidor de IA levantado en `http://localhost:3001` (ver `../backend_agent_ia`)

## Instalación

```bash
npm install
```

## Desarrollo

```bash
npm start
```

Arranca `ng serve` en `http://localhost:4200/` y recarga al guardar cambios. Todas las llamadas
salen desde el navegador hacia `http://localhost:4000` (CORS habilitado en el gateway para el puerto 4200).

## Build de producción

```bash
npm run build
```

Los artefactos quedan en `dist/trail_running_frontend_v3/`.

## Scripts

| Comando         | Descripción                              |
| --------------- | ---------------------------------------- |
| `npm start`     | Servidor de desarrollo (`ng serve`)      |
| `npm run build` | Build de producción (`ng build`)         |

## Estructura

```text
src/
├── environments/            environment.ts (producción) y environment.development.ts
├── styles.css               Tailwind + helpers (.form-*, .button-*, .badge*)
└── app/
    ├── core/
    │   ├── guards/          auth.guard (authGuard + guestGuard) y admin.guard (adminGuard)
    │   ├── interceptors/    loading + auth (Bearer, expiración, endpoints auth) + error (SweetAlert2 en español)
    │   ├── models/          interfaces de API, auth y eventos
    │   ├── services/        ApiService, AuthService, UserService, EventService y ReferenceService
    │   └── stores/          AuthStore, EventsStore y EventImagesStore (signals)
    ├── features/
    │   ├── auth/            layout, rutas y páginas de login/registro/verificación/reset
    │   ├── events/          componentes y páginas de eventos
    │   └── profile/         perfil del usuario autenticado
    ├── layouts/main-layout/ navbar + sidebar + <router-outlet>
    └── shared/              componentes y utilidades compartidas
```

Flujo de datos: página → store → service → `ApiService` → `HttpClient`; los componentes hijos solo
reciben inputs/emiten outputs.

## Rutas

| Ruta | Acceso | Descripción |
|---|---|---|
| `/auth/login` | Público (`guestGuard`) | Login |
| `/auth/register` | Público (`guestGuard`) | Registro |
| `/auth/verify-email` | Público | Verificación de email |
| `/auth/forgot-password` | Público (`guestGuard`) | Solicitar reset |
| `/auth/reset-password` | Público | Nueva contraseña |
| `/` | Autenticado | Redirige a `/shop` |
| `/shop` | Autenticado | Landing con hero |
| `/events` | `ADMIN` | Listado |
| `/events/:id` | `ADMIN` | Detalle |
| `/events/create` | `ADMIN` | Crear evento |
| `/events/:id/edit` | `ADMIN` | Editar evento |
| `/events/trash` | `ADMIN` | Papelera |
| `/profile` | Autenticado | Perfil |

Los usuarios `USER` solo acceden a `/shop/**` y `/profile`; cualquier otra ruta se redirige a `/shop`.

## Autenticación

- `AuthStore` no guarda la sesión en `localStorage`: `bootstrap()` (APP_INITIALIZER) llama a `POST /auth/refresh` y hidrata `user`, `canManage`, `expiresAt` y `refreshExpiresAt` desde el servidor antes de los guards.
- Las cookies httpOnly las envía el navegador (`withCredentials: true`). En un 401: login/registro y `/auth/refresh` no reintentan; logout limpia; el resto renueva una vez, reenvía la petición y, si falla, llama a `terminateSession()` y redirige a `/auth/login` con `returnUrl`.
- Expiración por timer en cliente: el access se renueva cada hora; al llegar a `refreshExpiresAt` (7d) se llama a `POST /auth/logout`, se limpia el estado y se marca `sessionExpired`; `MainLayout` redirige con `returnUrl`.
- `errorInterceptor` traduce los errores de la API al español (401/403, red, timeout, respuestas inválidas, details de Zod); `/auth/refresh` y `/auth/logout` son silenciosos.
- `AuthStore.isAuthenticated()` exige estado hidratado y `expiresAt` y `refreshExpiresAt` futuros.
- La UI oculta las acciones de administración a `USER`, pero la autorización real está en la API.

## Variables de entorno

`src/environments/environment.ts` (producción) y `environment.development.ts`, intercambiadas con
`fileReplacements` en `angular.json`:

| Clave            | Valor                              | Uso                                        |
| ---------------- | ---------------------------------- | ------------------------------------------ |
| `production`     | `true` / `false`                   | Modo de compilación                        |
| `API_URL`        | `http://localhost:4000/api/v1`     | Base de los endpoints de la API (gateway)  |
| `AI_API_URL`     | `http://localhost:4000/api/v1`     | Base del asistente y del clima (gateway)   |
| `requestTimeout` | `10000` (ms)                       | Timeout de cada petición en `ApiService`   |

## Funcionalidades

- Login, registro, verificación de email, reenvío, olvido y reset de contraseña.
- Perfil editable: nombre, datos personales, avatar por URL o subida de foto y logout. El navbar y el perfil reflejan el cambio al instante.
- Carrito de salidas en la navbar (icono con contador y panel lateral): añadir desde el detalle, cambiar cantidades y vaciar. La compra todavía no está implementada.
- Listado de eventos con filtros (estado, categoría, ubicación, distancia, fechas) y búsqueda por ID
  hexadecimal de 24 caracteres.
- Selector `Lista | Calendario` en `/events` solo para `ADMIN`. El calendario es mensual en escritorio
  y agenda en móvil, muestra los eventos de varios días en cada fecha y enlaza al detalle.
- Alta y edición de eventos solo para `ADMIN`. Desde el dashboard solo se editan `name`, `description`,
  `categoryId`, `locationId`, `distanceKm` y `elevationGain`.
- Detalle con caché, mapa de ubicación (OpenStreetMap embebido) y características técnicas.
- Publicar/despublicar, borrado lógico y recuperación, con confirmación SweetAlert2.
- Papelera con restauración y eliminación definitiva, solo para `ADMIN`.
- Manejo centralizado de errores, estados de carga, errores y resultados vacíos.
- Todos los componentes usan `ChangeDetectionStrategy.OnPush` y signals.
