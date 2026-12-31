<script lang="ts">
  import { Button } from "$lib/components/ui/button/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import { Label } from "$lib/components/ui/label/index.js";
  import type { ChatHistory } from "../../stores/chatHistory";

  /** The history controls for one chat page: how many to keep, and clearing. */
  let {
    history,
    disabled = false,
    onCleared,
  }: {
    history: ChatHistory<any>;
    disabled?: boolean;
    /** Called after everything was erased. */
    onCleared?: () => void;
  } = $props();

  // The history instance is created once per page and never swapped.
  // svelte-ignore state_referenced_locally
  const limit = history.limit;
  // svelte-ignore state_referenced_locally
  const available = history.available;
  // svelte-ignore state_referenced_locally
  const saveError = history.saveError;

  let confirming = $state(false);

  function onInput(event: Event) {
    const raw = (event.target as HTMLInputElement).value;
    if (raw === "") return;
    void history.setLimit(Number(raw));
  }

  async function clear() {
    confirming = false;
    await history.clear();
    onCleared?.();
  }
</script>

<div class="space-y-4">
  <div>
    <Label class="mb-1" for="history-limit">Сколько диалогов сохранять</Label>
    <Input id="history-limit" type="number" min="0" max="100" step="1" value={$limit} oninput={onInput} />
    <p class="text-muted-foreground mt-1 text-xs">
      1 сохраняет последний диалог. При 0 ничего не сохраняется, и каждый визит начинается с нового чата. Изображения также
      занимают место в хранилище браузера.
    </p>
  </div>

  {#if !$available}
    <p class="text-destructive text-xs">Этот браузер не разрешает хранить историю, поэтому ничего не сохраняется.</p>
  {:else if $saveError}
    <p class="text-destructive text-xs">Последний диалог не поместился в хранилище браузера и не был сохранён.</p>
  {/if}

  <div class="flex items-center gap-2">
    {#if confirming}
      <Button variant="destructive" onclick={clear}>Удалить всю историю</Button>
      <Button variant="outline" onclick={() => (confirming = false)}>Отмена</Button>
    {:else}
      <Button variant="outline" {disabled} onclick={() => (confirming = true)}>Очистить историю</Button>
    {/if}
  </div>
</div>
