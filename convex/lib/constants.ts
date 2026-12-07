export const DAY_MS = 24 * 60 * 60 * 1000;

/** Maximum borrow window. */
export const MAX_LOAN_DAYS = 60;

/** Outbox delivery attempts before a notification is marked failed. */
export const MAX_DELIVERY_ATTEMPTS = 4;

/** Backoff between outbox attempts. */
export const RETRY_DELAYS_MS = [30_000, 120_000, 600_000];
