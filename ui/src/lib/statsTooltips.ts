import type { PhaseStats } from "./types";

/** The phases a stats line can describe. */
export type PhaseKind = "prompt" | "reasoning" | "response" | "generation";

export type PhaseMetric = "tokens" | "time" | "speed" | "perToken";

export const PHASE_LABEL: Record<PhaseKind, string> = {
  prompt: "Запрос",
  reasoning: "Рассуждение",
  response: "Ответ",
  generation: "Генерация",
};

/** One-line description of a phase, for its row label. */
export const PHASE_TOOLTIP: Record<PhaseKind, string> = {
  prompt: "Обработка запроса: модель считывает всё отправленное ей в этом шаге, прежде чем начать генерировать.",
  reasoning: "Рассуждение: что модель вывела до начала ответа.",
  response: "Ответ: видимый ответ после рассуждений.",
  generation: "Генерация: всё, что модель создала в этом шаге, — рассуждение и ответ вместе.",
};

const SPLIT_NOTE =
  " ~ Приблизительно: бэкенд сообщает одну общую цифру за всю генерацию; она распределяется между рассуждением и ответом по потоковым фрагментам, граница — первый токен ответа.";
const CHUNK_NOTE = " ~ Оценка по потоковым фрагментам, пока бэкенд не сообщит точное количество.";
const BROWSER_NOTE = " ~ Измерено в браузере, а не бэкендом.";

/** Tooltip for one value of a phase, explaining what it measures and how. */
export function phaseValueTooltip(kind: PhaseKind, metric: PhaseMetric, phase: PhaseStats): string {
  const approxSpeed = phase.approxTokens || phase.approxTimings;
  switch (metric) {
    case "tokens":
      switch (kind) {
        case "prompt":
          return "Токены запроса: всё, что отправлено модели в этом шаге (системный промпт, история и сообщение), включая токены, взятые из кэша.";
        case "reasoning":
          return "Токены рассуждения: созданы до ответа." + (phase.approxTokens ? SPLIT_NOTE : "");
        case "response":
          return "Токены ответа: видимый ответ." + (phase.approxTokens ? SPLIT_NOTE : "");
        case "generation":
          return "Сгенерированные токены: рассуждение и ответ вместе." + (phase.approxTokens ? CHUNK_NOTE : "");
      }
      break;
    case "time":
      switch (kind) {
        case "prompt":
          return phase.approxTimings
            ? "Время до первого токена, измеренное в браузере: включает очередь, загрузку модели и обработку запроса."
            : "Время предварительной обработки: сколько времени бэкенд потратил на токены запроса, которых ещё не было в кэше.";
        case "reasoning":
          return "Время рассуждения: от первого токена рассуждения до первого токена ответа." + (phase.approxTimings ? BROWSER_NOTE : "");
        case "response":
          return "Время ответа: от первого до последнего токена ответа." + (phase.approxTimings ? BROWSER_NOTE : "");
        case "generation":
          return phase.approxTimings
            ? "Время генерации: от первого до последнего потокового токена, измерено в браузере."
            : "Время генерации: сколько времени бэкенд потратил на вывод токенов, рассуждение и ответ вместе.";
      }
      break;
    case "speed":
      switch (kind) {
        case "prompt":
          return (
            "Скорость предварительной обработки: токены запроса в секунду, только токены, не взятые из кэша." +
            (phase.approxTimings ? " ~ На основе измеренного в браузере времени до первого токена." : "")
          );
        case "reasoning":
          return "Скорость рассуждения: токены рассуждения в секунду." + (approxSpeed ? " ~ Рассчитано по приблизительным значениям." : "");
        case "response":
          return "Скорость ответа: токены ответа в секунду." + (approxSpeed ? " ~ Рассчитано по приблизительным значениям." : "");
        case "generation":
          return "Скорость генерации: токены в секунду за весь шаг." + (approxSpeed ? " ~ Рассчитано по приблизительным значениям." : "");
      }
      break;
    case "perToken":
      return kind === "prompt"
        ? "Среднее время обработки одного токена запроса, не взятого из кэша."
        : "Среднее время создания одного токена: величина, обратная скорости.";
  }
  return "";
}

/** Tooltips for the details under the stats table. */
export const DETAIL_TOOLTIP = {
  cached:
    "Токены запроса, взятые из KV-кэша бэкенда, поэтому их предварительная обработка не занимает времени. Доля от всего запроса указана в скобках.",
  draft:
    "Спекулятивное декодирование / MTP: токены, предложенные черновой моделью, сколько из них приняла основная модель и доля принятия. Чем выше, тем эффективнее черновая модель.",
  firstToken:
    "Время от отправки запроса до первого потокового токена, измеренное в браузере. Включает очередь, загрузку модели и обработку запроса.",
  wall: "Время от отправки запроса до последнего потокового токена, измеренное в браузере.",
  context:
    "Какую часть контекстного окна модели занял этот шаг: запрос плюс сгенерированные токены относительно длины контекста модели.",
  stop: "Причина остановки генерации: модель завершила свой ответ, достигла лимита max_tokens, вызвала инструмент или вы её отменили.",
  waiting: "Ожидание первого токена: запрос отправлен, но модель пока ничего не вывела.",
  columnTokens: "Количество токенов. Знак ~ означает оценку; наведите на значение, чтобы узнать, как оно получено.",
  columnTime: "Время, затраченное на каждую фазу.",
  columnSpeed: "Токенов в секунду в каждой фазе.",
  columnPerToken: "Среднее время на токен в каждой фазе.",
} as const;
