import type { GenerationJob } from "./types";
import { pollGenerationJob, generationRequest, withDeleteTimeout } from "./videoApi";

// The image and video APIs of stable-diffusion.cpp's sd-server.
// https://github.com/leejet/stable-diffusion.cpp/blob/master/examples/server/api.md

/** Values by request path, such as "sample_params.eta". An absent one is left to the server. */
export type SdcppSettings = Record<string, string | number | boolean>;

export interface SdcppCapabilities {
  samplers?: string[];
  schedulers?: string[];
  preview_modes?: string[];
  loras?: { name: string; path: string }[];
  output_formats_by_mode?: { vid_gen?: string[]; img_gen?: string[] };
  defaults_by_mode?: { vid_gen?: Record<string, unknown>; img_gen?: Record<string, unknown> };
  features_by_mode?: { vid_gen?: Record<string, boolean>; img_gen?: Record<string, boolean> };
}

export interface SdcppLora {
  path: string;
  multiplier: number;
  is_high_noise: boolean;
}

export interface SdcppFile {
  name: string;
  /** A data URL. */
  data: string;
}

export interface SdcppField {
  path: string;
  label: string;
  /** "list" is comma separated numbers, "toggle" is on, off or the default. */
  kind: "number" | "text" | "list" | "choice" | "toggle";
  min?: number;
  max?: number;
  step?: number;
  choices?: (capabilities: SdcppCapabilities | null) => string[] | undefined;
}

export interface SdcppSection {
  title: string;
  /** Set to false by a server whose model does not support the section. */
  feature?: string;
  fields: SdcppField[];
}

const cacheModes = ["disabled", "easycache", "ucache", "dbcache", "taylorseer", "cache-dit", "spectrum"];

export const sdcppSections: SdcppSection[] = [
  {
    title: "Видео",
    fields: [
      { path: "width", label: "Ширина", kind: "number", min: 64, step: 8 },
      { path: "height", label: "Высота", kind: "number", min: 64, step: 8 },
      { path: "video_frames", label: "Кадры", kind: "number", min: 1 },
      { path: "fps", label: "FPS", kind: "number", min: 1 },
      { path: "seed", label: "Seed (-1 = случайное)", kind: "number", min: -1 },
      { path: "strength", label: "Сила изображения", kind: "number", min: 0, max: 1, step: 0.05 },
      { path: "clip_skip", label: "Пропуск CLIP", kind: "number", min: -1 },
    ],
  },
  {
    title: "Сэмплирование",
    fields: [
      { path: "sample_params.sample_steps", label: "Шаги", kind: "number", min: 1 },
      { path: "sample_params.sample_method", label: "Сэмплер", kind: "choice", choices: (c) => c?.samplers },
      { path: "sample_params.scheduler", label: "Планировщик", kind: "choice", choices: (c) => c?.schedulers },
      { path: "sample_params.guidance.txt_cfg", label: "Масштаб CFG", kind: "number", min: 0, step: 0.5 },
      { path: "sample_params.guidance.img_cfg", label: "CFG изображения", kind: "number", min: 0, step: 0.5 },
      { path: "sample_params.guidance.distilled_guidance", label: "Дистиллированный guidance", kind: "number", min: 0, step: 0.5 },
      { path: "sample_params.flow_shift", label: "Сдвиг потока", kind: "number", step: 0.5 },
      { path: "sample_params.eta", label: "Eta", kind: "number", min: 0, step: 0.1 },
      { path: "sample_params.custom_sigmas", label: "Пользовательские сигмы", kind: "list" },
    ],
  },
  {
    title: "Этап высокого шума",
    feature: "high_noise_sample_params",
    fields: [
      { path: "high_noise_sample_params.sample_steps", label: "Шаги", kind: "number", min: -1 },
      { path: "moe_boundary", label: "Граница MoE", kind: "number", min: 0, max: 1, step: 0.025 },
    ],
  },
  {
    title: "Вывод и предпросмотр",
    fields: [
      { path: "output_format", label: "Формат", kind: "choice", choices: (c) => c?.output_formats_by_mode?.vid_gen },
      { path: "output_compression", label: "Качество (0-100)", kind: "number", min: 0, max: 100 },
      { path: "preview", label: "Предпросмотр в реальном времени", kind: "choice", choices: (c) => c?.preview_modes },
      { path: "preview_interval", label: "Предпросмотр каждые N шагов", kind: "number", min: 1 },
    ],
  },
  {
    title: "Тайлинг VAE",
    feature: "vae_tiling",
    fields: [
      { path: "vae_tiling_params.enabled", label: "Пространственный тайлинг", kind: "toggle" },
      { path: "vae_tiling_params.temporal_tiling", label: "Временной тайлинг", kind: "toggle" },
      { path: "vae_tiling_params.tile_size_w", label: "Ширина тайла", kind: "number", min: 0 },
      { path: "vae_tiling_params.tile_size_h", label: "Высота тайла", kind: "number", min: 0 },
      { path: "vae_tiling_params.target_overlap", label: "Перекрытие", kind: "number", min: 0, max: 1, step: 0.05 },
      { path: "vae_tiling_params.rel_size_w", label: "Относительная ширина", kind: "number", min: 0, step: 0.1 },
      { path: "vae_tiling_params.rel_size_h", label: "Относительная высота", kind: "number", min: 0, step: 0.1 },
      { path: "vae_tiling_params.extra_tiling_args", label: "Дополнительные аргументы", kind: "text" },
    ],
  },
  {
    title: "Кэширование",
    feature: "cache",
    fields: [
      { path: "cache_mode", label: "Режим", kind: "choice", choices: () => cacheModes },
      { path: "cache_option", label: "Параметры", kind: "text" },
      { path: "scm_mask", label: "Маска SCM", kind: "text" },
      { path: "scm_policy_dynamic", label: "Динамическая политика SCM", kind: "toggle" },
    ],
  },
];

export interface SdcppMedia {
  key: string;
  label: string;
  accept: string;
  multiple: boolean;
}

export const sdcppMedia: SdcppMedia[] = [
  { key: "init_image", label: "Первый кадр", accept: "image/*", multiple: false },
  { key: "end_image", label: "Последний кадр", accept: "image/*", multiple: false },
  { key: "ref_images", label: "Референсные изображения", accept: "image/*", multiple: true },
  { key: "ref_videos", label: "Референсные видео", accept: "video/*,image/webp", multiple: true },
  { key: "ref_video_audios", label: "Звуковые дорожки референсных видео", accept: "audio/*", multiple: true },
  { key: "ref_audios", label: "Референсное аудио", accept: "audio/*", multiple: true },
  { key: "control_frames", label: "Управляющие кадры", accept: "image/*", multiple: true },
  { key: "control_video", label: "Управляющее видео", accept: "video/*,image/webp", multiple: false },
];

const maskInput: SdcppMedia = { key: "mask_image", label: "Маска", accept: "image/*", multiple: false };
export const imageMedia: SdcppMedia[] = [
  { key: "init_image", label: "Исходное изображение", accept: "image/*", multiple: false },
  maskInput,
  { key: "ref_images", label: "Референсные изображения", accept: "image/*", multiple: true },
];

export const imageSections: SdcppSection[] = sdcppSections
  .filter((s) => s.feature !== "high_noise_sample_params")
  .map(section => ({
    ...section,
    title: section.title === "Видео" ? "Изображение" : section.title,
    fields: section.fields.filter(f => !["video_frames", "fps", "vae_tiling_params.temporal_tiling"].includes(f.path))
      .map(f => f.path === "output_format" ? {...f, choices: (c: SdcppCapabilities | null) => c?.output_formats_by_mode?.img_gen} : f),
  }));
imageSections[0].fields.push({ path: "batch_count", label: "Изображения", kind: "number", min: 1 });

const listPaths = new Set(sdcppSections.flatMap((s) => s.fields.filter((f) => f.kind === "list").map((f) => f.path)));

/**
 * sd-server makes no previews unless asked to. This mode is the cheapest: it
 * needs no decoder, but the image is small and blurry.
 */
const defaultPreview = "proj";

/** Builds a native image or video request that only has what was set, and a preview. */
export function buildSdcppRequest(
  model: string,
  prompt: string,
  settings: SdcppSettings,
  files: Record<string, SdcppFile[]> = {},
  loras: SdcppLora[] = [],
): Record<string, unknown> {
  const request: Record<string, unknown> = { model, prompt, preview: defaultPreview };
  for (const [path, value] of Object.entries(settings)) {
    if (value === "") continue;
    const keys = path.split(".");
    const last = keys.pop()!;
    let target = request;
    for (const key of keys) target = (target[key] ??= {}) as Record<string, unknown>;
    target[last] = listPaths.has(path) ? parseNumbers(String(value), path) : value;
  }
  for (const { key, multiple } of [...sdcppMedia, maskInput]) {
    const data = files[key]?.map((file) => file.data) ?? [];
    if (data.length > 0) request[key] = multiple ? data : data[0];
  }
  if (loras.length > 0) request.lora = loras;
  return request;
}

function parseNumbers(text: string, path: string): number[] {
  return text.split(",").filter((part) => part.trim()).map((part) => {
    const n = Number(part);
    if (!Number.isFinite(n)) throw new Error(`${path}: "${part.trim()}" не является числом`);
    return n;
  });
}

/** The value used for a setting that is left empty, or undefined when it has none. */
export function sdcppDefault(capabilities: SdcppCapabilities | null, path: string, mode: "img_gen" | "vid_gen" = "vid_gen"): string | undefined {
  if (path === "preview") return defaultPreview;
  let value: unknown = capabilities?.defaults_by_mode?.[mode];
  for (const key of path.split(".")) value = (value as Record<string, unknown> | null | undefined)?.[key];
  if (typeof value === "boolean") return value ? "on" : "off";
  if (typeof value === "number") return String(Number(value.toFixed(4)));
  return typeof value === "string" && value ? value : undefined;
}

/** Starts the model if it is not running. */
export async function fetchSdcppCapabilities(model: string, signal?: AbortSignal): Promise<SdcppCapabilities> {
  const response = await generationRequest(`/sdcpp/v1/capabilities?model=${encodeURIComponent(model)}`, { signal });
  return response.json();
}

interface SdcppJob {
  id: string;
  status: string;
  progress?: { stage?: string; completed?: number | null; total?: number | null };
  preview?: { b64_json?: string } | null;
  result?: { b64_json?: string; mime_type?: string; output_format?: string; images?: { b64_json: string }[] } | null;
  error?: { code?: string; message?: string } | null;
}

function toGenerationJob(job: SdcppJob): GenerationJob {
  const { stage, completed, total } = job.progress ?? {};
  return {
    id: job.id,
    status: job.status === "generating" ? "in_progress" : job.status,
    stage: stage?.replaceAll("_", " "),
    // Each stage counts from zero, so only the long one is worth a bar.
    progress: stage === "sampling" && total ? Math.floor(((completed ?? 0) * 100) / total) : undefined,
    preview: job.preview?.b64_json && `data:image/png;base64,${job.preview.b64_json}`,
    error: job.error,
  };
}

const jobPath = (id: string) => `/sdcpp/v1/jobs/${encodeURIComponent(id)}`;

export function createSdcppVideo(request: Record<string, unknown>, signal?: AbortSignal) {
  return createSdcppJob("vid_gen", request, signal);
}

async function createSdcppJob(kind: "vid_gen" | "img_gen", request: Record<string, unknown>, signal?: AbortSignal): Promise<GenerationJob> {
  const response = await generationRequest("/sdcpp/v1/" + kind, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
    signal,
  });
  return toGenerationJob(await response.json());
}

/** Polls a job until it completes and returns the video, which comes with the status. */
export async function waitForSdcppVideo(
  id: string,
  onUpdate: (job: GenerationJob) => void,
  signal: AbortSignal,
): Promise<Blob> {
  const job = await pollSdcpp(id, onUpdate, signal);
  if (!job.result?.b64_json) throw new Error("Сервер завершил задачу без видео.");
  const bytes = Uint8Array.from(atob(job.result.b64_json), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: job.result.mime_type });
}

function pollSdcpp(id: string, onUpdate: (job: GenerationJob) => void, signal: AbortSignal) {
  return pollGenerationJob(async () => {
    const response = await generationRequest(jobPath(id), { signal, cache: "no-store" }, true);
    const raw = await response.json() as SdcppJob;
    return { ...toGenerationJob(raw), result: raw.result };
  }, onUpdate, signal);
}

export function cancelSdcppJob(id: string): Promise<void> {
  return withDeleteTimeout(async (signal) => {
    const response = await generationRequest(`${jobPath(id)}/cancel`, { method: "POST", signal }, true);
    // A finished job answers with its media. llama-swap holds the model
    // until the entire response has been read.
    await response.arrayBuffer();
  });
}

// Keep the POST alive until we have the ID needed to cancel an accepted job.
export async function createSdcppImage(request: Record<string, unknown>): Promise<string> {
  const { id } = await createSdcppJob("img_gen", request);
  if (!id) throw new Error("Сервер не вернул идентификатор задачи генерации изображения.");
  return id;
}

export async function waitForSdcppImages(
  id: string,
  update: (job: GenerationJob) => void,
  signal: AbortSignal,
): Promise<string[]> {
  signal.throwIfAborted();
  const { result } = await pollSdcpp(id, update, signal);
  if (!result?.images?.length) throw new Error("Сервер завершил задачу без изображений.");
  const format = result.output_format ?? "png";
  return result.images.map(img => "data:image/" + format + ";base64," + img.b64_json);
}
