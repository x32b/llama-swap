import { describe, expect, it } from "vitest";
import { cancelLabel, formatBytes, jobStatus, liveElapsedMs, requestHeader, sessionID } from "./inflight";

describe("inflight helpers", () => {
  it("looks up headers case-insensitively", () => {
    expect(requestHeader({ "User-Agent": "agent" }, "user-agent")).toBe("agent");
  });

  it("uses configured session header precedence", () => {
    const headers = { "X-Litellm-Session-Id": "second", "X-Session-Id": "first" };
    expect(sessionID(headers, ["x-session-id", "x-litellm-session-id"])).toBe("first");
  });

  it("formats byte counts", () => {
    expect(formatBytes(42)).toBe("42 Б");
    expect(formatBytes(2048)).toBe("2.00 КБ");
  });

  it("describes background jobs", () => {
    expect(jobStatus({ id: "a", state: "queued", progress: 0 })).toBe("в очереди");
    expect(jobStatus({ id: "a", state: "running", progress: 45 })).toBe("выполняется 45%");
    expect(jobStatus({ id: "a", state: "running" })).toBe("выполняется");
    expect(jobStatus({ id: "a", state: "completed", progress: 100 })).toBe("ожидание загрузки");
  });

  it("labels cancelling by what it does", () => {
    expect(cancelLabel(undefined)).toBe("Отменить запрос");
    expect(cancelLabel({ id: "a", state: "running" })).toBe("Отменить задание");
    expect(cancelLabel({ id: "a", state: "completed" })).toBe("Освободить модель (видео может быть потеряно)");
  });

  it("advances server elapsed time from a client-local receipt time", () => {
    expect(liveElapsedMs(250, 1_000, 2_500)).toBe(1_750);
  });
});
