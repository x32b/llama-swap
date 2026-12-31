import type { AudioTranscriptionResponse } from "./types";
import { playgroundSessionHeaders } from "./playgroundSession";
import { apiFetch } from "./uiAuth";

export async function transcribeAudio(
  model: string,
  file: File,
  signal?: AbortSignal
): Promise<AudioTranscriptionResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("model", model);

  const response = await apiFetch("/v1/audio/transcriptions", {
    method: "POST",
    headers: playgroundSessionHeaders,
    body: formData,
    signal,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Ошибка API транскрипции: ${response.status} - ${errorText}`);
  }

  return response.json();
}
