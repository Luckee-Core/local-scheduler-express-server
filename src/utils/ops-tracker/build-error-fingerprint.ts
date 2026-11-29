import { createHash } from 'crypto';

const SIGNATURE_MAX = 300;

/** Replaces the parts of an error that change between runs (ids, times, numbers) with placeholders. */
export const normalizeErrorText = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, '<uuid>')
    .replace(/\d{4}-\d{2}-\d{2}[t ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(z|[+-]\d{2}:?\d{2})?/g, '<ts>')
    .replace(/\d{4}-\d{2}-\d{2}/g, '<date>')
    .replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, '<time>')
    .replace(/\b0x[0-9a-f]+\b/g, '<hex>')
    .replace(/\b[0-9a-f]{12,}\b/g, '<hex>')
    .replace(/\d+(\.\d+)?/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SIGNATURE_MAX);

/** The error message inside an HTTP response body: JSON error/message/detail, else the first text line. */
const messageFromBody = (body: string | null): string => {
  const text = (body ?? '').trim();
  if (!text) return '';
  try {
    const json = JSON.parse(text) as Record<string, unknown>;
    for (const key of ['error', 'message', 'detail']) {
      const value = json[key];
      if (typeof value === 'string' && value.trim()) return value;
      if (value && typeof value === 'object' && typeof (value as { message?: unknown }).message === 'string') {
        return (value as { message: string }).message;
      }
    }
  } catch {
    // not JSON
  }
  const stripped = text.replace(/<[^>]+>/g, ' ');
  return stripped.split('\n').find((line) => line.trim())?.trim() ?? '';
};

/**
 * Builds the signature + fingerprint that decide "is this the same error?" (ADR 013).
 * HTTP failures: status + the body's error message (the `error` column is only "HTTP 500").
 * Thrown failures: the error message. Worker log tails are ignored (too noisy).
 */
export const fingerprintFailedRun = (input: {
  httpStatus: number | null;
  error: string | null;
  responseSummary: string | null;
}): { signature: string; fingerprint: string } => {
  const signature =
    input.httpStatus !== null
      ? `http ${input.httpStatus}: ${normalizeErrorText(messageFromBody(input.responseSummary))}`
      : `error: ${normalizeErrorText(input.error ?? 'unknown error')}`;
  const fingerprint = createHash('sha256').update(signature).digest('hex').slice(0, 32);
  return { signature, fingerprint };
};
