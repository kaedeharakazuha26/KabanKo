import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  CopyCheck,
  HelpCircle,
  KeyRound,
  LifeBuoy,
  Loader2,
  MessageSquareWarning,
  Receipt,
  Send,
  ShieldAlert,
  WalletCards,
  type LucideIcon,
} from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { formatManilaDateTime, formatPhp } from '../lib/format';
import { REPORT_CATEGORY_LABELS, REPORT_STATUS_STYLES } from '../lib/reportMeta';
import { useToast } from '../context/ToastContext';
import type {
  ExtractedApiError,
  PagedResponse,
  ProblemReportDto,
  ReportCategory,
  TransactionHistoryItemDto,
} from '../types/api';

interface ProblemPreset {
  category: ReportCategory;
  label: string;
  shortHint: string;
  defaultTitle: string;
  icon: LucideIcon;
  transactionRelated: boolean;
  instantTitle: string;
  instantAnswer: string;
  checklist: string[];
}

const PROBLEM_PRESETS: ProblemPreset[] = [
  {
    category: 'WRONG_TRANSFER',
    label: 'Sent money to the wrong account',
    shortHint: 'Wrong recipient mobile / account',
    defaultTitle: 'Sent money to the wrong account',
    icon: ArrowDownRight,
    transactionRelated: true,
    instantTitle: 'Quick check before escalating',
    instantAnswer:
      'Completed transfers settle immediately on the ledger, so we cannot auto-undo them from the customer side. An admin can review and reverse eligible transfers if the recipient still has sufficient balance.',
    checklist: [
      'Double-check the reference number (TXN-...) and recipient mobile number in your Transactions ledger.',
      'Attach the exact transfer below so the Vault Admin can inspect it right away.',
      'Share the intended recipient details in your description for faster verification.',
    ],
  },
  {
    category: 'DUPLICATE_DEDUCTION',
    label: 'Balance deducted twice',
    shortHint: 'Two charges for one payment',
    defaultTitle: 'Balance deducted twice',
    icon: CopyCheck,
    transactionRelated: true,
    instantTitle: 'Spot the duplicate reference',
    instantAnswer:
      'Each debit in KabanKo creates its own unique TXN reference number. Sometimes a second tap triggers a separate transfer, or a display refresh lags behind the settled balance.',
    checklist: [
      'Refresh your Dashboard and check whether two distinct TXN references appear in Transactions.',
      'Attach the extra transaction reference below so an admin can verify and reverse it if needed.',
      'Mention the date, amount, and whether you submitted the payment more than once.',
    ],
  },
  {
    category: 'MISSING_CASH_IN',
    label: 'Cash-in did not reflect',
    shortHint: 'Top-up missing from balance',
    defaultTitle: 'Cash-in did not reflect',
    icon: WalletCards,
    transactionRelated: true,
    instantTitle: 'Give the ledger a quick refresh',
    instantAnswer:
      'Simulated cash-ins credit instantly once confirmed inside the modal. If you cancelled the dialog or lost connection mid-request, the top-up was not recorded.',
    checklist: [
      'Hit Refresh on your Dashboard and check the Cash In tab in Transactions.',
      'If a cash-in reference exists with the wrong amount or status, attach it below.',
      'Include the approximate time and peso amount you attempted to add.',
    ],
  },
  {
    category: 'UNAUTHORIZED_ACTIVITY',
    label: 'Suspicious or unauthorized transaction',
    shortHint: 'Activity you do not recognize',
    defaultTitle: 'Suspicious or unauthorized transaction',
    icon: ShieldAlert,
    transactionRelated: true,
    instantTitle: 'Lock your kaban first',
    instantAnswer:
      'If you spot a movement or login you did not make, change your password in the Account Settings tab immediately. Updating your password automatically invalidates all other active tokens while keeping this session open.',
    checklist: [
      'Update your password in the Account Settings tab and inspect Security Activity Logs.',
      'Attach the suspicious TXN reference below so an admin can investigate and reverse if eligible.',
      'Note any unfamiliar IP addresses or timestamps from your Security Activity Logs.',
    ],
  },
  {
    category: 'LOGIN_OR_SECURITY',
    label: 'Password or login issue',
    shortHint: 'Sign-in errors or account access',
    defaultTitle: 'Password or login issue',
    icon: KeyRound,
    transactionRelated: false,
    instantTitle: 'Check these common sign-in hiccups',
    instantAnswer:
      'You can sign in using either your email address or your normalized PH mobile number (09XXXXXXXXX). Passwords must be at least 8 characters and are case-sensitive.',
    checklist: [
      'Verify there are no extra spaces or Caps Lock toggled when typing your password.',
      'Check if your account status shows DISABLED — disabled accounts require an admin to reactivate.',
      'Describe the exact error message shown when signing in or changing your password.',
    ],
  },
  {
    category: 'OTHER',
    label: 'Other problem (not listed)',
    shortHint: 'Type your own custom report',
    defaultTitle: '',
    icon: HelpCircle,
    transactionRelated: false,
    instantTitle: 'Tell us what happened in your own words',
    instantAnswer:
      'No preset matches? No problem! Give your report a short title, explain what went wrong, and optionally attach a related transaction reference below so an admin can jump right in.',
    checklist: [
      'Keep the title concise (under 160 characters) so it stands out in the admin inbox.',
      'Include steps to reproduce or exact peso amounts and timestamps if applicable.',
    ],
  },
];

const MAX_TITLE_LENGTH = 160;
const MAX_DESCRIPTION_LENGTH = 1500;
const MAX_REF_LENGTH = 64;

export function ReportProblemSection() {
  const { showToast } = useToast();
  const titleInputId = useId();
  const descriptionInputId = useId();
  const txSelectId = useId();
  const txManualId = useId();
  const formHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<ReportCategory | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [transactionReference, setTransactionReference] = useState('');
  const [selectedTxOption, setSelectedTxOption] = useState('');

  const [recentTransactions, setRecentTransactions] = useState<TransactionHistoryItemDto[]>([]);
  const [txLoading, setTxLoading] = useState(true);

  const [reports, setReports] = useState<ProblemReportDto[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [reportsError, setReportsError] = useState<ExtractedApiError | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<ExtractedApiError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ title?: string; description?: string }>({});

  const loadReports = useCallback(async () => {
    setReportsLoading(true);
    setReportsError(null);
    try {
      const { data } = await api.get<ProblemReportDto[]>('/customer/reports');
      setReports(Array.isArray(data) ? data : []);
    } catch (err) {
      setReportsError(extractApiError(err));
    } finally {
      setReportsLoading(false);
    }
  }, []);

  const loadRecentTransactions = useCallback(async () => {
    setTxLoading(true);
    try {
      const { data } = await api.get<PagedResponse<TransactionHistoryItemDto>>(
        '/customer/transactions',
        {
          params: { filter: 'ALL', page: 0, size: 20 },
        },
      );
      setRecentTransactions(Array.isArray(data?.content) ? data.content : []);
    } catch {
      // Soft failure: users can still type a TXN reference manually.
      setRecentTransactions([]);
    } finally {
      setTxLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
    void loadRecentTransactions();
  }, [loadReports, loadRecentTransactions]);

  const activePreset =
    PROBLEM_PRESETS.find((preset) => preset.category === selectedCategory) ?? null;

  const handleSelectPreset = (preset: ProblemPreset) => {
    setSelectedCategory(preset.category);
    setSubmitError(null);
    setFieldErrors({});
    if (preset.category === 'OTHER') {
      setTitle('');
    } else {
      setTitle(preset.defaultTitle);
    }
  };

  const handleEscalateClick = () => {
    if (selectedCategory === 'OTHER') {
      titleRef.current?.focus();
    } else {
      descriptionRef.current?.focus();
    }
    formHeadingRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  };

  const handleSelectTransaction = (value: string) => {
    setSelectedTxOption(value);
    setTransactionReference(value);
  };

  const handleManualRefChange = (value: string) => {
    setTransactionReference(value);
    const matching = recentTransactions.some((tx) => tx.referenceNumber === value.trim());
    setSelectedTxOption(matching ? value.trim() : '');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    const categoryToSend: ReportCategory = selectedCategory ?? 'OTHER';
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    const trimmedRef = transactionReference.trim();

    const nextErrors: { title?: string; description?: string } = {};
    if (!trimmedTitle) {
      nextErrors.title = 'Please enter a short title for your report.';
    } else if (trimmedTitle.length > MAX_TITLE_LENGTH) {
      nextErrors.title = `Title must not exceed ${MAX_TITLE_LENGTH} characters.`;
    }
    if (!trimmedDescription) {
      nextErrors.description = 'Please describe what happened so an admin can help.';
    } else if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
      nextErrors.description = `Description must not exceed ${MAX_DESCRIPTION_LENGTH} characters.`;
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        category: categoryToSend,
        title: trimmedTitle,
        description: trimmedDescription,
        ...(trimmedRef ? { transactionReference: trimmedRef } : {}),
      };
      await api.post<ProblemReportDto>('/customer/reports', payload);
      showToast(
        'Report sent to Vault Admin.',
        'We flagged it in the inbox — check My Submitted Reports for updates.',
        'success',
      );
      setDescription('');
      setTransactionReference('');
      setSelectedTxOption('');
      if (categoryToSend === 'OTHER') {
        setTitle('');
      }
      setFieldErrors({});
      void loadReports();
    } catch (err) {
      const extracted = extractApiError(err);
      setSubmitError(extracted);
      if (extracted.fieldErrors) {
        setFieldErrors({
          title: extracted.fieldErrors.title,
          description: extracted.fieldErrors.description,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-label="Report a problem" className="card-soft-solid rounded-3xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gold-soft text-amber-800">
            <LifeBuoy className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold text-ink">Help &amp; Report a Problem</h2>
            <p className="text-xs text-ink-muted">
              Pick a common issue for an instant tip, or escalate directly to a Vault Admin.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand">
          <MessageSquareWarning className="h-3.5 w-3.5" aria-hidden="true" />
          Admin Support
        </span>
      </div>

      {/* 6 Problem Preset Cards */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {PROBLEM_PRESETS.map((preset) => {
          const Icon = preset.icon;
          const isSelected = selectedCategory === preset.category;
          return (
            <button
              key={preset.category}
              type="button"
              onClick={() => handleSelectPreset(preset)}
              aria-pressed={isSelected}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition-all ${
                isSelected
                  ? 'border-brand bg-gradient-to-br from-emerald-50 via-teal-50/70 to-amber-50/50 shadow-xs ring-2 ring-brand/25'
                  : 'border-emerald-100 bg-white hover:border-emerald-300 hover:bg-emerald-50/40'
              }`}
            >
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                  isSelected ? 'bg-brand text-white' : 'bg-emerald-50 text-brand'
                }`}
              >
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">{preset.label}</span>
                <span className="mt-0.5 block text-xs text-ink-muted">{preset.shortHint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Instant Ready-Made Answer Card */}
      {activePreset ? (
        <div
          role="region"
          aria-label="Instant help answer"
          className="mt-5 rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 via-teal-50/75 to-white p-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-brand uppercase ring-1 ring-emerald-200">
                Instant Answer &middot; {REPORT_CATEGORY_LABELS[activePreset.category]}
              </span>
              <h3 className="text-base font-extrabold text-ink">{activePreset.instantTitle}</h3>
              <p className="text-sm leading-relaxed text-ink-secondary">
                {activePreset.instantAnswer}
              </p>
              <ul className="mt-2 space-y-1 text-xs text-ink-secondary">
                {activePreset.checklist.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span
                      aria-hidden="true"
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={handleEscalateClick}
              className="btn-kabanko-gradient inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold text-white"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Escalate to Admin</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Report Submission Form */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 space-y-4 rounded-3xl border border-emerald-100 bg-surface/70 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 ref={formHeadingRef} className="text-base font-extrabold text-ink">
            Submit a Report to Admin
          </h3>
          <span className="rounded-full border border-emerald-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-brand">
            {REPORT_CATEGORY_LABELS[selectedCategory ?? 'OTHER']}
          </span>
        </div>

        {submitError ? (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-danger-border bg-danger-bg px-4 py-3 text-danger-text"
          >
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-danger" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold">{submitError.message}</p>
              {submitError.wittyMessage ? (
                <p className="mt-0.5 text-xs">{submitError.wittyMessage}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        <div>
          <label
            htmlFor={titleInputId}
            className="block text-sm font-semibold text-ink-secondary"
          >
            Report title
          </label>
          <input
            ref={titleRef}
            id={titleInputId}
            type="text"
            maxLength={MAX_TITLE_LENGTH}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (fieldErrors.title) {
                setFieldErrors((prev) => ({ ...prev, title: undefined }));
              }
            }}
            placeholder={
              selectedCategory === 'OTHER'
                ? 'Summarize your issue in a few words...'
                : 'e.g. Sent transfer to the wrong mobile number'
            }
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? `${titleInputId}-error` : undefined}
            className="mt-1.5 block min-h-[44px] w-full rounded-xl border border-border-control bg-white px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand"
          />
          {fieldErrors.title ? (
            <p
              id={`${titleInputId}-error`}
              className="mt-1.5 text-xs font-medium text-danger-text"
            >
              {fieldErrors.title}
            </p>
          ) : null}
        </div>

        <div>
          <label
            htmlFor={descriptionInputId}
            className="block text-sm font-semibold text-ink-secondary"
          >
            What happened?
          </label>
          <textarea
            ref={descriptionRef}
            id={descriptionInputId}
            rows={4}
            maxLength={MAX_DESCRIPTION_LENGTH}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              if (fieldErrors.description) {
                setFieldErrors((prev) => ({ ...prev, description: undefined }));
              }
            }}
            placeholder="Share details like amount, date/time, what you expected, and how we can help..."
            aria-invalid={Boolean(fieldErrors.description)}
            aria-describedby={fieldErrors.description ? `${descriptionInputId}-error` : undefined}
            className="mt-1.5 block w-full rounded-xl border border-border-control bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-brand"
          />
          <div className="mt-1 flex items-center justify-between gap-2">
            {fieldErrors.description ? (
              <p
                id={`${descriptionInputId}-error`}
                className="text-xs font-medium text-danger-text"
              >
                {fieldErrors.description}
              </p>
            ) : (
              <span />
            )}
            <span className="text-[11px] text-ink-muted tabular-nums">
              {description.length}/{MAX_DESCRIPTION_LENGTH}
            </span>
          </div>
        </div>

        {/* Transaction Reference Attachment */}
        <div
          className={`space-y-3 rounded-2xl border p-4 ${
            activePreset?.transactionRelated
              ? 'border-amber-200 bg-amber-50/45'
              : 'border-emerald-100 bg-white/80'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
              <Receipt className="h-4 w-4 text-brand" aria-hidden="true" />
              Attach a transaction reference (optional)
            </span>
            {activePreset?.transactionRelated ? (
              <span className="rounded-full border border-amber-200 bg-gold-soft px-2 py-0.5 text-[10px] font-bold text-amber-800">
                Recommended for this issue
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div>
              <label
                htmlFor={txSelectId}
                className="block text-xs font-semibold text-ink-secondary"
              >
                Choose from recent transactions
              </label>
              <select
                id={txSelectId}
                value={selectedTxOption}
                onChange={(event) => handleSelectTransaction(event.target.value)}
                disabled={txLoading || recentTransactions.length === 0}
                className="mt-1 block min-h-[42px] w-full rounded-xl border border-border-control bg-white px-3 text-xs text-ink focus:border-brand disabled:opacity-60"
              >
                <option value="">
                  {txLoading
                    ? 'Loading recent transactions...'
                    : recentTransactions.length === 0
                      ? 'No recent transactions yet'
                      : 'Select a transaction...'}
                </option>
                {recentTransactions.map((tx) => (
                  <option key={tx.referenceNumber} value={tx.referenceNumber}>
                    {tx.referenceNumber} · {formatPhp(tx.amount)} · {tx.counterpartyName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor={txManualId}
                className="block text-xs font-semibold text-ink-secondary"
              >
                Or enter TXN reference manually
              </label>
              <input
                id={txManualId}
                type="text"
                maxLength={MAX_REF_LENGTH}
                value={transactionReference}
                onChange={(event) => handleManualRefChange(event.target.value)}
                placeholder="e.g. TXN-20261221-100001"
                className="mt-1 block min-h-[42px] w-full rounded-xl border border-border-control bg-white px-3 font-mono text-xs text-ink placeholder:font-sans placeholder:text-ink-subtle focus:border-brand"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="btn-kabanko-gradient inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-bold text-white disabled:opacity-60 sm:w-auto"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{submitting ? 'Submitting report...' : 'Submit Report'}</span>
          </button>
        </div>
      </form>

      {/* My Submitted Reports */}
      <div className="mt-7 border-t border-emerald-100 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-ink">My Submitted Reports</h3>
            <p className="text-xs text-ink-muted">Track status updates and admin resolution notes.</p>
          </div>
          <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-bold text-ink-secondary ring-1 ring-emerald-100 tabular-nums">
            {reports.length} {reports.length === 1 ? 'report' : 'reports'}
          </span>
        </div>

        {reportsError ? (
          <div
            role="alert"
            className="mt-4 flex flex-col gap-3 rounded-2xl border border-danger-border bg-danger-bg p-4 text-danger-text sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-2.5 text-sm">
              <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-danger" aria-hidden="true" />
              <p className="font-semibold">{reportsError.message}</p>
            </div>
            <button
              type="button"
              onClick={() => void loadReports()}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg border border-danger-border bg-white px-3 text-xs font-semibold text-danger-text hover:bg-red-50"
            >
              Retry
            </button>
          </div>
        ) : reportsLoading ? (
          <div className="mt-4 space-y-2.5" aria-busy="true" aria-label="Loading submitted reports">
            <div className="h-18 animate-pulse rounded-2xl bg-slate-100" />
            <div className="h-18 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        ) : reports.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-emerald-200 bg-surface/60 px-4 py-8 text-center text-sm text-ink-muted">
            No problem reports submitted yet. Everything in your kaban looks peaceful.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {reports.map((report) => {
              const statusStyle = REPORT_STATUS_STYLES[report.status] ?? REPORT_STATUS_STYLES.OPEN;
              return (
                <li
                  key={report.id}
                  className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusStyle.className}`}
                      >
                        {statusStyle.label}
                      </span>
                      <span className="inline-flex rounded-full border border-emerald-100 bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary">
                        {REPORT_CATEGORY_LABELS[report.category] ?? report.category}
                      </span>
                      {report.transactionReference ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-brand-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-brand tabular-nums">
                          {report.transactionReference}
                        </span>
                      ) : null}
                    </div>
                    <span className="text-[11px] text-ink-muted">
                      {formatManilaDateTime(report.createdAt)}
                    </span>
                  </div>

                  <p className="mt-2 text-sm font-bold text-ink">{report.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    {report.description}
                  </p>

                  {report.adminNote ? (
                    <div className="mt-3 rounded-xl border border-emerald-200/70 bg-emerald-50/70 px-3.5 py-2.5 text-xs">
                      <p className="font-bold text-brand">Admin resolution note</p>
                      <p className="mt-0.5 text-ink-secondary">{report.adminNote}</p>
                      {report.resolvedAt ? (
                        <p className="mt-1 text-[11px] text-ink-muted">
                          Updated {formatManilaDateTime(report.resolvedAt)}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
