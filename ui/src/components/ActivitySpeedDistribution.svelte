<script lang="ts">
  import type { ActivityDiagnostics } from "../lib/types";
  import { activitySpeedScale } from "../lib/activitySpeedScale";

  let { sizes, mode, color }: {
    sizes: ActivityDiagnostics["prompt_sizes"];
    mode: "prefill" | "decode";
    color: string;
  } = $props();

  const integer = new Intl.NumberFormat();
  const detail = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
  const small = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 2 });
  const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
  const scale = $derived(activitySpeedScale(sizes.map((size) => size[mode])));
  const position = (value: number) => `${scale.percent(value)}%`;
  const tickLabel = (value: number) => value > 0 && value < 1 ? small.format(value) : compact.format(value);
</script>

<div class="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
  <span class="inline-flex items-center gap-1.5">
    <span class="size-2 rounded-full" style:background-color={color}></span> Медиана
  </span>
  <span class="inline-flex items-center gap-1.5">
    <span class="h-0.5 w-4" style:background-color={color}></span> p10–p90
  </span>
</div>

<div class="grid grid-cols-[5.5rem_minmax(0,1fr)_3.5rem] items-center gap-x-3 gap-y-1 text-xs sm:grid-cols-[7.75rem_minmax(0,1fr)_4.5rem]">
  <div class="text-muted-foreground text-[10px]">Некэшированные токены</div>
  <div class="text-muted-foreground relative h-4 text-[10px] tabular-nums" aria-hidden="true">
    {#each scale.ticks as tick, i (tick)}
      <span class="absolute whitespace-nowrap"
        style:translate={i === 0 ? "0" : i === scale.ticks.length - 1 ? "-100%" : "-50%"}
        style:left={position(tick)}>{tickLabel(tick)}</span>
    {/each}
  </div>
  <div class="text-muted-foreground text-right text-[10px] leading-tight">Медиана<br />Замеры</div>

  {#each sizes as size, index (size.min_tokens)}
    {@const next = sizes[index + 1]?.min_tokens}
    {@const range = next === undefined
      ? `${integer.format(size.min_tokens)}+`
      : `${integer.format(size.min_tokens)}–${integer.format(next - 1)}`}
    {@const speed = size[mode]}
    <div class="font-medium tabular-nums">{range}</div>
    <div
      class="bg-muted/35 relative flex h-8 items-center rounded-md"
      role="img"
      aria-label={speed.samples ? `${range} некэшированных токенов. p10 ${detail.format(speed.p10)}, медиана ${detail.format(speed.p50)}, p90 ${detail.format(speed.p90)} токенов в секунду. Замеров: ${integer.format(speed.samples)}.` : `${range} некэшированных токенов. Нет данных.`}
      title={speed.samples ? `p10: ${detail.format(speed.p10)} · Медиана: ${detail.format(speed.p50)} · p90: ${detail.format(speed.p90)} токенов/с` : undefined}
    >
      {#each scale.ticks as tick (tick)}
        <span aria-hidden="true" class="border-border/75 absolute inset-y-0 border-l" style:left={position(tick)}></span>
      {/each}
      {#if speed.samples}
        <span class="absolute h-0.5 opacity-70 motion-safe:transition-[left,width] motion-safe:duration-300" style:left={position(speed.p10)} style:width={`${scale.percent(speed.p90) - scale.percent(speed.p10)}%`} style:background-color={color}></span>
        <span class="absolute h-2 w-px opacity-70 motion-safe:transition-[left] motion-safe:duration-300" style:left={position(speed.p10)} style:background-color={color}></span>
        <span class="absolute h-2 w-px opacity-70 motion-safe:transition-[left] motion-safe:duration-300" style:left={position(speed.p90)} style:background-color={color}></span>
        <span class="border-card absolute size-2.5 -translate-x-1/2 rounded-full border motion-safe:transition-[left] motion-safe:duration-300" style:left={position(speed.p50)} style:background-color={color}></span>
      {:else}
        <span aria-hidden="true" class="text-muted-foreground px-2 text-[10px]">Нет данных</span>
      {/if}
    </div>
    <div class="text-right leading-tight tabular-nums" aria-hidden="true">
      <div class="font-medium" title={speed.samples ? `${detail.format(speed.p50)} токенов/с` : undefined}>
        {speed.samples ? tickLabel(speed.p50) : "–"}
      </div>
      <div class="text-muted-foreground text-[10px]">{integer.format(speed.samples)}</div>
    </div>
  {/each}
  <div class="text-muted-foreground col-start-2 text-center text-[10px]">
    Токенов/с{scale.logarithmic ? " · логарифмическая шкала" : ""}
  </div>
</div>
