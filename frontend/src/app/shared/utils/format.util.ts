export function formatDistance(km: number): string {
  return `${km.toLocaleString('es-ES')} km`;
}

export function formatElevation(meters: number | undefined | null): string {
  if (meters === undefined || meters === null) {
    return '-';
  }
  return `${Math.round(meters).toLocaleString('es-ES')} m`;
}

export function formatDate(iso: string | undefined): string {
  if (!iso) {
    return '-';
  }
  return new Date(iso).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatDateLong(iso: string | undefined): string {
  if (!iso) {
    return '-';
  }
  return new Date(iso).toLocaleDateString('es-ES', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

export function formatTime(iso: string | undefined): string {
  if (!iso) {
    return '-';
  }
  return new Date(iso).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatPrice(amount: number | undefined | null): string {
  if (amount === undefined || amount === null) {
    return '-';
  }
  return `${amount.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

export function toDateInputValue(iso: string | undefined): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toDateTimeInputValue(iso: string | undefined): string {
  if (!iso) {
    return '';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const datePart = toDateInputValue(iso);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${datePart}T${hours}:${minutes}`;
}
