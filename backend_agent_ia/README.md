# backend_agent_ia

Servidor independiente del asistente virtual de MudAndPace (Groq) y de la API del clima (Open-Meteo). Escucha en el puerto **3001**, separado de la API principal (`backend/`, puerto 3000).

## Arranque

```bash
npm install
npm run dev    # nodemon
npm start      # node app.js
```

Health: `GET http://localhost:3001/health`

## Asistente

- `POST http://localhost:3001/api/v1/agent/chat` (requiere sesión, rate limit por usuario configurable con `AI_CHAT_RATE_LIMIT_WINDOW_MS` y `AI_CHAT_RATE_LIMIT_MAX`; por defecto 20 req/15 min)
- Body: `{ "message": "string", "history": [{ "role": "user|assistant", "content": "string" }] }` (`history` opcional, máx. 10; 1000 caracteres por mensaje y 6000 en total)
- Respuesta: `{ "success": true, "message": "...", "data": { "reply": "..." } }`

## Actividades

- Base: `http://localhost:3001/api/v1/agent/activities` (requiere sesión, rate limit 60 req/15 min por IP)
- `GET /estimate` estima tiempo y calorías sin guardar.
- `POST /`, `GET /`, `GET /stats`, `GET /:id`, `PATCH /:id` y `DELETE /:id`.
- Todas las rutas aceptan la cookie `user_access_token` (USER), `mp_access_token` (ADMIN) o `Authorization: Bearer <token>`. El propietario se deriva del token; el `userId` de la query/body se ignora. Los filtros de listado aceptan `eventId`, `status`, `from`, `to`, `page` y `limit`.
- Requiere MongoDB (`MONGODB_URI`) y la dependencia `mongoose`.
- Documentación detallada en `activity.md`.

## Clima

- `GET http://localhost:3001/api/v1/agent/weather` (público, rate limit 60 req/15 min por IP)
- Query: `place` o `lat`+`lon`; opcionales `elevation`, `days` (1-16) y `date` (`YYYY-MM-DD`)
- Respuesta: `{ "success": true, "message": "...", "data": { location, timezone, units, days } }`
- Usa Open-Meteo (sin API key) y caché en memoria de 30 minutos.
- Documentación detallada en `weather.md`.

## Análisis de comentarios

Los comentarios siguen viviendo en el backend principal. Este servicio solo genera el resumen y el análisis de sentimiento, y persiste sus propios resultados en `ai_comment_summaries` y `ai_sentiment_analyses` de la misma MongoDB.

- `GET http://localhost:3001/api/v1/agent/comments/:departureId/summary` (requiere sesión, rate limit por usuario configurable con `AI_SUMMARY_RATE_LIMIT_WINDOW_MS` y `AI_SUMMARY_RATE_LIMIT_MAX`; por defecto 10 req/15 min)
- `GET http://localhost:3001/api/v1/agent/comments/sentiment` (solo ADMIN, rate limit 5 req/15 min por usuario)

Query del sentimiento:

- `scope=global|departure|event` (por defecto `global`)
- `departureId` obligatorio si `scope=departure`
- `eventId` obligatorio si `scope=event`
- `includeDeleted=true` para incluir comentarios borrados (por defecto `false`)

Ambos endpoints devuelven `{ "success": true, "message": "...", "data": { ... } }`. Sin comentarios, devuelven `state: "no_data"` y no llaman a Groq. El sentimiento incluye distribución, puntuación 0-100, temas, evolución mensual y rankings con mínimo 5 comentarios.

El frontend accede a través del gateway: `GET /api/v1/agent/comments/...`. La cookie de ADMIN (`mp_access_token` por defecto) llega al servicio IA y se valida contra `JWT_SECRET`, la colección `access_tokens` (jti + hash SHA-256) y el rol del usuario.

## Variables de entorno (en `backend_agent_ia/.env`)

- `PORT` (por defecto `3001`)
- `CORS_ORIGIN` (por defecto `http://localhost:4200`)
- `MONGODB_URI` (por defecto `mongodb://localhost:27017/trail_running`)
- `GROQ_API_KEY`
- `GROQ_MODEL` (por defecto `openai/gpt-oss-120b`)
- `JWT_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE`, `AUTH_COOKIE_NAME` (para validar el acceso ADMIN al sentimiento y a las actividades)
- `USER_ACCESS_COOKIE_NAME` (por defecto `user_access_token`)
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL` (correo de bienvenida y OTP)
- `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_API_VERSION`, `WHATSAPP_OTP_TEMPLATE_NAME`, `WHATSAPP_OTP_TEMPLATE_LANG`
- `INTERNAL_API_KEY` (misma que en `backend/.env`)
- `PASSWORD_RESET_OTP_TTL_MINUTES`, `LOGIN_OTP_TTL_MINUTES`, `OTP_MAX_ATTEMPTS`, `OTP_RESEND_COOLDOWN_SECONDS`
- `LOGIN_MAX_FAILED_ATTEMPTS`, `LOGIN_MAX_IP_FAILED_ATTEMPTS`, `LOGIN_ATTEMPT_WINDOW_MINUTES`

El clima no necesita variables de entorno nuevas. Las actividades y el análisis de comentarios necesitan `MONGODB_URI`. El análisis de sentimiento necesita además `JWT_SECRET` igual que en el backend principal. Si no están definidas en `backend_agent_ia/.env`, el servicio las toma de `backend/.env` al arrancar (sin sobrescribir las propias).

## Flujos internos de autenticación

Estas rutas **no pasan por el gateway** y se protegen con la cabecera `X-Internal-Key`. Están montadas en `/internal` (por ejemplo, `http://localhost:3001/internal/login/failure`). El login actual de `backend` solo invoca las de notificaciones y recuperación de contraseña; los endpoints de login con OTP se mantienen por compatibilidad interna y ya no se llaman desde el login principal.

- `POST /internal/notifications/welcome`: correo de bienvenida con Resend (asíncrono, no bloquea el registro).
- `POST /internal/password/forgot`: genera un OTP de 6 dígitos con `crypto.randomInt`, lo guarda hasheado con bcrypt (10 min) y lo envía por correo. Respuesta genérica.
- `POST /internal/password/reset`: valida email, código, caducidad e intentos (máx. 5), actualiza la contraseña, incrementa `tokenVersion` y borra los tokens de acceso/refresh.
- `POST /internal/login/failure`: incrementa el contador por usuario y por IP. Al tercer fallo por usuario genera un OTP de login (5 min), lo envía por WhatsApp o correo y devuelve `challengeToken`.
- `POST /internal/login/success`: reinicia los contadores de acceso.
- `POST /internal/login/verify-otp`: valida `challengeToken` + código, reinicia contadores y devuelve `userId` para que `backend` emita la sesión.

Los OTP y los contadores viven en MongoDB (`verification_codes` y `login_attempts`) con índices TTL. Los tests cubren la caducidad, los contadores y los límites de intentos.

## Tests

```bash
npm test
```
