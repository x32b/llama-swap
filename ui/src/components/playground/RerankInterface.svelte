<script lang="ts">
  import { hasListedModels } from "../../stores/api";
  import { createPlaygroundInterface } from "../../lib/playgroundInterface";
  import { rerank } from "../../lib/rerankApi";
  import { isSubmitEnter } from "../../lib/ime";
  import { playgroundStores } from "../../stores/playgroundActivity";
  import ModelSelector from "./ModelSelector.svelte";
  import EmptyState from "../EmptyState.svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Input } from "$lib/components/ui/input/index.js";
  import { Textarea } from "$lib/components/ui/textarea/index.js";
  import * as ToggleGroup from "$lib/components/ui/toggle-group/index.js";

  type RerankRow = { doc: string; score: number | null };
  type SortOrder = "none" | "asc" | "desc";
  type EditorMode = "table" | "json";

  const iface = createPlaygroundInterface("playground-rerank-model", playgroundStores.rerankLoading);
  const selectedModelStore = iface.selectedModel;
  const loadingStore = iface.busy;
  const error = iface.error;

  const defaultQuery = "Как работают LLM?";
  const defaultDocs = [
    "Большие языковые модели (LLM) используют архитектуры Transformer, чтобы предсказывать следующий токен в последовательности на основе огромных объёмов текстовых данных.",
    "LLM обучаются на разнообразных текстах из интернета, выучивая статистические закономерности языка, которые позволяют им генерировать связные ответы.",
    "В процессе обучения LLM минимизируют функцию потерь, измеряющую разницу между предсказанными и фактическими токенами на миллиардах примеров.",
    "Механизмы внимания в трансформерах позволяют LLM оценивать важность разных слов при генерации ответа.",
    "Донастройка позволяет предварительно обученной LLM адаптироваться к конкретной задаче на меньшем наборе данных.",
    "Нейронные сети состоят из слоёв связанных нейронов, которые изменяют свои веса в процессе обратного распространения.",
    "История Римской империи охватывает более тысячи лет.",
    "Футбол — самый популярный вид спорта во многих странах мира.",
    "Квантовые вычисления используют кубиты для расчётов, которые недоступны классическим компьютерам.",
  ];

  let query = $state(defaultQuery);
  let rows = $state<RerankRow[]>([
    ...defaultDocs.map((doc) => ({ doc, score: null })),
    { doc: "", score: null },
  ]);
  let isLoading = $derived($loadingStore);
  let usage = $state<{ prompt_tokens: number; total_tokens: number } | null>(null);
  let sortOrder = $state<SortOrder>("desc");
  let editorMode = $state<EditorMode>("table");
  let jsonText = $state("");
  let jsonError = $state<string | null>(null);


  let canSubmit = $derived((() => {
    if (!$selectedModelStore || isLoading) return false;
    if (editorMode === "json") {
      try {
        const parsed = JSON.parse(jsonText) as Record<string, unknown>;
        return (
          typeof parsed.query === "string" &&
          parsed.query.trim() !== "" &&
          Array.isArray(parsed.documents) &&
          (parsed.documents as unknown[]).some(
            (d) => typeof d === "string" && (d as string).trim() !== ""
          )
        );
      } catch {
        return false;
      }
    }
    return query.trim() !== "" && rows.some((r) => r.doc.trim() !== "");
  })());

  // Display rows with sort applied (display-only transform, rows[] is never mutated by sorting)
  let displayRows = $derived((() => {
    const indexed = rows.map((row, i) => ({ row, i }));
    if (sortOrder === "none") return indexed;
    return [...indexed].sort((a, b) => {
      if (a.row.score === null && b.row.score === null) return 0;
      if (a.row.score === null) return 1;
      if (b.row.score === null) return -1;
      return sortOrder === "desc"
        ? b.row.score - a.row.score
        : a.row.score - b.row.score;
    });
  })());

  // Auto-add a new empty row when the last row gets content (table mode only)
  $effect(() => {
    if (editorMode === "table" && rows[rows.length - 1]?.doc.trim() !== "") {
      rows = [...rows, { doc: "", score: null }];
    }
  });

  function switchToJson() {
    if (editorMode === "json") return;
    const docs = rows.filter((r) => r.doc.trim() !== "").map((r) => r.doc);
    jsonText = JSON.stringify({ query, documents: docs }, null, 2);
    jsonError = null;
    editorMode = "json";
  }

  function switchToTable() {
    if (editorMode === "table") return;
    if (jsonText.trim() === "") {
      query = "";
      rows = [{ doc: "", score: null }];
      jsonError = null;
      editorMode = "table";
      return;
    }
    try {
      const parsed = JSON.parse(jsonText) as unknown;
      if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
        throw new Error("Ожидался объект JSON");
      }
      const obj = parsed as Record<string, unknown>;
      if (typeof obj.query !== "string") throw new Error('"query" должен быть строкой');
      if (!Array.isArray(obj.documents)) throw new Error('"documents" должен быть массивом');
      query = obj.query;
      const newRows: RerankRow[] = (obj.documents as unknown[]).map((d) => ({
        doc: typeof d === "string" ? d : String(d),
        score: null,
      }));
      if (newRows.length === 0 || newRows[newRows.length - 1].doc.trim() !== "") {
        newRows.push({ doc: "", score: null });
      }
      rows = newRows;
      jsonError = null;
      editorMode = "table";
    } catch (err) {
      jsonError = err instanceof Error ? err.message : "Некорректный JSON";
    }
  }

  function cycleSortOrder() {
    sortOrder = sortOrder === "none" ? "desc" : sortOrder === "desc" ? "asc" : "none";
  }

  function sortIndicator(): string {
    if (sortOrder === "desc") return " ↓";
    if (sortOrder === "asc") return " ↑";
    return "";
  }

  async function submit() {
    if (!canSubmit) return;

    let submitQuery: string;
    let nonEmptyEntries: { originalIndex: number; doc: string }[];

    if (editorMode === "json") {
      // Parse JSON, sync state to table, then submit
      try {
        const parsed = JSON.parse(jsonText) as Record<string, unknown>;
        submitQuery = parsed.query as string;
        const docs = (parsed.documents as string[]).filter((d) => d.trim() !== "");
        const newRows: RerankRow[] = docs.map((d) => ({ doc: d, score: null }));
        newRows.push({ doc: "", score: null });
        rows = newRows;
        query = submitQuery;
        editorMode = "table";
      } catch {
        $error = "Некорректный JSON — исправьте перед отправкой";
        return;
      }
      nonEmptyEntries = rows
        .map((r, i) => ({ originalIndex: i, doc: r.doc }))
        .filter((e) => e.doc.trim() !== "");
    } else {
      submitQuery = query;
      nonEmptyEntries = rows
        .map((r, i) => ({ originalIndex: i, doc: r.doc }))
        .filter((e) => e.doc.trim() !== "");
    }

    usage = null;

    // Clear previous scores
    rows = rows.map((r) => ({ ...r, score: null }));

    await iface.run(async (signal) => {
      const response = await rerank(
        $selectedModelStore,
        submitQuery,
        nonEmptyEntries.map((e) => e.doc),
        signal
      );

      usage = response.usage;

      // Map result.index (position in submitted docs array) back to original rows[] index
      const updated = rows.map((r) => ({ ...r }));
      for (const result of response.results) {
        const entry = nonEmptyEntries[result.index];
        if (entry !== undefined) {
          updated[entry.originalIndex].score = result.relevance_score;
        }
      }
      rows = updated;
    });
  }

  function cancel() {
    iface.cancel();
  }

  function clear() {
    query = defaultQuery;
    rows = [...defaultDocs.map((doc) => ({ doc, score: null })), { doc: "", score: null }];
    $error = null;
    usage = null;
    sortOrder = "desc";
    jsonText = "";
    jsonError = null;
  }

  function deleteRow(originalIndex: number) {
    if (rows.length <= 1) return;
    rows = rows.filter((_, i) => i !== originalIndex);
  }

  function updateDoc(originalIndex: number, value: string) {
    const updated = rows.map((r) => ({ ...r }));
    updated[originalIndex].doc = value;
    rows = updated;
  }

  function scoreColor(score: number | null): string {
    if (score === null) return "text-muted-foreground";
    if (score > 0) return "text-green-600 dark:text-green-400";
    return "text-destructive";
  }

  function formatScore(score: number | null): string {
    if (score === null) return "—";
    return score.toFixed(3);
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (isSubmitEnter(e)) {
      e.preventDefault();
      submit();
    }
  }

  let isCleared = $derived(
    query === defaultQuery &&
    rows.every((r, i) => r.score === null && r.doc === (defaultDocs[i] ?? "")) &&
    rows.length === defaultDocs.length + 1 &&
    !jsonText.trim() &&
    !$error &&
    !usage
  );
</script>

<div class="flex flex-col h-full">
  <!-- Top bar: model selector + query input (table mode) + mode toggle -->
  <div class="shrink-0 flex flex-wrap gap-2 mb-4">
    <ModelSelector
      bind:value={$selectedModelStore}
      placeholder="Выберите модель для переранжирования..."
      disabled={isLoading}
      match={{ capabilities: ["reranker"] }}
    />
    {#if editorMode === "table"}
      <Input
        type="text"
        class="min-w-0 flex-1 basis-48"
        placeholder="Запрос..."
        bind:value={query}
        disabled={isLoading}
        onkeydown={handleKeyDown}
      />
    {/if}
    <!-- Table / JSON toggle -->
    <ToggleGroup.Root
      type="single"
      variant="outline"
      value={editorMode}
      onValueChange={(v) => v && (v === "table" ? switchToTable() : switchToJson())}
      class="shrink-0"
    >
      <ToggleGroup.Item value="table" disabled={isLoading}>Таблица</ToggleGroup.Item>
      <ToggleGroup.Item value="json" disabled={isLoading}>JSON</ToggleGroup.Item>
    </ToggleGroup.Root>
  </div>

  {#if !$hasListedModels}
    <EmptyState message="Модели не настроены. Добавьте модели в конфигурацию для переранжирования." />
  {:else if editorMode === "json"}
    <!-- JSON editor -->
    <div class="mb-4 flex min-h-0 flex-1 flex-col">
      <Textarea
        class="w-full flex-1 resize-none font-mono text-sm"
        bind:value={jsonText}
        disabled={isLoading}
        placeholder={'{\n  "query": "ваш поисковый запрос",\n  "documents": [\n    "документ один",\n    "документ два"\n  ]\n}'}
        spellcheck={false}
      />
      {#if jsonError}
        <p class="text-destructive mt-1 text-sm">{jsonError}</p>
      {/if}
    </div>
  {:else}
    <!-- Document table -->
    <div class="mb-4 flex-1 overflow-y-auto rounded-lg border">
      <table class="w-full table-fixed border-collapse">
        <colgroup>
          <col class="w-auto" />
          <col style="width: 120px" />
          <col style="width: 40px" />
        </colgroup>
        <thead class="bg-card sticky top-0 border-b">
          <tr>
            <th class="text-muted-foreground px-3 py-2 text-left text-sm font-medium">Документ</th>
            <th
              class="text-muted-foreground hover:text-foreground cursor-pointer select-none px-3 py-2 text-right text-sm font-medium transition-colors"
              onclick={cycleSortOrder}
            >
              Оценка{sortIndicator()}
            </th>
            <th class="px-2 py-2"></th>
          </tr>
        </thead>
        <tbody>
          {#each displayRows as { row, i } (i)}
            <tr class="border-b last:border-0">
              <td class="px-3 py-1.5">
                <Input
                  type="text"
                  class="border-0 focus-visible:ring-1 h-7 px-1 py-0.5 bg-transparent"
                  placeholder={i === rows.length - 1 ? "Добавить документ..." : "Текст документа..."}
                  value={row.doc}
                  oninput={(e) => updateDoc(i, (e.target as HTMLInputElement).value)}
                  disabled={isLoading}
                  onkeydown={handleKeyDown}
                />
              </td>
              <td class="px-3 py-1.5 text-right font-mono text-sm {scoreColor(row.score)}">
                {#if isLoading && row.score === null && row.doc.trim() !== ""}
                  <span class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent align-middle"></span>
                {:else}
                  {formatScore(row.score)}
                {/if}
              </td>
              <td class="px-2 py-1.5 text-center">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  class="h-7 w-7 text-muted-foreground hover:text-destructive"
                  onclick={() => deleteRow(i)}
                  disabled={rows.length <= 1}
                  tabindex={-1}
                  aria-label="Удалить строку"
                >
                  ×
                </Button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/if}

  <!-- Bottom toolbar -->
  {#if $hasListedModels}
    <div class="flex shrink-0 flex-wrap items-center gap-2">
      {#if isLoading}
        <Button variant="destructive" onclick={cancel}>Отмена</Button>
      {:else}
        <Button onclick={submit} disabled={!canSubmit}>Переранжировать</Button>
        <Button variant="outline" onclick={clear} disabled={isCleared}>Очистить</Button>
      {/if}

      {#if $error}
        <span class="text-destructive ml-2 text-sm">{$error}</span>
      {:else if usage}
        <span class="text-muted-foreground ml-2 text-sm">{usage.total_tokens} токенов</span>
      {/if}
    </div>
  {/if}
</div>
