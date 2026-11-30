/** Redact bearer tokens from error strings before logging. */
export function sanitizeForLog(message: string): string {
  return message.replace(/Bearer\s+\S+/gi, 'Bearer [redacted]').replace(/sk-\S+/g, 'sk-[redacted]');
}

export class AiProviderError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(sanitizeForLog(message));
    this.name = 'AiProviderError';
    this.status = status;
  }
}