const REQUEST_TIMEOUT_MS = 15_000;
const RETRYABLE_STATUS_CODES = new Set([502, 503, 504]);

export class RequestTimeoutError extends Error {
  constructor() {
    super("The request timed out. Please try again.");
    this.name = "RequestTimeoutError";
  }
}

export interface TimedJsonResponse {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

async function withRequestTimeout<T>(
  task: (signal: AbortSignal) => Promise<T>,
  externalSignal?: AbortSignal | null,
): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const abortFromExternalSignal = () => controller.abort();

  if (externalSignal?.aborted) {
    controller.abort();
  } else {
    externalSignal?.addEventListener("abort", abortFromExternalSignal, {
      once: true,
    });
  }

  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    return await task(controller.signal);
  } catch (error) {
    if (timedOut) {
      throw new RequestTimeoutError();
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", abortFromExternalSignal);
  }
}

export function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  return withRequestTimeout(
    (signal) => fetch(url, { ...options, signal }),
    options.signal,
  );
}

export async function fetchJsonWithTimeout(
  url: string,
  options: RequestInit = {},
): Promise<TimedJsonResponse> {
  const method = (options.method || "GET").toUpperCase();
  const canRetry = method === "GET";

  for (let attempt = 0; ; attempt += 1) {
    try {
      const { response, body } = await withRequestTimeout(async (signal) => {
        const response = await fetch(url, { ...options, signal });
        const body = await response.text();
        return { response, body };
      }, options.signal);

      if (
        canRetry &&
        attempt === 0 &&
        RETRYABLE_STATUS_CODES.has(response.status)
      ) {
        continue;
      }

      return {
        ok: response.ok,
        status: response.status,
        json: async () => JSON.parse(body) as unknown,
      };
    } catch (error) {
      const retryableError =
        error instanceof RequestTimeoutError || error instanceof TypeError;
      if (canRetry && attempt === 0 && retryableError) {
        continue;
      }
      throw error;
    }
  }
}
