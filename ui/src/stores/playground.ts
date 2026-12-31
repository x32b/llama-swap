import { get } from "svelte/store";
import { persistentStore } from "./persistent";

export type PlaygroundTab = "chat" | "images" | "videos" | "speech" | "audio" | "realtime" | "rerank" | "embeddings" | "concurrency";

export const playgroundTabs: { id: PlaygroundTab; label: string }[] = [
  { id: "chat", label: "Чат" },
  { id: "images", label: "Изображения" },
  { id: "videos", label: "Видео" },
  { id: "speech", label: "Синтез речи" },
  { id: "audio", label: "Транскрипция" },
  { id: "realtime", label: "В реальном времени" },
  { id: "rerank", label: "Переранжирование" },
  { id: "embeddings", label: "Эмбеддинги" },
  { id: "concurrency", label: "Нагрузочный тест" },
];

export const selectedPlaygroundTab = persistentStore<PlaygroundTab>("playground-selected-tab", "chat");

/**
 * Drop a stored tab that no longer exists.
 *
 * "docs" was a tab here until Help became its own page. A browser that last
 * left the Playground on it would select a tab with nothing behind it: every
 * panel hidden, and a header reading "Playground /".
 */
export function resetUnknownPlaygroundTab(): void {
  if (!playgroundTabs.some((tab) => tab.id === get(selectedPlaygroundTab))) {
    selectedPlaygroundTab.set(playgroundTabs[0].id);
  }
}

resetUnknownPlaygroundTab();
