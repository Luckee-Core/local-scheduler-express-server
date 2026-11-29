import { OPS_TRACKER_REQUEST_TIMEOUT_MS, OPS_TRACKER_SOURCE, type OpsTrackerConfig } from './config';

/** Ops tracker's external ticket state (its ADR 046). */
export type OpsTrackerExternalTicket = {
  requestId: string;
  status: 'created' | 'needs_review' | 'processing' | 'failed';
  ticketId: string | null;
  error: string | null;
};

export type OpsTrackerResponse<T> = { httpStatus: number; data: T | null; error: string | null };

const call = async <T>(
  config: OpsTrackerConfig,
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
): Promise<OpsTrackerResponse<T>> => {
  const response = await fetch(`${config.baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-dispatcher-gate-secret': config.gateSecret },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(OPS_TRACKER_REQUEST_TIMEOUT_MS),
  });
  const json = (await response.json().catch(() => null)) as { data?: T; error?: string } | null;
  return {
    httpStatus: response.status,
    data: json?.data ?? null,
    error: json?.error ?? (response.ok ? null : `HTTP ${response.status}`),
  };
};

/** POST /api/external/tickets — idempotent on externalKey (the link id). */
export const postOpsTrackerExternalTicket = (config: OpsTrackerConfig, externalKey: string, text: string) =>
  call<OpsTrackerExternalTicket>(config, 'POST', '/api/external/tickets', {
    source: OPS_TRACKER_SOURCE,
    externalKey,
    text,
  });

/** GET /api/external/tickets/:requestId — side-effect free status check. */
export const getOpsTrackerExternalTicket = (config: OpsTrackerConfig, requestId: string) =>
  call<OpsTrackerExternalTicket>(
    config,
    'GET',
    `/api/external/tickets/${encodeURIComponent(requestId)}?source=${OPS_TRACKER_SOURCE}`,
  );

/** Ops tracker's own 404 for a deleted ticket ("Ticket not found: <id>"), as opposed to a gateway 404. */
export const isOpsTrackerTicketNotFound = (response: OpsTrackerResponse<unknown>): boolean =>
  response.httpStatus === 404 && (response.error ?? '').startsWith('Ticket not found');

/** POST /api/external/tickets/:ticketId/comments — 404 when the ticket was deleted. */
export const postOpsTrackerTicketComment = (config: OpsTrackerConfig, ticketId: string, body: string) =>
  call<{ ticket: { id: string; status: string } }>(
    config,
    'POST',
    `/api/external/tickets/${encodeURIComponent(ticketId)}/comments`,
    { source: OPS_TRACKER_SOURCE, body },
  );
