# Pruebas con Postman

## Variables

Crea un Environment en Postman con:

```text
baseUrl = http://localhost:3000
eventId =
orderId =
userId =
imageId =
challengeToken =
otpCode =
```

Todas las peticiones JSON deben usar:

```text
Content-Type: application/json
```

Postman guarda automáticamente las cookies `httpOnly` devueltas por el login. Las rutas privadas usan esa sesión; no hay que copiar tokens desde el cuerpo. Son públicas `/health`, `/api/v1/auth/*`, `/uploads`, las rutas GET de `/api/v1/shop` y la lectura de comentarios por salida. Las escrituras de comentarios, el carrito y la compra requieren sesión.

Usa el login de administrador o usuario en el mismo Postman cookie jar para comprobar los permisos de cada rol.

Las respuestas correctas de la API tienen `{ "success": true, "message": "...", "data": ... }` (los listados paginados incluyen además `pagination`). Los errores tienen `{ "success": false, "message": "...", "error": { "code": "...", "message": "...", "details": ... } }`.

---

## 1. Health check

**GET**

```text
{{baseUrl}}/health
```

Respuesta esperada:

```json
{
  "status": "ok",
  "service": "trail-running-api"
}
```

---

## 2. Login

### Admin

**POST** `{{baseUrl}}/api/v1/auth/login`

```json
{
  "email": "admin@mudandpace.com",
  "password": "<TU_PASSWORD>"
}
```

Postman guarda la cookie de refresh del administrador. Ejecuta también `POST /api/v1/auth/refresh` para obtener su cookie de acceso antes de probar rutas privadas.

### Usuario normal

**POST** `{{baseUrl}}/api/v1/auth/login`

```json
{
  "email": "user@mudandpace.com",
  "password": "<TU_PASSWORD>"
}
```

Postman guarda las cookies de acceso y refresh del usuario.

La respuesta tiene esta forma:

```json
{
  "success": true,
  "message": "Sesión iniciada correctamente",
  "data": {
    "refreshExpiresAt": "...",
    "user": { "_id": "...", "email": "...", "role": "ADMIN" }
  }
}
```

Guarda `data.user._id` en `userId`.

---

## 3. Registro, recuperación y login con OTP

### Registro

**POST** `{{baseUrl}}/api/v1/users/register`

```json
{
  "name": "Usuario Prueba",
  "email": "prueba@example.com",
  "password": "<TU_PASSWORD>"
}
```

La respuesta es `201`. El correo de bienvenida se envía en segundo plano con Resend: si falla, el registro no se cancela.

### Olvido de contraseña

**POST** `{{baseUrl}}/api/v1/auth/forgot-password`

```json
{
  "email": "prueba@example.com"
}
```

La respuesta es siempre `200` con el mismo mensaje, exista o no el email. El código OTP de 6 dígitos llega por correo y caduca en 10 minutos.

### Reset de contraseña

**POST** `{{baseUrl}}/api/v1/auth/reset-password`

```json
{
  "email": "prueba@example.com",
  "code": "{{otpCode}}",
  "password": "<NUEVA_PASSWORD>"
}
```

Máximo 5 intentos por código. Al completarse se invalida el OTP y se cierran las sesiones anteriores.

### Guardar WhatsApp para el login con OTP

**PATCH** `{{baseUrl}}/api/v1/profile/me`

```json
{
  "whatsappPhone": "+34600111222"
}
```

Debe estar en formato E.164. Si no hay número, el OTP de login se envía por correo.

### Login con OTP tras 3 fallos

1. Falla `/api/v1/auth/login` tres veces con la misma cuenta:

```json
{
  "email": "prueba@example.com",
  "password": "<PASSWORD_INCORRECTA>"
}
```

La tercera respuesta es `200` con `data.otpRequired: true`, `challengeToken`, `expiresAt` y `delivery` (`whatsapp` o `email`). Guarda `data.challengeToken` en `{{challengeToken}}`.

2. Introduce el código recibido:

**POST** `{{baseUrl}}/api/v1/auth/login/verify-otp`

```json
{
  "challengeToken": "{{challengeToken}}",
  "code": "{{otpCode}}"
}
```

La respuesta es igual que un login correcto (cookies + `data.user`). El OTP caduca en 5 minutos, admite 5 intentos y solo se reenvía tras 60 segundos. Si `delivery` es `email`, la respuesta incluye `notice: "WHATSAPP_NOT_AVAILABLE"`.

---

## 4. Usuarios y perfil

Usa la cookie de sesión del rol correspondiente. Un `USER` solo puede acceder a su propio `userId`.

### Obtener usuario

**GET** `{{baseUrl}}/api/v1/users/{{userId}}`

### Actualizar usuario

**PATCH** `{{baseUrl}}/api/v1/users/{{userId}}`

```json
{
  "name": "Nombre Actualizado"
}
```

### Obtener perfil

**GET** `{{baseUrl}}/api/v1/users/{{userId}}/profile`

### Actualizar perfil

**PATCH** `{{baseUrl}}/api/v1/users/{{userId}}/profile`

```json
{
  "firstName": "Usuario",
  "lastName": "Prueba",
  "city": "Barcelona",
  "country": "España"
}
```

---

## 5. Eventos

### Listar

**GET** `{{baseUrl}}/api/v1/events`

Con filtros:

```text
{{baseUrl}}/api/v1/events?status=published&categoryId=ID&locationId=ID&minDistance=20&maxDistance=100
```

Filtros disponibles: `status` (`published`, `draft`, `all`), `categoryId`, `locationId`, `hostId`,
`minDistance`, `maxDistance`, `fromDate`, `toDate`, `isActive`.

### Detalle

**GET** `{{baseUrl}}/api/v1/events/{{eventId}}`

**GET** `{{baseUrl}}/api/v1/events/slug/montgo-circular`

### Crear (solo ADMIN)

**POST** `{{baseUrl}}/api/v1/events`

```json
{
  "name": "Evento de prueba 2027",
  "sku": "TEST-2027",
  "description": "Evento creado desde Postman.",
  "hostId": "665a1b2c3d4e5f60718293b5",
  "categoryId": "665a1b2c3d4e5f60718293c6",
  "locationId": "665a1b2c3d4e5f60718293d7",
  "startDate": "2027-06-12T07:00:00.000Z",
  "endDate": "2027-06-12T19:00:00.000Z",
  "distanceKm": 42,
  "elevationGain": 2500,
  "price": 50,
  "variants": [
    { "name": "20K", "distanceKm": 20, "elevationGain": 1200, "price": 35 },
    { "name": "50K", "distanceKm": 50, "elevationGain": 2800, "price": 65 },
    { "name": "100K", "distanceKm": 100, "elevationGain": 5200, "price": 110 }
  ],
  "status": "draft"
}
```

`variants` es obligatorio, se guarda dentro del evento y debe tener al menos 3 modalidades. Guarda el `_id` devuelto en `eventId`.

### Actualizar (solo ADMIN)

**PUT** `{{baseUrl}}/api/v1/events/{{eventId}}`

```json
{
  "name": "Evento de prueba actualizado",
  "distanceKm": 45,
  "elevationGain": 2700
}
```

### Publicar / despublicar (solo ADMIN)

**PATCH** `{{baseUrl}}/api/v1/events/{{eventId}}/publish`

**PATCH** `{{baseUrl}}/api/v1/events/{{eventId}}/unpublish`

### Papelera (solo ADMIN)

**PATCH** `{{baseUrl}}/api/v1/events/{{eventId}}/soft-delete`

o

**DELETE** `{{baseUrl}}/api/v1/events/{{eventId}}`

Listar papelera:

**GET** `{{baseUrl}}/api/v1/events/deleted`

Restaurar:

**PATCH** `{{baseUrl}}/api/v1/events/{{eventId}}/restore`

Eliminar definitivamente:

**DELETE** `{{baseUrl}}/api/v1/events/{{eventId}}/permanent`

### Imágenes (solo ADMIN)

Listar:

**GET** `{{baseUrl}}/api/v1/events/{{eventId}}/images`

Subir (form-data, campo `images`, hasta 8):

**POST** `{{baseUrl}}/api/v1/events/{{eventId}}/images`

Marcar portada:

**PATCH** `{{baseUrl}}/api/v1/events/{{eventId}}/images/{{imageId}}/cover`

Eliminar:

**DELETE** `{{baseUrl}}/api/v1/events/{{eventId}}/images/{{imageId}}`

---

## 6. Referencias

Requieren token.

**GET** `{{baseUrl}}/api/v1/references/categories`

**GET** `{{baseUrl}}/api/v1/references/locations`

**GET** `{{baseUrl}}/api/v1/references/hosts`

---

## 7. Tienda y comentarios públicos

Estas peticiones deben funcionar sin cookie de sesión:

**GET** `{{baseUrl}}/api/v1/shop/events`

**GET** `{{baseUrl}}/api/v1/shop/events/{{eventSlug}}`

**GET** `{{baseUrl}}/api/v1/shop/events/{{eventSlug}}/departures`

**GET** `{{baseUrl}}/api/v1/departures/{{departureId}}/comments`

Las operaciones que escriben comentarios sí requieren sesión.

---

## 8. Checkout y pago Stripe

Crear el checkout desde el carrito devuelve el `orderId`; guárdalo en `{{orderId}}`. La creación del PaymentIntent y su confirmación usan exclusivamente las rutas `payments_stripe`; no existe un alias de confirmación bajo `/checkout`.

**POST** `{{baseUrl}}/api/v1/payments_stripe/{{orderId}}/intent`

```json
{}
```

Confirma en Stripe.js y después notifica la confirmación al backend:

**POST** `{{baseUrl}}/api/v1/payments_stripe/{{orderId}}/confirm`

Header: `Idempotency-Key: <UUID único para esta confirmación>`

```json
{}
```

---

## 9. Comprobaciones de permisos

- Sin token en `/api/v1/events` → `401 AUTHENTICATION_REQUIRED`.
- Cookie de sesión de `USER` en `/api/v1/events/deleted` → `403 FORBIDDEN`.
- Cookie de sesión de `USER` en `POST /api/v1/events` → `403 FORBIDDEN`.
- Cookie de sesión de `USER` en `/api/v1/users/{{otroUserId}}` → `403 FORBIDDEN`.
- Token manipulado o caducado → `401 INVALID_TOKEN` / `401 TOKEN_EXPIRED`.
- Login de usuario no verificado → `403 EMAIL_NOT_VERIFIED`.
