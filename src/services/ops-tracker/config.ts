/** Caller name local-scheduler sends to ops tracker (ADR 013). */
export const OPS_TRACKER_SOURCE = 'local-scheduler';

/** Ops tracker caps the text at 4000 characters. */
export const OPS_TRACKER_TEXT_MAX = 4000;

/** Ops tracker's create call runs AI steps and may cold-start the API; the gateways allow 120s. */
export const OPS_TRACKER_REQUEST_TIMEOUT_MS = 110_000;

/** How often links waiting on ops tracker are re-checked. */
export const OPS_TRACKER_SYNC_CRON = '*/10 * * * *';

export type OpsTrackerConfig = {
  /** `{express gateway}/my-ops-tracker`, e.g. http://127.0.0.1:3115/my-ops-tracker */
  baseUrl: string;
  /** The express gateway's caller secret, sent as `x-dispatcher-gate-secret`. */
  gateSecret: string;
  /** Minimum gap between "seen again" comments on one ticket. */
  commentIntervalMs: number;
};

/**
 * Reads OPS_TRACKER_API_URL (ops tracker through the express gateway) + EXPRESS_GATEWAY_GATE_SECRET.
 * Returns null (reporting disabled) when either is missing.
 */
export const readOpsTrackerConfig = (): OpsTrackerConfig | null => {
  const baseUrl = process.env.OPS_TRACKER_API_URL?.trim().replace(/\/$/, '');
  const gateSecret = process.env.EXPRESS_GATEWAY_GATE_SECRET?.trim();
  if (!baseUrl || !gateSecret) return null;
  const hours = Number(process.env.OPS_TRACKER_COMMENT_INTERVAL_HOURS);
  return {
    baseUrl,
    gateSecret,
    commentIntervalMs: (Number.isFinite(hours) && hours >= 0 ? hours : 24) * 60 * 60 * 1000,
  };
};
