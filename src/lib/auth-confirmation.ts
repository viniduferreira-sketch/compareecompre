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
      if (error && !isSessionMissing(error)) throw error;
      if (!error && data.user) return data.user;
      // A missing session can still be landing from the sign-in return: keep waiting until the deadline.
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

export function isSessionMissing(error: unknown) {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AuthSessionMissingError";
}

/** Short, credential-free code shown on screen so the cause can be reported without the console. */
export function authErrorCode(error: unknown) {
  if (error instanceof AuthConfirmationTimeout) return "TEMPO_ESGOTADO";
  if (isSessionMissing(error)) return "SESSAO_AUSENTE";
  const record = typeof error === "object" && error !== null ? error : {};
  if ("status" in record && typeof record.status === "number" && record.status > 0) return `HTTP_${record.status}`;
  if ("message" in record && typeof record.message === "string" && /fetch|network/i.test(record.message)) return "REDE";
  const name = "name" in record && typeof record.name === "string" ? record.name.replace(/[^A-Za-z]/g, "").slice(0, 40) : "";
  return name || "DESCONHECIDO";
}
