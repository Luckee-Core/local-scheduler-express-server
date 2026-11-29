/**
 * Ops tracker ticket link (ADR 013): ties a (task, error fingerprint) to one ops-tracker ticket.
 */

export type OpsTrackerTicketLinkStatus =
  | 'pending'
  | 'needs_review'
  | 'processing'
  | 'created'
  | 'failed'
  | 'ticket_deleted';

export type OpsTrackerTicketLink = {
  id: string;
  taskId: string;
  errorFingerprint: string;
  /** Normalized error text the fingerprint is hashed from. */
  errorSignature: string;
  /** Raw error from the first run, for people. */
  errorSample: string;
  /** Text sent to ops tracker (kept for retries). */
  reportText: string;
  status: OpsTrackerTicketLinkStatus;
  opsRequestId: string | null;
  opsTicketId: string | null;
  /** Last problem talking to ops tracker (null when fine). */
  lastError: string | null;
  firstRunId: string | null;
  lastRunId: string | null;
  occurrenceCount: number;
  occurrencesSinceComment: number;
  firstSeenAt: string;
  lastSeenAt: string;
  lastCommentedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type InsertOpsTrackerTicketLinkInput = {
  id: string;
  taskId: string;
  errorFingerprint: string;
  errorSignature: string;
  errorSample: string;
  reportText: string;
  runId: string;
};

export type UpdateOpsTrackerTicketLinkInput = {
  id: string;
  status: OpsTrackerTicketLinkStatus;
  opsRequestId?: string | null;
  opsTicketId?: string | null;
  lastError: string | null;
};
