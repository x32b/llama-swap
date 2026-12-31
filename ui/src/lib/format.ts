// Shared display formatters used across the UI.

export interface FormatDurationOptions {
  /** Number of decimal places when rendering seconds. Default 2. */
  precision?: number;
  /** When true, render durations under 1s as whole milliseconds (e.g. "850ms"). */
  subSecondMs?: boolean;
}

/** Format a millisecond duration as a human-readable string. */
export function formatDuration(ms: number, opts: FormatDurationOptions = {}): string {
  const { precision = 2, subSecondMs = false } = opts;
  if (subSecondMs && ms < 1000) {
    return `${ms.toFixed(0)} мс`;
  }
  return `${(ms / 1000).toFixed(precision)} с`;
}

/** Format a tokens-per-second value; negative values are reported as "unknown". */
export function formatSpeed(speed: number): string {
  return speed < 0 ? "неизвестно" : speed.toFixed(2) + " токенов/с";
}

/**
 * Format a token count; the server reports -1 for counts it never received,
 * those are rendered as "unknown" instead of a negative number.
 */
export function formatTokenCount(count: number): string {
  return count < 0 ? "неизвестно" : count.toLocaleString();
}

/** Format a byte count as B / KB / MB. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " Б";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " КБ";
  return (bytes / (1024 * 1024)).toFixed(1) + " МБ";
}

/** Format a hardware capacity using binary units through TiB. */
export function formatCapacity(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "Не определено";
  const units = ["Б", "КиБ", "МиБ", "ГиБ", "ТиБ"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const precision = unit < 2 || value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(precision)} ${units[unit]}`;
}

/** Format a timestamp as a local "YYYY-MM-DD HH:mm:ss" string. */
export function formatAbsoluteTime(timestamp: string): string {
  const date = new Date(timestamp);
  const datePart = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
  const timePart = [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
  return `${datePart} ${timePart}`;
}

/** Format a timestamp as a relative time or local timestamp when older than a day. */
export function formatRelativeTime(timestamp: string): string {
  const now = new Date();
  const date = new Date(timestamp);
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffInSeconds < 5) return "сейчас";
  if (diffInSeconds < 60) return `${diffInSeconds} с назад`;
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) return `${diffInMinutes} мин назад`;
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours} ч назад`;
  return formatAbsoluteTime(timestamp);
}

/**
 * Format an elapsed duration in ms as a compact uptime using the same unit
 * suffixes as formatRelativeTime, showing the two largest units:
 * "42s", "5m 12s", "2h 5m", "3d 4h".
 */
export function formatUptime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds} с`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} мин ${totalSeconds % 60} с`;
  const totalHours = Math.floor(totalMinutes / 60);
  if (totalHours < 24) return `${totalHours} ч ${totalMinutes % 60} мин`;
  return `${Math.floor(totalHours / 24)} д ${totalHours % 24} ч`;
}
