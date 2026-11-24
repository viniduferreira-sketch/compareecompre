import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTH_CONFIRM_TIMEOUT_MS, AuthConfirmationTimeout, confirmAuthUser, deferAuthWork, logAuthConfirmationError } from "./auth-confirmation";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
describe("authentication callback", () => {
  it("does not reenter session reads inside auth notification", async () => {
    vi.useFakeTimers();
    let sessionLocked = true;
    const reads: boolean[] = [];
    deferAuthWork(async () => { reads.push(sessionLocked); });
    expect(reads).toEqual([]);
    sessionLocked = false;
    await vi.runAllTimersAsync();
    expect(reads).toEqual([false]);
  });
  it("cancels deferred auth work on unmount", async () => {
    vi.useFakeTimers();
    const work = vi.fn().mockResolvedValue(undefined);
    deferAuthWork(work)();
    await vi.runAllTimersAsync();
    expect(work).not.toHaveBeenCalled();
  });
  it("handles failures of deferred auth work", async () => {
    vi.useFakeTimers();
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    deferAuthWork(async () => { throw new Error("Failed to fetch"); });
    await vi.runAllTimersAsync();
    expect(log).toHaveBeenCalledWith("[auth-confirmation] Falha ao verificar usuário", expect.objectContaining({ message: "Failed to fetch" }));
  });
  for (const provider of ["google", "lovable"]) {
    it(`confirms the ${provider} session`, async () => {
      const user = { id: provider };
      await expect(confirmAuthUser(async () => ({ data: { user }, error: null }), new AbortController().signal)).resolves.toEqual(user);
    });
  }
  it("ends a hung request after 10 seconds", async () => {
    vi.useFakeTimers();
    expect(AUTH_CONFIRM_TIMEOUT_MS).toBe(10_000);
    const promise = confirmAuthUser(() => new Promise(() => {}), new AbortController().signal);
    const assertion = expect(promise).rejects.toBeInstanceOf(AuthConfirmationTimeout);
    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;
  });
  it("handles rejected requests", async () => {
    await expect(confirmAuthUser(async () => { throw new Error("Failed to fetch"); }, new AbortController().signal)).rejects.toThrow("Failed to fetch");
  });
  it("handles returned auth errors", async () => {
    const error = { message: "Invalid session", status: 401 };
    await expect(confirmAuthUser(async () => ({ data: { user: null }, error }), new AbortController().signal)).rejects.toEqual(error);
  });
  it("waits for session hydration", async () => {
    vi.useFakeTimers();
    const getUser = vi.fn().mockResolvedValueOnce({ data: { user: null }, error: null }).mockResolvedValue({ data: { user: { id: "admin" } }, error: null });
    const promise = confirmAuthUser(getUser, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(500);
    await expect(promise).resolves.toEqual({ id: "admin" });
  });
  it("does not retry after timeout or cancellation", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const getUser = vi.fn().mockResolvedValue({ data: { user: null }, error: null });
    const promise = confirmAuthUser(getUser, controller.signal);
    const assertion = expect(promise).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await assertion;
    await vi.advanceTimersByTimeAsync(20_000);
    expect(getUser).toHaveBeenCalledTimes(1);
  });
  it("logs the cause but redacts credentials and URLs", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    logAuthConfirmationError({ message: "Failed to fetch https://example.com/?code=sensitive access_token=private-secret", status: 401 });
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain("Failed to fetch");
    expect(logged).toContain("401");
    expect(logged).not.toContain("sensitive");
    expect(logged).not.toContain("private-secret");
  });
});
import { authErrorCode } from "./auth-confirmation";
describe("sessão ausente durante o retorno", () => {
  it("espera a sessão chegar em vez de falhar na primeira resposta", async () => {
    vi.useRealTimers();
    const missing = Object.assign(new Error("Auth session missing!"), { name: "AuthSessionMissingError", status: 400 });
    let calls = 0;
    const user = await confirmAuthUser(async () => (++calls < 3 ? { data: { user: null }, error: missing } : { data: { user: { id: "u" } }, error: null }), new AbortController().signal);
    expect(user).toEqual({ id: "u" });
    expect(calls).toBe(3);
    expect(authErrorCode(missing)).toBe("SESSAO_AUSENTE");
  });
});
