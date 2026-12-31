<script lang="ts">
  import { onMount } from "svelte";
  import { getHardware } from "../stores/api";
  import type { HardwareAccelerator, HardwareSnapshot } from "../lib/types";
  import { formatCapacity } from "../lib/format";
  import { copyText } from "../lib/clipboard";
  import { Check, Copy } from "@lucide/svelte";
  import { Button } from "$lib/components/ui/button/index.js";
  import { Tabs, TabsContent, TabsList, TabsTrigger } from "$lib/components/ui/tabs/index.js";

  let hardware = $state<HardwareSnapshot | null>(null);
  let loading = $state(true);
  let error = $state("");
  let copied = $state(false);

  onMount(async () => {
    try {
      hardware = await getHardware();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : "Определение оборудования недоступно";
    } finally {
      loading = false;
    }
  });

  function shown(value: string | number | null | undefined): string {
    return value === null || value === undefined || value === "" ? "Не обнаружено" : String(value);
  }

  function titleCase(value: string): string {
    return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  function osLabel(snapshot: HardwareSnapshot): string {
    return [snapshot.operating_system.name ?? titleCase(snapshot.operating_system.family), snapshot.operating_system.version]
      .filter(Boolean)
      .join(" ");
  }

  function systemLabel(snapshot: HardwareSnapshot): string {
    const device = [snapshot.system.vendor, snapshot.system.model].filter(Boolean).join(" ");
    if (!device) return "Не обнаружено";
    return snapshot.system.family ? `${device} (${snapshot.system.family})` : device;
  }

  function acceleratorTitle(accelerator: HardwareAccelerator): string {
    return accelerator.model ?? `${acceleratorKindLabel(accelerator.kind)} ${accelerator.index + 1}`;
  }

  function environmentLabel(snapshot: HardwareSnapshot): string {
    return `${titleCase(snapshot.environment.kind)}${snapshot.environment.name ? ` (${snapshot.environment.name})` : ""}${snapshot.environment.version ? ` ${snapshot.environment.version}` : ""}`;
  }

  const MEMORY_KIND_LABELS: Record<HardwareAccelerator["memory"]["kind"], string> = {
    dedicated: "Выделенная",
    unified: "Единая",
    shared_system: "Общая с системой",
    unknown: "Неизвестный тип",
  };

  function memoryKindLabel(kind: HardwareAccelerator["memory"]["kind"]): string {
    return MEMORY_KIND_LABELS[kind] ?? titleCase(kind);
  }

  const ACCELERATOR_KIND_LABELS: Partial<Record<HardwareAccelerator["kind"], string>> = {
    gpu: "GPU",
    npu: "NPU",
  };

  function acceleratorKindLabel(kind: HardwareAccelerator["kind"]): string {
    return ACCELERATOR_KIND_LABELS[kind] ?? titleCase(kind);
  }

  function driverLabel(accelerator: HardwareAccelerator): string {
    return accelerator.driver
      ? [accelerator.driver.name, accelerator.driver.version].filter(Boolean).join(" ") || "Не обнаружено"
      : "Не обнаружено";
  }

  function powerLabel(accelerator: HardwareAccelerator): string {
    if (accelerator.power_limit_watts !== null) return `${accelerator.power_limit_watts} Вт`;
    if (accelerator.nominal_power_watts !== null) return `${accelerator.nominal_power_watts} Вт (номинально для SoC)`;
    return "Не обнаружено";
  }

  function acceleratorSummary(accelerator: HardwareAccelerator): string[] {
    return [
      `Ускоритель ${accelerator.index + 1}: ${acceleratorTitle(accelerator)}`,
      `  Тип: ${acceleratorKindLabel(accelerator.kind)}`,
      `  Производитель: ${shown(accelerator.vendor)}`,
      `  Архитектура: ${shown(accelerator.architecture)}`,
      `  Память: ${accelerator.memory.capacity_bytes ? formatCapacity(accelerator.memory.capacity_bytes) : "Не обнаружено"} (${memoryKindLabel(accelerator.memory.kind)})`,
      `  Драйвер: ${driverLabel(accelerator)}`,
      `  Мощность: ${powerLabel(accelerator)}`,
    ];
  }

  function hardwareSummary(snapshot: HardwareSnapshot): string {
    const acceleratorLines = snapshot.accelerators.length === 0
      ? ["Ускорители не обнаружены или недоступны этому процессу."]
      : snapshot.accelerators.flatMap((accelerator, index) => [
          ...(index > 0 ? [""] : []),
          ...acceleratorSummary(accelerator),
        ]);

    return [
      "Сводка по оборудованию",
      "",
      "Система",
      `  Операционная система: ${osLabel(snapshot)}`,
      `  Устройство: ${systemLabel(snapshot)}`,
      `  Ядро: ${shown(snapshot.operating_system.kernel)}`,
      `  Архитектура: ${snapshot.architecture.name}`,
      `  Окружение: ${environmentLabel(snapshot)}`,
      `  Память системы: ${formatCapacity(snapshot.memory.capacity_bytes)}`,
      "",
      "CPU",
      `  Модель: ${shown(snapshot.cpu.model)}`,
      `  Производитель: ${shown(snapshot.cpu.vendor)}`,
      `  Сокеты: ${shown(snapshot.cpu.socket_count)}`,
      `  Физические ядра: ${shown(snapshot.cpu.physical_core_count)}`,
      `  Логические потоки: ${shown(snapshot.cpu.logical_thread_count)}`,
      "",
      `Ускорители (${snapshot.accelerators.length})`,
      ...acceleratorLines,
    ].join("\n");
  }

  let summary = $derived(hardware ? hardwareSummary(hardware) : "");

  async function copySummary() {
    if (await copyText(summary)) {
      copied = true;
      window.setTimeout(() => (copied = false), 2000);
    }
  }
</script>

<div class="p-2">
  <div class="mt-4 mb-4">
    <h3 class="text-lg font-semibold">Оборудование</h3>
    <p class="text-sm text-muted-foreground">
      Это экспериментальная функция. Пожалуйста, оставляйте отзывы в <a
        class="underline hover:text-foreground"
        href="https://github.com/mostlygeek/llama-swap/issues/977">issue 977</a
      >.
    </p>
  </div>

  {#if loading}
    <div class="rounded-lg border p-6 text-sm text-muted-foreground">Загрузка профиля оборудования…</div>
  {:else if error || !hardware}
    <div class="rounded-lg border border-destructive/50 p-6">
      <h4 class="font-semibold">Определение оборудования недоступно</h4>
      <p class="mt-1 text-sm text-muted-foreground">{error || "При запуске не удалось получить снимок оборудования."}</p>
    </div>
  {:else}
    <Tabs value="overview">
      <TabsList variant="line">
        <TabsTrigger value="overview">Обзор</TabsTrigger>
        <TabsTrigger value="summary">Текст</TabsTrigger>
      </TabsList>

      <TabsContent value="overview" class="mt-4">
        <div class="grid gap-4 lg:grid-cols-2">
          <section class="rounded-lg border p-4">
            <h4 class="mb-3 text-sm font-semibold text-muted-foreground">Система</h4>
            <dl class="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-4 gap-y-2 text-sm">
              <dt class="text-muted-foreground">Операционная система</dt><dd>{osLabel(hardware)}</dd>
              <dt class="text-muted-foreground">Устройство</dt><dd>{systemLabel(hardware)}</dd>
              <dt class="text-muted-foreground">Ядро</dt><dd>{shown(hardware.operating_system.kernel)}</dd>
              <dt class="text-muted-foreground">Архитектура</dt><dd>{hardware.architecture.name}</dd>
              <dt class="text-muted-foreground">Окружение</dt><dd>{environmentLabel(hardware)}</dd>
              <dt class="text-muted-foreground">Память системы</dt><dd>{formatCapacity(hardware.memory.capacity_bytes)}</dd>
            </dl>
          </section>

          <section class="rounded-lg border p-4">
            <h4 class="mb-3 text-sm font-semibold text-muted-foreground">CPU</h4>
            <dl class="grid grid-cols-[minmax(8rem,auto)_1fr] gap-x-4 gap-y-2 text-sm">
              <dt class="text-muted-foreground">Модель</dt><dd>{shown(hardware.cpu.model)}</dd>
              <dt class="text-muted-foreground">Производитель</dt><dd>{shown(hardware.cpu.vendor)}</dd>
              <dt class="text-muted-foreground">Сокеты</dt><dd>{shown(hardware.cpu.socket_count)}</dd>
              <dt class="text-muted-foreground">Физические ядра</dt><dd>{shown(hardware.cpu.physical_core_count)}</dd>
              <dt class="text-muted-foreground">Логические потоки</dt><dd>{shown(hardware.cpu.logical_thread_count)}</dd>
            </dl>
          </section>
        </div>

        <section class="mt-4 rounded-lg border p-4">
          <div class="mb-3 flex items-baseline justify-between gap-4">
            <h4 class="text-sm font-semibold text-muted-foreground">Ускорители</h4>
            <span class="text-xs text-muted-foreground">Обнаружено: {hardware.accelerators.length}</span>
          </div>
          {#if hardware.accelerators.length === 0}
            <p class="text-sm text-muted-foreground">Ускорители не обнаружены или недоступны этому процессу.</p>
          {:else}
            <div class="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
              {#each hardware.accelerators as accelerator (accelerator.index)}
                <article class="rounded-md border bg-muted/20 p-3">
                  <div class="mb-3">
                    <h5 class="font-medium">{acceleratorTitle(accelerator)}</h5>
                    <p class="text-xs text-muted-foreground">{shown(accelerator.vendor)} · {acceleratorKindLabel(accelerator.kind)}</p>
                  </div>
                  <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
                    <dt class="text-muted-foreground">Архитектура</dt><dd>{shown(accelerator.architecture)}</dd>
                    <dt class="text-muted-foreground">Память</dt>
                    <dd>{accelerator.memory.capacity_bytes ? formatCapacity(accelerator.memory.capacity_bytes) : "Не обнаружено"} ({memoryKindLabel(accelerator.memory.kind)})</dd>
                    <dt class="text-muted-foreground">Драйвер</dt><dd>{driverLabel(accelerator)}</dd>
                    <dt class="text-muted-foreground">Мощность</dt>
                    <dd>{powerLabel(accelerator)}</dd>
                  </dl>
                </article>
              {/each}
            </div>
          {/if}
        </section>
      </TabsContent>

      <TabsContent value="summary" class="mt-4">
        <section class="rounded-lg border p-4">
          <div class="mb-3 flex items-center justify-between gap-4">
            <p class="text-sm text-muted-foreground">Простой текст для вставки в отчёты об ошибках и запросы в поддержку.</p>
            <Button variant="outline" size="sm" onclick={copySummary} title="Копировать сводку по оборудованию">
              {#if copied}
                <Check /> Скопировано
              {:else}
                <Copy /> Копировать
              {/if}
            </Button>
          </div>
          <textarea
            class="min-h-112 w-full resize-y rounded-md border bg-muted/20 p-3 font-mono text-sm leading-5"
            aria-label="Текстовая сводка по оборудованию"
            readonly
            value={summary}
          ></textarea>
        </section>
      </TabsContent>
    </Tabs>
  {/if}
</div>
