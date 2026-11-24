export const AUTH_CONFIRM_TIMEOUT_MS = 10_000;

// Auth listeners run while the session lock is held: defer any work that reads it.
export function deferAuthWork(work: () => Promise<unknown>) {
  const timer = setTimeout(() => { void Promise.resolve().then(work).catch(logAuthConfirmationError); }, 0);
  return () => clearTimeout(timer);
}

export class AuthConfirmationTimeout extends Error {
  constructor() {
    super("A verificação do acesso excedeu o prazo de 10 segundos.");
    this.name = "AuthConfirmationTimeout";
  }
}

/** Bound the whole verification, including a stalled request, not just retries. */
export async function confirmAuthUser<T>(
  getUser: () => Promise<{ data: { user: T | null }; error: unknown }>,
  signal: AbortSignal,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let abort: () => void = () => {};
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => { stopped = true; reject(new AuthConfirmationTimeout()); }, AUTH_CONFIRM_TIMEOUT_MS);
    abort = () => { stopped = true; reject(new DOMException("Verification cancelled", "AbortError")); };
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
  });
  const verification = async () => {
    while (!stopped) {
      const { data, error } = await getUser();
      if (stopped) throw new DOMException("Verification cancelled", "AbortError");
      if (error) throw error;
      if (data.user) return data.user;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new DOMException("Verification cancelled", "AbortError");
  };
  try {
    return await Promise.race([verification(), deadline]);
  } finally {
    stopped = true;
    clearTimeout(timer);
    signal.removeEventListener("abort", abort);
  }
}

/** Never log raw exceptions, request URLs, sessions or credential-bearing fields. */
export function logAuthConfirmationError(error: unknown) {
  const record = typeof error === "object" && error !== null ? error : {};
  const message = "message" in record && typeof record.message === "string" ? record.message : "Falha sem mensagem do serviço de autenticação";
  const safeMessage = message
    .replace(/https?:\/\/\S+/gi, "[endereço omitido]")
    .replace(/(?:access_token|refresh_token|authorization|code|secret|password|token)\s*[:=]\s*[^\s,;]+/gi, "[credencial omitida]")
    .replace(/\b[A-Za-z0-9_-]{20,}(?:\.[A-Za-z0-9_-]+)*\b/g, "[valor omitido]")
    .slice(0, 300);
  console.error("[auth-confirmation] Falha ao verificar usuário", {
    cause: error instanceof AuthConfirmationTimeout ? "timeout" : "authentication_error",
    message: safeMessage,
    status: "status" in record && typeof record.status === "number" ? record.status : null,
  });
}