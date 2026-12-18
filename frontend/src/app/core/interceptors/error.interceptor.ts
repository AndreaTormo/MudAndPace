import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { ApiErrorBody } from '../models/api.model';

function isSilentErrorUrl(url: string): boolean {
  return (
    url.includes('/agent/weather') ||
    url.includes('/agent/activities') ||
    (url.includes('/agent/comments/') && url.endsWith('/summary')) ||
    url.includes('/auth/refresh') ||
    url.includes('/auth/logout')
  );
}

const CODE_MESSAGES: Record<string, string> = {
  DUPLICATE_COMMENT: 'Ya has publicado un comentario idéntico recientemente.',
  COMMENT_COOLDOWN: 'Espera unos segundos antes de volver a publicar un comentario.',
  COMMENT_NOT_FOUND: 'No se ha encontrado el comentario.',
  COMMENT_FORBIDDEN: 'No tienes permiso para realizar esta acción sobre el comentario.',
  COMMENT_ALREADY_REPORTED: 'Ya has reportado este comentario.',
  COMMENT_ALREADY_HIDDEN: 'El comentario ya está oculto.',
  COMMENT_ALREADY_ACTIVE: 'El comentario no está en la papelera.',
  DEPARTURE_NOT_COMPLETED: 'Podrás comentar o valorar cuando la salida haya finalizado.',
  DEPARTURE_NOT_COMMENTABLE: 'La salida no admite comentarios en este momento.',
  DEPARTURE_NOT_AVAILABLE: 'Esta salida ya no está disponible.',
  INSUFFICIENT_STOCK: 'No quedan plazas disponibles para esta salida.',
  CART_VERSION_CONFLICT: 'El carrito ha cambiado en otra pestaña. Se ha actualizado; revisa antes de repetir.',
  IDEMPOTENCY_REQUIRED: 'No se pudo identificar esta acción. Inténtalo de nuevo.',
  IDEMPOTENCY_KEY_REUSED: 'Esta acción ya se usó con otros datos. Inténtalo de nuevo.',
  IDEMPOTENCY_IN_PROGRESS: 'Hay otra petición igual en curso. Espera un momento e inténtalo de nuevo.',
  BOOKING_EXPIRED: 'La reserva ha expirado por superar el tiempo límite de pago.',
  PAYMENT_NOT_CONFIRMABLE: 'Este pago ya no puede confirmarse.',
  PAYMENT_NOT_FOUND: 'No se ha encontrado el pago solicitado.',
  BOOKING_NOT_FOUND: 'No se ha encontrado la reserva solicitada.',
  TRANSACTIONS_REQUIRED: 'Las transacciones de MongoDB son obligatorias para esta operación.',
  REFRESH_TOKEN_REUSED: 'La sesión ya no es válida. Vuelve a iniciar sesión.',
  USER_NOT_ACTIVE: 'Tu cuenta de usuario no está activa para realizar reservas.',
  EVENT_NOT_COMMENTABLE: 'El evento no admite comentarios en este momento.',
  RATING_UNAUTHENTICATED: 'Debes iniciar sesión para valorar esta salida.',
  RATING_NOT_FOUND: 'Todavía no tienes una valoración en esta salida.',
  RATING_FORBIDDEN: 'No tienes permiso para modificar esta valoración.',
  RATING_SAVE_FAILED: 'No se ha podido guardar la valoración. Inténtalo de nuevo.',
  AI_UNAVAILABLE: 'El servicio de análisis IA no está disponible ahora mismo.',
  AI_TIMEOUT: 'El análisis IA ha tardado demasiado. Inténtalo de nuevo.',
  AI_INVALID_RESPONSE: 'El servicio IA ha devuelto una respuesta inesperada.',
  DEPARTURE_HAS_ACTIVE_BOOKINGS: 'No se puede modificar o eliminar la salida porque tiene reservas activas o pendientes de pago.',
  DEPARTURE_HAS_BOOKINGS: 'No se puede eliminar definitivamente la salida porque tiene reservas o pedidos asociados.',
  EVENT_HAS_ACTIVE_BOOKINGS: 'No se puede despublicar o eliminar el evento porque tiene reservas activas o pendientes de pago.',
  EVENT_HAS_DEPARTURES_OR_BOOKINGS: 'No se puede eliminar definitivamente el evento porque tiene salidas o reservas asociadas.',
  DUPLICATE_PARTICIPANT_DOCUMENT: 'El documento del participante ya está inscrito en esta salida.',
  BOOKING_EXPIRED_REFUNDED: 'La reserva expiró antes de confirmar el pago. Se ha iniciado el reembolso automático.',
  ORDER_NOT_CANCELLABLE: 'Este pedido ya no está pendiente de pago y no se puede cancelar.'
};

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      let message = 'Se ha producido un error inesperado.';

      if ((error as { name?: string }).name === 'TimeoutError') {
        message = 'La petición ha superado el tiempo de espera. Comprueba que la API está activa.';
      } else if (error.status === 0) {
        message = 'No se puede conectar con el servidor. Comprueba que la API está en marcha.';
      } else {
        const body = error.error as ApiErrorBody | null | undefined;
        const apiError = body?.success === false ? body.error : undefined;
        const apiMessage = body?.success === false ? body.message : undefined;
        const apiCode = apiError?.code;
        const baseMessage = (apiCode && CODE_MESSAGES[apiCode]) || apiMessage;

        if (error.status === 400) {
          message = baseMessage ?? 'La solicitud no es válida.';
          const details = apiError?.details;
          if (Array.isArray(details) && details.length > 0) {
            const lines = details
              .slice(0, 8)
              .map((item) => {
                const issue = item as { path?: unknown; message?: unknown };
                const path = typeof issue.path === 'string' && issue.path ? issue.path : 'campo';
                const text = typeof issue.message === 'string' ? issue.message : 'no válido';
                return `${path}: ${text}`;
              })
              .join('\n');
            message = `${message}\n\n${lines}`;
          }
        } else if (error.status === 401) {
          message = baseMessage ?? 'Debes iniciar sesión para acceder a este recurso.';
        } else if (error.status === 403) {
          message = baseMessage ?? 'No tienes permiso para acceder a este recurso.';
        } else if (error.status === 404) {
          message = baseMessage ?? 'No se ha encontrado el recurso solicitado.';
        } else if (error.status === 409) {
          message = baseMessage ?? 'La operación entra en conflicto con el estado actual del recurso.';
        } else if (error.status >= 500) {
          message = baseMessage ?? 'Error del servidor. Inténtalo de nuevo más tarde.';
        } else {
          message = baseMessage ?? message;
        }
      }

      if (!isSilentErrorUrl(req.url)) {
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: message,
          confirmButtonColor: '#A3B18A',
          timer: 5000,
          timerProgressBar: true
        });
      }

      return throwError(() => error);
    })
  );
};
