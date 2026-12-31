import { describe, it, expect, vi, afterEach } from "vitest";
import {
  formatDuration,
  formatSpeed,
  formatTokenCount,
  formatFileSize,
  formatCapacity,
  formatRelativeTime,
  formatAbsoluteTime,
  formatUptime,
} from "./format";

describe("formatDuration", () => {
  it("defaults to seconds with 2 decimals", () => {
    expect(formatDuration(1500)).toBe("1.50 с");
    expect(formatDuration(0)).toBe("0.00 с");
    expect(formatDuration(250)).toBe("0.25 с");
  });

  it("honors custom precision", () => {
    expect(formatDuration(1500, { precision: 1 })).toBe("1.5 с");
  });

  it("renders sub-second durations as ms when subSecondMs is set", () => {
    expect(formatDuration(850, { precision: 1, subSecondMs: true })).toBe("850 мс");
    expect(formatDuration(1500, { precision: 1, subSecondMs: true })).toBe("1.5 с");
    expect(formatDuration(999, { subSecondMs: true })).toBe("999 мс");
  });
});

describe("formatSpeed", () => {
  it("formats tokens per second", () => {
    expect(formatSpeed(42.5)).toBe("42.50 токенов/с");
    expect(formatSpeed(0)).toBe("0.00 токенов/с");
  });

  it("reports negative values as unknown", () => {
    expect(formatSpeed(-1)).toBe("неизвестно");
  });
});

describe("formatTokenCount", () => {
  it("formats counts with grouping", () => {
    expect(formatTokenCount(0)).toBe("0");
    expect(formatTokenCount(1234)).toBe((1234).toLocaleString());
  });

  it("reports negative values as unknown", () => {
    expect(formatTokenCount(-1)).toBe("неизвестно");
  });
});

describe("formatFileSize", () => {
  it("formats bytes", () => {
    expect(formatFileSize(512)).toBe("512 Б");
  });

  it("formats kilobytes", () => {
    expect(formatFileSize(2048)).toBe("2.0 КБ");
  });

  it("formats megabytes", () => {
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5.0 МБ");
  });
});

describe("formatCapacity", () => {
  it("formats binary hardware capacities", () => {
    expect(formatCapacity(24 * 1024 ** 3)).toBe("24.0 ГиБ");
    expect(formatCapacity(1.5 * 1024 ** 4)).toBe("1.50 ТиБ");
  });

  it("handles unavailable capacities", () => {
    expect(formatCapacity(0)).toBe("Не определено");
  });
});

describe("formatRelativeTime", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("formats relative times", () => {
    const now = new Date("2026-06-28T12:00:00Z");
    vi.useFakeTimers();
    vi.setSystemTime(now);

    expect(formatRelativeTime("2026-06-28T11:59:58Z")).toBe("сейчас");
    expect(formatRelativeTime("2026-06-28T11:59:30Z")).toBe("30 с назад");
    expect(formatRelativeTime("2026-06-28T11:55:00Z")).toBe("5 мин назад");
    expect(formatRelativeTime("2026-06-28T09:00:00Z")).toBe("3 ч назад");
    const olderThanOneDay = new Date(2026, 5, 25, 12, 34, 56);
    expect(formatRelativeTime(olderThanOneDay.toISOString())).toBe("2026-06-25 12:34:56");
  });
});

describe("formatAbsoluteTime", () => {
  it("formats a timestamp in local time", () => {
    expect(formatAbsoluteTime(new Date(2026, 0, 2, 3, 4, 5).toISOString())).toBe(
      "2026-01-02 03:04:05"
    );
  });

  it("is unaffected by how recent the timestamp is", () => {
    expect(formatAbsoluteTime(new Date(2026, 11, 31, 23, 59, 59).toISOString())).toBe(
      "2026-12-31 23:59:59"
    );
  });
});

describe("formatUptime", () => {
  it("shows seconds under a minute", () => {
    expect(formatUptime(0)).toBe("0 с");
    expect(formatUptime(42_900)).toBe("42 с");
  });

  it("shows the two largest units", () => {
    expect(formatUptime((5 * 60 + 12) * 1000)).toBe("5 мин 12 с");
    expect(formatUptime((2 * 3600 + 5 * 60 + 30) * 1000)).toBe("2 ч 5 мин");
    expect(formatUptime((3 * 86400 + 4 * 3600 + 59 * 60) * 1000)).toBe("3 д 4 ч");
  });

  it("clamps negative durations from clock skew to 0s", () => {
    expect(formatUptime(-5000)).toBe("0 с");
  });
});
