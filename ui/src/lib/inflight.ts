import type { InflightJob } from "./types";

export function requestHeader(
  headers: Record<string, string> | undefined,
  name: string
): string {
  if (!headers) return "";
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted) return value;
  }
  return "";
}

export function sessionID(
  headers: Record<string, string> | undefined,
  sessionHeaders: string[]
): string {
  for (const name of sessionHeaders) {
    const value = requestHeader(headers, name);
    if (value) return value;
  }
  return "";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  const units = ["КБ", "МБ", "ГБ", "ТБ"];
  let value = bytes / 1024;
  let unit = units[0];
  for (let i = 1; i < units.length && value >= 1024; i++) {
    value /= 1024;
    unit = units[i];
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)} ${unit}`;
}

export function liveElapsedMs(
  serverElapsedMs: number,
  receivedAtMs: number | undefined,
  nowMs: number
): number {
  return serverElapsedMs + Math.max(0, nowMs - (receivedAtMs ?? nowMs));
}

export function jobStatus(job: InflightJob): string {
  if (job.state === "completed") return "ожидание загрузки";
  if (job.state === "running") {
    return job.progress !== undefined ? `выполняется ${job.progress}%` : "выполняется";
  }
  if (job.state === "queued") return "в очереди";
  return job.state;
}

/**
 * Cancelling a finished job deletes nothing itself, but lets a waiting swap
 * stop the server that still has the result.
 */
export function cancelLabel(job: InflightJob | undefined): string {
  if (!job) return "Отменить запрос";
  return job.state === "completed" ? "Освободить модель (видео может быть потеряно)" : "Отменить задание";
}
