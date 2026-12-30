import { describe, expect, it, vi } from "vitest";
import { isNetworkFailure, withNetworkRetry } from "./network-retry";

describe("withNetworkRetry", () => {
  it("retries a dropped connection and returns the later result", async () => {
    const task = vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue("ok");
    await expect(withNetworkRetry(task, 2, 0)).resolves.toBe("ok");
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("does not retry real server errors", async () => {
    const task = vi.fn().mockRejectedValue(new Error("HTTP 500"));
    await expect(withNetworkRetry(task, 2, 0)).rejects.toThrow("HTTP 500");
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("gives up after the retry limit", async () => {
    const task = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(withNetworkRetry(task, 2, 0)).rejects.toThrow("Failed to fetch");
    expect(task).toHaveBeenCalledTimes(3);
  });

  it("recognises only fetch network failures", () => {
    expect(isNetworkFailure(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkFailure(new TypeError("x is undefined"))).toBe(false);
  });
});
