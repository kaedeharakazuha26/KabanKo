import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowDownLeft,
  ArrowLeftRight,
  Landmark,
  Shield,
  Users,
} from 'lucide-react';
import { api, extractApiError } from '../../lib/api';
import { formatPhp } from '../../lib/format';
import type {
  AdminDashboardResponse,
  AdminReportPeriod,
  AdminReportResponse,
  ExtractedApiError,
  ReportBucketDto,
} from '../../types/api';

const REPORT_TABS: { value: AdminReportPeriod; label: string }[] = [
  { value: 'daily', label: 'Daily (14d)' },
  { value: 'monthly', label: 'Monthly (12m)' },
];

function toNumeric(value: number | string | null | undefined): number {
  const num = typeof value === 'number' ? value : Number(String(value ?? 0).trim());
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function formatAxisTick(value: number): string {
  if (value === 0) return '₱0';
  if (value >= 1_000_000) return `₱${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `₱${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}k`;
  return `₱${Math.round(value)}`;
}

function formatShortBucketLabel(label: string, period: AdminReportPeriod): string {
  if (period === 'daily') {
    const parts = label.split('-');
    if (parts.length === 3) {
      return `${parts[1]}/${parts[2]}`;
    }
  }
  const monthParts = label.split('-');
  if (monthParts.length === 2) {
    const monthNames = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    const monthIndex = Number(monthParts[1]) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      return `${monthNames[monthIndex]} '${monthParts[0].slice(-2)}`;
    }
  }
  return label;
}

interface VolumeBarChartProps {
  buckets: ReportBucketDto[];
  period: AdminReportPeriod;
}

function VolumeBarChart({ buckets, period }: VolumeBarChartProps) {
  const titleId = useId();
  const [hoveredBucket, setHoveredBucket] = useState<ReportBucketDto | null>(null);

  const maxVolume = useMemo(() => {
    let max = 0;
    for (const bucket of buckets) {
      max = Math.max(max, toNumeric(bucket.cashInVolume), toNumeric(bucket.transferVolume));
    }
    return max;
  }, [buckets]);

  const chartHeight = 230;
  const paddingTop = 20;
  const paddingBottom = 38;
  const paddingLeft = 64;
  const paddingRight = 16;
  const plotHeight = chartHeight - paddingTop - paddingBottom;
  const groupWidth = Math.max(54, Math.min(82, buckets.length > 0 ? 780 / buckets.length : 64));
  const chartWidth = Math.max(640, paddingLeft + paddingRight + buckets.length * groupWidth);
  const barWidth = Math.min(20, Math.max(12, Math.floor(groupWidth * 0.28)));
  const barGap = 4;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const scaleMax = maxVolume > 0 ? maxVolume : 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-brand" aria-hidden="true" />
            <span>Cash In</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs bg-slate-700" aria-hidden="true" />
            <span>Transfers</span>
          </span>
        </div>

        <div
          aria-live="polite"
          className="min-h-[24px] text-xs font-medium text-ink-muted tabular-nums"
        >
          {hoveredBucket ? (
            <span>
              <strong className="text-ink">{hoveredBucket.label}</strong> &middot;{' '}
              {hoveredBucket.transactionCount} tx &middot; Cash In{' '}
              <strong className="text-brand">{formatPhp(hoveredBucket.cashInVolume)}</strong>{' '}
              &middot; Transfers{' '}
              <strong className="text-ink">{formatPhp(hoveredBucket.transferVolume)}</strong>
            </span>
          ) : (
            <span>Hover or focus a bar group for exact totals.</span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface p-3">
        <svg
          role="img"
          aria-labelledby={titleId}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="h-auto w-full min-w-[540px]"
        >
          <title id={titleId}>
            {period === 'daily'
              ? 'Daily cash-in and transfer volumes over the last 14 days'
              : 'Monthly cash-in and transfer volumes over the last 12 months'}
          </title>

          {/* Horizontal gridlines & Y-axis labels */}
          {yTicks.map((ratio) => {
            const y = paddingTop + plotHeight * (1 - ratio);
            const value = maxVolume > 0 ? scaleMax * ratio : 0;
            if (maxVolume === 0 && ratio > 0) return null;
            return (
              <g key={ratio}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={chartWidth - paddingRight}
                  y2={y}
                  stroke={ratio === 0 ? '#94a3b8' : '#e2e8f0'}
                  strokeWidth={ratio === 0 ? 1.2 : 1}
                  strokeDasharray={ratio === 0 ? undefined : '4 4'}
                />
                <text
                  x={paddingLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill="#475569"
                  fontSize="11"
                  className="tabular-nums"
                >
                  {formatAxisTick(value)}
                </text>
              </g>
            );
          })}

          {/* Bar groups */}
          {buckets.map((bucket, index) => {
            const cashIn = toNumeric(bucket.cashInVolume);
            const transfer = toNumeric(bucket.transferVolume);
            const cashInHeight = maxVolume > 0 ? Math.max(cashIn > 0 ? 3 : 0, (cashIn / scaleMax) * plotHeight) : 0;
            const transferHeight =
              maxVolume > 0 ? Math.max(transfer > 0 ? 3 : 0, (transfer / scaleMax) * plotHeight) : 0;

            const centerX = paddingLeft + index * groupWidth + groupWidth / 2;
            const cashInX = centerX - barWidth - barGap / 2;
            const transferX = centerX + barGap / 2;
            const baseY = paddingTop + plotHeight;
            const isHovered = hoveredBucket?.label === bucket.label;
            const shortLabel = formatShortBucketLabel(bucket.label, period);

            return (
              <g
                key={bucket.label}
                tabIndex={0}
                role="graphics-symbol"
                aria-label={`${bucket.label}: ${bucket.transactionCount} transactions, Cash In ${formatPhp(bucket.cashInVolume)}, Transfers ${formatPhp(bucket.transferVolume)}`}
                onMouseEnter={() => setHoveredBucket(bucket)}
                onMouseLeave={() => setHoveredBucket((prev) => (prev?.label === bucket.label ? null : prev))}
                onFocus={() => setHoveredBucket(bucket)}
                onBlur={() => setHoveredBucket((prev) => (prev?.label === bucket.label ? null : prev))}
                className="cursor-pointer focus-visible:outline-2 focus-visible:outline-brand"
              >
                <title>
                  {`${bucket.label} — ${bucket.transactionCount} tx | Cash In: ${formatPhp(bucket.cashInVolume)} | Transfers: ${formatPhp(bucket.transferVolume)}`}
                </title>
                <rect
                  x={paddingLeft + index * groupWidth + 2}
                  y={paddingTop}
                  width={groupWidth - 4}
                  height={plotHeight}
                  rx={6}
                  fill={isHovered ? '#e2e8f0' : 'transparent'}
                  fillOpacity={isHovered ? 0.55 : 0}
                />
                <rect
                  x={cashInX}
                  y={baseY - cashInHeight}
                  width={barWidth}
                  height={cashInHeight}
                  rx={3}
                  fill="#065f46"
                />
                <rect
                  x={transferX}
                  y={baseY - transferHeight}
                  width={barWidth}
                  height={transferHeight}
                  rx={3}
                  fill="#334155"
                />
                <text
                  x={centerX}
                  y={baseY + 20}
                  textAnchor="middle"
                  fill={isHovered ? '#0f172a' : '#475569'}
                  fontWeight={isHovered ? 700 : 500}
                  fontSize="10.5"
                >
                  {shortLabel}
                </text>
              </g>
            );
          })}
        </svg>

        {maxVolume === 0 ? (
          <p className="mt-2 text-center text-xs text-ink-muted">
            Zero transaction volume recorded across this period.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState<ExtractedApiError | null>(null);

  const [period, setPeriod] = useState<AdminReportPeriod>('daily');
  const [loadedReport, setLoadedReport] = useState<{
    period: AdminReportPeriod;
    response: AdminReportResponse;
  } | null>(null);
  const [reportLoading, setReportLoading] = useState(true);
  const [reportError, setReportError] = useState<ExtractedApiError | null>(null);

  const dashboardRequestIdRef = useRef(0);
  const reportRequestIdRef = useRef(0);

  const loadDashboard = useCallback(async () => {
    const requestId = dashboardRequestIdRef.current + 1;
    dashboardRequestIdRef.current = requestId;
    setDashboardLoading(true);
    setDashboardError(null);

    try {
      const response = await api.get<AdminDashboardResponse>('/admin/dashboard');
      if (dashboardRequestIdRef.current === requestId) {
        setDashboard(response.data);
      }
    } catch (err) {
      if (dashboardRequestIdRef.current === requestId) {
        setDashboard(null);
        setDashboardError(extractApiError(err));
      }
    } finally {
      if (dashboardRequestIdRef.current === requestId) {
        setDashboardLoading(false);
      }
    }
  }, []);

  const loadReport = useCallback(async (nextPeriod: AdminReportPeriod) => {
    const requestId = reportRequestIdRef.current + 1;
    reportRequestIdRef.current = requestId;
    setReportLoading(true);
    setReportError(null);

    try {
      const response = await api.get<AdminReportResponse>('/admin/reports', {
        params: { period: nextPeriod },
      });
      if (reportRequestIdRef.current === requestId) {
        setLoadedReport({ period: nextPeriod, response: response.data });
      }
    } catch (err) {
      if (reportRequestIdRef.current === requestId) {
        setLoadedReport(null);
        setReportError(extractApiError(err));
      }
    } finally {
      if (reportRequestIdRef.current === requestId) {
        setReportLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    void loadReport(period);
  }, [period, loadReport]);

  const handlePeriodChange = (nextPeriod: AdminReportPeriod) => {
    if (nextPeriod === period) return;
    setPeriod(nextPeriod);
    setReportLoading(true);
    setLoadedReport(null);
    setReportError(null);
  };

  const report = loadedReport && loadedReport.period === period ? loadedReport.response : null;
  const buckets = report?.buckets ?? [];

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-ink-secondary uppercase">
          <Shield className="h-3 w-3 text-brand" aria-hidden="true" />
          <span>Vault Control Center</span>
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          Admin Dashboard
        </h1>
        <p className="text-sm text-ink-muted">Big Brother is watching. Financially.</p>
      </header>

      {/* Dashboard KPIs */}
      {dashboardError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-danger-border bg-danger-bg p-5 text-danger-text sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <div className="text-sm">
              <p className="font-semibold">{dashboardError.message}</p>
              {dashboardError.wittyMessage ? (
                <p className="mt-0.5 text-xs leading-relaxed">{dashboardError.wittyMessage}</p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-danger-border bg-white px-4 text-sm font-semibold text-danger-text transition-colors hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      ) : dashboardLoading ? (
        <div
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
          aria-busy="true"
          aria-label="Loading dashboard metrics"
        >
          <div className="h-36 animate-pulse rounded-2xl bg-slate-200" />
          <div className="h-36 animate-pulse rounded-2xl bg-slate-200" />
          <div className="h-28 animate-pulse rounded-2xl bg-slate-200 md:col-span-2" />
        </div>
      ) : dashboard ? (
        <section aria-label="System KPIs" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Hero System Balance */}
            <div
              data-surface="dark"
              className="rounded-2xl border border-slate-800 bg-surface-dark p-6 text-white shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
                  Total System Balance
                </p>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-accent-bright">
                  <Landmark className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-extrabold tracking-tight text-white tabular-nums sm:text-4xl">
                {formatPhp(dashboard.totalSystemBalance)}
              </p>
              <p className="mt-2 text-xs text-slate-300">
                Combined available balance across all customer wallets
              </p>
            </div>

            {/* Total Users Card */}
            <div className="rounded-2xl border border-border bg-surface-card p-6 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold tracking-wider text-ink-muted uppercase">
                  Total Users
                </p>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-ink">
                  <Users className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-extrabold tracking-tight text-ink tabular-nums sm:text-4xl">
                {dashboard.totalUsers.toLocaleString('en-PH')}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-brand-border bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand tabular-nums">
                  {dashboard.activeUsers.toLocaleString('en-PH')} active
                </span>
                <span className="inline-flex items-center rounded-full border border-danger-border bg-danger-bg px-2.5 py-0.5 text-xs font-semibold text-danger-text tabular-nums">
                  {dashboard.disabledUsers.toLocaleString('en-PH')} disabled
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-surface-card p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  Total Cash-In Volume
                </p>
                <ArrowDownLeft className="h-4 w-4 text-brand" aria-hidden="true" />
              </div>
              <p className="mt-2.5 text-2xl font-extrabold tracking-tight text-brand tabular-nums">
                {formatPhp(dashboard.totalCashInVolume)}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface-card p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  Total Transfer Volume
                </p>
                <ArrowLeftRight className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
              </div>
              <p className="mt-2.5 text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                {formatPhp(dashboard.totalTransferVolume)}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface-card p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  Total Transactions
                </p>
                <Activity className="h-4 w-4 text-ink-secondary" aria-hidden="true" />
              </div>
              <p className="mt-2.5 text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                {dashboard.totalTransactions.toLocaleString('en-PH')}
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {/* Volume Report Section */}
      <section className="space-y-5 rounded-2xl border border-border bg-surface-card p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-ink">Transaction Volume Report</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Cash-in vs. transfer volume grouped in{' '}
              <span className="font-semibold text-ink-secondary">
                {report?.timezone ?? 'Asia/Manila'}
              </span>{' '}
              time.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Select report period"
            className="inline-flex rounded-xl border border-border bg-surface p-1"
          >
            {REPORT_TABS.map((tab) => {
              const isSelected = period === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handlePeriodChange(tab.value)}
                  className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm ${
                    isSelected
                      ? 'bg-surface-dark text-white'
                      : 'text-ink-secondary hover:bg-slate-200/70 hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {reportError ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-danger-border bg-danger-bg p-5 text-danger-text sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div className="text-sm">
                <p className="font-semibold">{reportError.message}</p>
                {reportError.wittyMessage ? (
                  <p className="mt-0.5 text-xs leading-relaxed">{reportError.wittyMessage}</p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void loadReport(period)}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-danger-border bg-white px-4 text-sm font-semibold text-danger-text transition-colors hover:bg-red-50"
            >
              Try again
            </button>
          </div>
        ) : reportLoading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading report data">
            <div className="h-56 animate-pulse rounded-xl bg-slate-100" />
            <div className="h-28 animate-pulse rounded-xl bg-slate-100" />
          </div>
        ) : buckets.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-surface px-6 py-12 text-center">
            <p className="text-sm font-semibold text-ink">No report buckets available.</p>
            <p className="mt-1 text-xs text-ink-muted">
              Once customers transact, volume bars and totals appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <VolumeBarChart buckets={buckets} period={period} />

            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-border bg-surface text-xs font-semibold tracking-wide text-ink-muted uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Period
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Transactions
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Cash In
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Transfers
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-surface-card">
                  {buckets.map((bucket) => (
                    <tr key={bucket.label} className="hover:bg-slate-50/80">
                      <td className="px-4 py-2.5 font-mono text-xs font-semibold whitespace-nowrap text-ink tabular-nums">
                        {bucket.label}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium whitespace-nowrap text-ink-secondary tabular-nums">
                        {bucket.transactionCount.toLocaleString('en-PH')}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold whitespace-nowrap text-brand tabular-nums">
                        {formatPhp(bucket.cashInVolume)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold whitespace-nowrap text-ink tabular-nums">
                        {formatPhp(bucket.transferVolume)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
