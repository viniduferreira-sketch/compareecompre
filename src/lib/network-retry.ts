/** True for browser fetch failures where the request never got a response (dropped connection, server restarting). */
export function isNetworkFailure(error: unknown): boolean {
  return error instanceof TypeError && /failed to fetch|networkerror|load failed|network request failed/i.test(error.message);
}

/** Runs `task`, retrying only dropped-connection failures; real server errors are rethrown immediately. */
export async function withNetworkRetry<T>(task: () => Promise<T>, retries = 2, delayMs = 800): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await task();
    } catch (error) {
      if (attempt >= retries || !isNetworkFailure(error)) throw error;
      await new Promise(resolve => setTimeout(resolve, delayMs * (attempt + 1)));
    }
  }
}
