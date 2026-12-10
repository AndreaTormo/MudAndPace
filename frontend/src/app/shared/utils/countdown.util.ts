export function remainingMs(
  expiresAt: string | Date | null | undefined,
  nowMs: number
): number {
  if (!expiresAt) return 0;
  const target = expiresAt instanceof Date ? expiresAt.getTime() : new Date(expiresAt).getTime();
  if (!Number.isFinite(target)) return 0;
  return Math.max(0, target - nowMs);
}

export function isExpiredAt(
  expiresAt: string | Date | null | undefined,
  nowMs: number
): boolean {
  return remainingMs(expiresAt, nowMs) <= 0;
}

export function formatRemainingTime(
  expiresAt: string | Date | null | undefined,
  nowMs: number
): string {
  const ms = remainingMs(expiresAt, nowMs);
  if (ms <= 0) return '00:00';
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
