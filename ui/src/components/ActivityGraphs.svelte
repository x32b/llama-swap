<script lang="ts">
  import type { ActivityOverview } from "../lib/types";
  import ActivityTimeline, { type TimelineOverlay, type TimelineSeries } from "./ActivityTimeline.svelte";
  import ActivityModelUsage from "./ActivityModelUsage.svelte";
  import ActivityTokenHeatmap from "./ActivityTokenHeatmap.svelte";
  import SegmentedControl from "./SegmentedControl.svelte";
  import { tokenRate } from "../lib/activityRate";
  import * as Card from "$lib/components/ui/card/index.js";

  let { overview, showModelBreakdown = true }: { overview: ActivityOverview; showModelBreakdown?: boolean } = $props();

  const colors = {
    prompt: "var(--activity-prompt)",
    cache: "var(--activity-cache)",
    output: "var(--activity-output)",
    requests: "var(--activity-requests)",
    errors: "var(--activity-errors)",
  };
  const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 2 });
  const number = new Intl.NumberFormat();
  const usageModes = [{ label: "Итого" }, { label: "Токенов/с" }];
  let usageMode = $state(0);
  const totals = $derived(overview.models.reduce((sum, model) => ({
    requests: sum.requests + model.requests,
    errors: sum.errors + model.http_errors,
    prompt: sum.prompt + model.input_tokens,
    output: sum.output + model.output_tokens,
    cache: sum.cache + model.cache_tokens,
  }), { requests: 0, errors: 0, prompt: 0, output: 0, cache: 0 }));
  const errorWord = (n: number) => n % 10 === 1 && n % 100 !== 11 ? "ошибка" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? "ошибки" : "ошибок";
  const summary = $derived([
    { label: "Запросы", value: totals.requests, color: colors.requests, caption: `${number.format(totals.errors)} HTTP-${errorWord(totals.errors)}` },
    { label: "Входные токены", value: totals.prompt, color: colors.prompt, caption: "Включая кэшированный ввод" },
    { label: "Кэшированные токены", value: totals.cache, color: colors.cache, caption: "Повторно использованы из кэша промпта" },
    { label: "Выходные токены", value: totals.output, color: colors.output, caption: "Сгенерированы моделями" },
  ]);

  const starts = $derived(overview.buckets.map((bucket) => bucket.start));
  const bucketLabels: Record<number, string> = {
    300: "5 минут",
    1800: "30 минут",
    3600: "час",
    10800: "3 часа",
    86400: "день",
  };
  const bucketLabel = $derived(bucketLabels[overview.bucket_seconds] ?? `${overview.bucket_seconds / 60} минут`);
  const formatThroughput = (value: number) => `${compact.format(value)} токенов/с`;

  const tokenSeries: TimelineSeries[] = $derived([
    {
      label: "Некэшированный ввод", color: colors.prompt,
      values: overview.buckets.map((b) => usageMode
        ? tokenRate(b.timed_input_tokens, b.prompt_ms)
        : b.input_tokens - b.cache_tokens),
    },
    {
      label: "Выход", color: colors.output,
      values: overview.buckets.map((b) => usageMode ? tokenRate(b.timed_output_tokens, b.decode_ms) : b.output_tokens),
    },
  ]);
  const cacheHitRate: TimelineOverlay = $derived({
    label: "Доля попаданий в кэш", color: colors.cache,
    values: overview.buckets.map((b) => b.input_tokens > 0 ? 100 * b.cache_tokens / b.input_tokens : null),
  });
  const requestSeries: TimelineSeries[] = $derived([
    { label: "Запросы без HTTP-ошибок", color: colors.requests, values: overview.buckets.map((b) => b.requests - b.http_errors) },
    { label: "HTTP-ошибки", color: colors.errors, values: overview.buckets.map((b) => b.http_errors) },
  ]);
</script>

<div class="activity-graphs space-y-4">
  <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
    {#each summary as metric (metric.label)}
      <Card.Root class="gap-0 p-3.5 sm:p-4">
        <div class="text-muted-foreground flex items-center gap-2 text-xs font-medium sm:text-sm">
          <span class="size-2 shrink-0 rounded-full" style:background={metric.color}></span>{metric.label}
        </div>
        <div class="mt-1 text-2xl font-semibold tracking-tight tabular-nums" title={number.format(metric.value)}>{metric.label === "Запросы" ? number.format(metric.value) : compact.format(metric.value)}</div>
        <div class="text-muted-foreground mt-0.5 text-xs">{metric.caption}</div>
      </Card.Root>
    {/each}
  </div>

  <div class="grid gap-4" class:xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]={showModelBreakdown}>
    <Card.Root class="gap-4 p-4 sm:p-5">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="pb-0 text-base font-semibold">Использование токенов</h2>
          <p class="text-muted-foreground mt-0.5 text-sm">
            {usageMode ? "Токенов в секунду времени обработки в каждом интервале" : `Токенов за ${bucketLabel}`}
          </p>
        </div>
        <SegmentedControl items={usageModes} selected={usageMode} onSelect={(i) => usageMode = i} />
      </div>
      <ActivityTimeline
        label={usageMode ? "Пропускная способность токенов по времени" : "Использование токенов по времени"}
        {starts}
        from={overview.start}
        to={overview.end}
        interval={overview.bucket_seconds}
        series={tokenSeries}
        format={usageMode ? formatThroughput : undefined}
        trend={usageMode ? "line" : undefined}
        overlay={usageMode ? undefined : cacheHitRate}
        notes={overview.buckets.map((b) => `Кэшированный ввод: ${number.format(b.cache_tokens)} токенов`)}
        height={172}
        emptyMessage={totals.requests === 0 ? "Нет активности за этот интервал времени и выбранные модели." : undefined}
      />
    </Card.Root>
    {#if showModelBreakdown}
      <ActivityModelUsage models={overview.models} />
    {/if}
  </div>

  <div class="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
    <ActivityTokenHeatmap {overview} />

    <Card.Root class="min-w-0 gap-4 p-4 sm:p-5">
      <div>
        <h2 class="pb-0 text-base font-semibold">Объём запросов</h2>
        <p class="text-muted-foreground mt-0.5 text-sm">Запросов за {bucketLabel}</p>
      </div>
      <ActivityTimeline label="Объём запросов по времени" {starts} from={overview.start} to={overview.end} interval={overview.bucket_seconds} series={requestSeries} height={125} />
    </Card.Root>
  </div>
</div>

<style>
  .activity-graphs {
    --activity-prompt: #5268d6;
    --activity-cache: #20968e;
    --activity-output: #e4a449;
    --activity-requests: #6082c6;
    --activity-errors: #da645b;
  }
  :global(.dark) .activity-graphs {
    --activity-prompt: #8597fb;
    --activity-cache: #45b9ac;
    --activity-output: #efb860;
    --activity-requests: #7ca1ee;
    --activity-errors: #fb8579;
  }
</style>
