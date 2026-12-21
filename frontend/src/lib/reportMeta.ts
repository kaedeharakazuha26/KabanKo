import type { ReportCategory, ReportStatus } from '../types/api';

export const REPORT_CATEGORY_LABELS: Record<ReportCategory, string> = {
  WRONG_TRANSFER: 'Sent to wrong account',
  DUPLICATE_DEDUCTION: 'Balance deducted twice',
  MISSING_CASH_IN: 'Cash-in did not reflect',
  UNAUTHORIZED_ACTIVITY: 'Suspicious activity',
  LOGIN_OR_SECURITY: 'Password or login issue',
  OTHER: 'Other problem',
};

export const REPORT_STATUS_STYLES: Record<ReportStatus, { label: string; className: string }> = {
  OPEN: {
    label: 'Open',
    className: 'border-amber-200 bg-gold-soft text-amber-800',
  },
  IN_REVIEW: {
    label: 'In Review',
    className: 'border-teal-200 bg-teal-50 text-teal-800',
  },
  RESOLVED: {
    label: 'Resolved',
    className: 'border-brand-border bg-brand-soft text-brand',
  },
  REJECTED: {
    label: 'Rejected',
    className: 'border-danger-border bg-danger-bg text-danger-text',
  },
};

export const ADMIN_COUNTS_CHANGED_EVENT = 'kabanko:admin-counts-changed';

export function notifyAdminCountsChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(ADMIN_COUNTS_CHANGED_EVENT));
  }
}
