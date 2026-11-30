export interface RetryOptions {
  maxRetries: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

export async function fetchWithRetry(
  input: string,
  init: RequestInit,
  options: RetryOptions,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const max = Math.max(0, options.maxRetries);
  const baseDelay = options.baseDelayMs ?? 500;
  let attempt = 0;

  while (true) {
    options.signal?.throwIfAborted();

    const res = await fetchImpl(input, {
      ...init,
      signal: options.signal,
    });

    if (res.ok || !isRetryableStatus(res.status) || attempt >= max) {
      return res;
    }

    attempt += 1;
    const delay = baseDelay * 2 ** (attempt - 1);
    await abortableSleep(delay, options.signal);
  }
}

async function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (!signal) {
    await new Promise((r) => setTimeout(r, ms));
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort);
  });
}