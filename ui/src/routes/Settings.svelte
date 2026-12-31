<script lang="ts">
  import { connectionStateLabel, themeName, themeMode, themes, type ThemeMode } from "../stores/theme";
  import { versionInfo } from "../stores/api";
  import { showCapabilityTags } from "../stores/modelDisplay";
  import { showGenerationStats } from "../stores/generationStats";
  import { incognito } from "../stores/incognito";
  import * as Select from "$lib/components/ui/select/index.js";
  import * as Switch from "$lib/components/ui/switch/index.js";
  import * as Label from "$lib/components/ui/label/index.js";

  const modes: { value: ThemeMode; label: string }[] = [
    { value: "light", label: "Светлая" },
    { value: "dark", label: "Тёмная" },
    { value: "system", label: "Системная" },
  ];

  let themeLabel = $derived(themes.find((t) => t.value === $themeName)?.label ?? "По умолчанию");
  let modeLabel = $derived(modes.find((m) => m.value === $themeMode)?.label ?? "Системная");
</script>

<div class="p-2">
  <div class="mt-4 mb-4">
    <h3 class="text-lg font-semibold">Настройки</h3>
  </div>

  <div class="rounded-lg border p-4 space-y-3 max-w-md mb-4">
    <h4 class="text-sm font-semibold text-muted-foreground">Внешний вид</h4>
    <div class="flex items-center justify-between gap-4">
      <span class="text-sm">Тема</span>
      <Select.Root
        type="single"
        value={$themeName}
        onValueChange={(v) => v && themeName.set(v as typeof $themeName)}
      >
        <Select.Trigger class="w-40">{themeLabel}</Select.Trigger>
        <Select.Content>
          {#each themes as theme (theme.value)}
            <Select.Item value={theme.value}>{theme.label}</Select.Item>
          {/each}
        </Select.Content>
      </Select.Root>
    </div>
    <div class="flex items-center justify-between gap-4">
      <span class="text-sm">Режим</span>
      <Select.Root
        type="single"
        value={$themeMode}
        onValueChange={(v) => v && themeMode.set(v as ThemeMode)}
      >
        <Select.Trigger class="w-40">{modeLabel}</Select.Trigger>
        <Select.Content>
          {#each modes as mode (mode.value)}
            <Select.Item value={mode.value}>{mode.label}</Select.Item>
          {/each}
        </Select.Content>
      </Select.Root>
    </div>
  </div>

  <div class="rounded-lg border p-4 space-y-3 max-w-md mb-4">
    <h4 class="text-sm font-semibold text-muted-foreground">Страница моделей</h4>
    <div class="flex items-start justify-between gap-4">
      <div>
        <Label.Root for="show-capability-tags" class="text-sm">Показывать теги возможностей</Label.Root>
        <p class="text-muted-foreground text-xs">
          Показывать все значки возможностей рядом с каждой моделью, как на вкладке
          «Подробности» (зрение, инструменты, контекст и другое).
        </p>
      </div>
      <Switch.Root
        id="show-capability-tags"
        checked={$showCapabilityTags}
        onCheckedChange={(v) => showCapabilityTags.set(v)}
      />
    </div>
  </div>

  <div class="rounded-lg border p-4 space-y-3 max-w-md mb-4">
    <h4 class="text-sm font-semibold text-muted-foreground">Чат</h4>
    <div class="flex items-start justify-between gap-4">
      <div>
        <Label.Root for="show-generation-stats" class="text-sm">Показывать статистику генерации</Label.Root>
        <p class="text-muted-foreground text-xs">
          Показывать токены, время и скорость для ответов песочницы и агента документации.
        </p>
      </div>
      <Switch.Root
        id="show-generation-stats"
        checked={$showGenerationStats}
        onCheckedChange={(v) => showGenerationStats.set(v)}
      />
    </div>
  </div>

  <div class="rounded-lg border p-4 space-y-3 max-w-md mb-4">
    <h4 class="text-sm font-semibold text-muted-foreground">Конфиденциальность</h4>
    <div class="flex items-start justify-between gap-4">
      <div>
        <Label.Root for="incognito" class="text-sm">Инкогнито</Label.Root>
        <p class="text-muted-foreground text-xs">
          Не записывать запросы инференса. Требуется право no-capture.
        </p>
      </div>
      <Switch.Root id="incognito" checked={$incognito} onCheckedChange={(v) => incognito.set(v)} />
    </div>
  </div>

  <div class="rounded-lg border p-4 space-y-2 max-w-md">
    <h4 class="text-sm font-semibold text-muted-foreground">Информация о сборке</h4>
    <dl class="text-sm space-y-1">
      <div class="flex justify-between gap-4">
        <dt class="text-muted-foreground">Поток событий</dt>
        <dd class="font-medium">{$connectionStateLabel}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt class="text-muted-foreground">Версия</dt>
        <dd class="font-medium">{$versionInfo?.version ?? "неизвестно"}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt class="text-muted-foreground">Хеш коммита</dt>
        <dd class="font-medium">{$versionInfo?.commit?.substring(0, 7) ?? "неизвестно"}</dd>
      </div>
      <div class="flex justify-between gap-4">
        <dt class="text-muted-foreground">Дата сборки</dt>
        <dd class="font-medium">{$versionInfo?.build_date ?? "неизвестно"}</dd>
      </div>
    </dl>
  </div>
</div>
