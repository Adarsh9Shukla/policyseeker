const EMBEDDING_INTERVAL_MS = 6_000;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getHttpStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }

  const value = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown };
  };

  const status =
    value.status ??
    value.statusCode ??
    value.response?.status;

  return typeof status === "number" ? status : undefined;
}

export async function withGeminiRetry<T>(
  operation: () => Promise<T>,
  maxAttempts = 5,
): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      // Space out attempts, including attempts after successful calls.
      await sleep(EMBEDDING_INTERVAL_MS);
      return await operation();
    } catch (error) {
      const status = getHttpStatus(error);
      const isRetryable =
        status === 429 ||
        status === 408 ||
        (status !== undefined && status >= 500);

      if (!isRetryable || attempt === maxAttempts) {
        throw error;
      }

      // Exponential backoff: 2, 4, 8, 16 seconds, plus jitter.
      const backoffMs =
        2_000 * 2 ** (attempt - 1) + Math.floor(Math.random() * 1_000);

      console.warn("Gemini embedding request will be retried", {
        status,
        attempt,
        backoffMs,
      });

      await sleep(backoffMs);
    }
  }

  throw new Error("Gemini embedding retries exhausted.");
}