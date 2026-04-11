/**
 * FileName: event-types.constants.ts
 * Description: Catalogs of valid event type identifiers, notification channels,
 *              and notification status values used throughout the notification system.
 * Authors: Juan Pablo Narchi
 * Last Modification made:
 * 09/04/2026 [Juan Pablo Narchi] Created as part of ST-1 notification system implementation.
 */

export const EVENT_TYPES = {
  REQUEST_CREATED: 'request_created',
  REQUEST_APPROVED: 'request_approved',
  REQUEST_DENIED: 'request_denied',
  REQUEST_UPDATED: 'request_updated',
  VOUCHER_SUBMITTED: 'voucher_submitted',
  VOUCHER_APPROVED: 'voucher_approved',
  VOUCHER_DENIED: 'voucher_denied',
  RESERVATION_CREATED: 'reservation_created',
} as const;

export const NOTIFICATION_CHANNEL = {
  EMAIL: 'email',
  IN_APP: 'in_app',
} as const;

export const NOTIFICATION_STATUS = {
  PENDING: 'pending',
  SENT: 'sent',
  FAILED: 'failed',
  RETRYING: 'retrying',
} as const;
