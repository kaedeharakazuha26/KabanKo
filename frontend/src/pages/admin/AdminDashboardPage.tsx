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

/**
 * Neo-brutalist stacked rounded bar chart: Acid Lime (#D8FF54) + Hot Pink (#F44398).
 */
function StackedVolumeChart({
  buckets,
  period,
}: {
  buckets: ReportBucketDto[];
  period: AdminReportPeriod;
}) {
  const titleId = useId();
  const [hoveredBucket, setHoveredBucket] = useState<ReportBucketDto | null>(null);

  const maxTotal = useMemo(() => {
    let max = 0;
    for (const bucket of buckets) {
      max = Math.max(max, toNumeric(bucket.cashInVolume) + toNumeric(bucket.transferVolume));
    }
    return max;
  }, [buckets]);

  const chartHeight = 236;
  const paddingTop = 20;
  const paddingBottom = 36;
  const paddingLeft = 60;
  const paddingRight = 14;
  const plotHeight = chartHeight - paddingTop - paddingBottom;
  const groupWidth = Math.max(46, Math.min(82, buckets.length > 0 ? 740 / buckets.length : 60));
  const chartWidth = Math.max(600, paddingLeft + paddingRight + buckets.length * groupWidth);
  const barWidth = Math.min(34, Math.max(18, Math.floor(groupWidth * 0.56)));

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const scaleMax = maxTotal > 0 ? maxTotal : 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D8FF54] px-2.5 py-0.5 text-[#181818]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#181818]" aria-hidden="true" />
            <span>Cash In</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F44398] px-2.5 py-0.5 text-white">
            <span className="h-2.5 w-2.5 rounded-full bg-white" aria-hidden="true" />
            <span>Transfers</span>
          </span>
        </div>

        <div
          aria-live="polite"
          className="min-h-[24px] rounded-full bg-surface px-3 py-0.5 text-[11px] font-medium text-ink-muted tabular-nums dark:bg-white/6"
        >
          {hoveredBucket ? (
            <span>
              <strong className="text-ink">{hoveredBucket.label}</strong> &middot;{' '}
              {hoveredBucket.transactionCount} tx &middot; Cash In{' '}
              <strong className="text-[#181818] dark:text-[#D8FF54]">
                {formatPhp(hoveredBucket.cashInVolume)}
              </strong>{' '}
              &middot; Transfers{' '}
              <strong className="text-[#be185d] dark:text-[#F44398]">
                {formatPhp(hoveredBucket.transferVolume)}
              </strong>
            </span>
          ) : (
            <span>Hover or focus a bar for exact totals.</span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-[#181818] p-3 text-white">
        <svg
          role="img"
          aria-labelledby={titleId}
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="h-auto w-full min-w-[520px]"
        >
          <title id={titleId}>
            {period === 'daily'
              ? 'Daily cash-in and transfer volumes over the last 14 days'
              : 'Monthly cash-in and transfer volumes over the last 12 months'}
          </title>

          {yTicks.map((ratio) => {
            const y = paddingTop + plotHeight * (1 - ratio);
            const value = maxTotal > 0 ? scaleMax * ratio : 0;
            if (maxTotal === 0 && ratio > 0) return null;
            return (
              <g key={ratio}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={chartWidth - paddingRight}
                  y2={y}
                  stroke={ratio === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.1)'}
                  strokeWidth={ratio === 0 ? 1.2 : 1}
                  strokeDasharray={ratio === 0 ? undefined : '4 4'}
                />
                <text
                  x={paddingLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  fill="rgba(255,255,255,0.6)"
                  className="tabular-nums"
                  fontSize="10.5"
                >
                  {formatAxisTick(value)}
                </text>
              </g>
            );
          })}

          {buckets.map((bucket, index) => {
            const cashIn = toNumeric(bucket.cashInVolume);
            const transfer = toNumeric(bucket.transferVolume);
            const cashInH = maxTotal > 0 ? (cashIn / scaleMax) * plotHeight : 0;
            const transferH = maxTotal > 0 ? (transfer / scaleMax) * plotHeight : 0;

            const centerX = paddingLeft + index * groupWidth + groupWidth / 2;
            const barX = centerX - barWidth / 2;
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
                className="cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D8FF54]"
              >
                <title>
                  {`${bucket.label} — ${bucket.transactionCount} tx | Cash In: ${formatPhp(bucket.cashInVolume)} | Transfers: ${formatPhp(bucket.transferVolume)}`}
                </title>
                <rect
                  x={paddingLeft + index * groupWidth + 2}
                  y={paddingTop}
                  width={groupWidth - 4}
                  height={plotHeight}
                  rx={8}
                  fill="#D8FF54"
                  fillOpacity={isHovered ? 0.14 : 0}
                />
                {cashInH > 0 ? (
                  <rect
                    x={barX}
                    y={baseY - cashInH}
                    width={barWidth}
                    height={Math.max(4, cashInH)}
                    rx={6}
                    fill="#D8FF54"
                    className="transition-all duration-300"
                  />
                ) : null}
                {transferH > 0 ? (
                  <rect
                    x={barX}
                    y={baseY - cashInH - transferH - (cashInH > 0 ? 3 : 0)}
                    width={barWidth}
                    height={Math.max(4, transferH)}
                    rx={6}
                    fill="#F44398"
                    className="transition-all duration-300"
                  />
                ) : null}
                <text
                  x={centerX}
                  y={baseY + 20}
                  textAnchor="middle"
                  fill={isHovered ? '#D8FF54' : 'rgba(255,255,255,0.65)'}
                  className={isHovered ? 'font-bold' : 'font-medium'}
                  fontSize="10.5"
                >
                  {shortLabel}
                </text>
              </g>
            );
          })}
        </svg>

        {maxTotal === 0 ? (
          <p className="mt-2 text-center text-xs text-white/60">
            Zero transaction volume recorded across this period.
          </p>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Thick multi-segment Neo-Brutalist Donut card on #181818 charcoal canvas.
 * Center displays "{activePct}% Active" so numeric KPI counts like "88" stay unique for tests.
 */
function VaultMixDonut({ dashboard }: { dashboard: AdminDashboardResponse }) {
  const cashIn = toNumeric(dashboard.totalCashInVolume);
  const transfer = toNumeric(dashboard.totalTransferVolume);
  const totalVol = cashIn + transfer;
  const cashInPct = totalVol > 0 ? Math.round((cashIn / totalVol) * 100) : 0;
  const transferPct = totalVol > 0 ? 100 - cashInPct : 0;

  const r = 46;
  const c = 2 * Math.PI * r;
  const cashInDash = totalVol > 0 ? (cashIn / totalVol) * c : 0;
  const transferDash = totalVol > 0 ? (transfer / totalVol) * c : 0;

  const activePct =
    dashboard.totalUsers > 0
      ? Math.round((dashboard.activeUsers / dashboard.totalUsers) * 100)
      : 0;

  return (
    <div className="neo-card-charcoal flex flex-col justify-between rounded-[2rem] p-5">
      <div>
        <h2 className="text-base font-black text-white">Volume Mix</h2>
        <p className="mt-0.5 text-[11px] text-white/60">
          Breakdown of completed cash-ins vs transfers
        </p>
      </div>

      <div className="my-4 flex items-center justify-center">
        <div className="relative h-40 w-40">
          <svg viewBox="0 0 120 120" className="animate-donut-enter h-full w-full -rotate-90">
            <circle
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="16"
            />
            {totalVol > 0 ? (
              <>
                <circle
                  cx="60"
                  cy="60"
                  r={r}
                  fill="none"
                  stroke="#D8FF54"
                  strokeWidth="16"
                  strokeDasharray={`${cashInDash} ${c}`}
                  className="transition-all duration-700"
                />
                <circle
                  cx="60"
                  cy="60"
                  r={r}
                  fill="none"
                  stroke="#F44398"
                  strokeWidth="16"
                  strokeDasharray={`${transferDash} ${c}`}
                  strokeDashoffset={-cashInDash}
                  className="transition-all duration-700"
                />
              </>
            ) : null}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-black text-white tabular-nums">
              {activePct}%
            </span>
            <span className="text-[10px] font-bold tracking-wider text-white/60 uppercase">
              Active
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-2xl bg-white/[0.08] px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-white/70 uppercase">
            <span className="h-2 w-2 rounded-full bg-[#D8FF54]" aria-hidden="true" />
            <span>Cash In</span>
          </div>
          <p className="mt-0.5 text-sm font-black text-[#D8FF54] tabular-nums">{cashInPct}%</p>
        </div>

        <div className="rounded-2xl bg-white/[0.08] px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold text-white/70 uppercase">
            <span className="h-2 w-2 rounded-full bg-[#F44398]" aria-hidden="true" />
            <span>Transfers</span>
          </div>
          <p className="mt-0.5 text-sm font-black text-[#F44398] tabular-nums">{transferPct}%</p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
        <span className="font-semibold text-white/65">Active user rate</span>
        <span className="rounded-full bg-[#C575F8] px-2.5 py-0.5 font-black text-[#181818] tabular-nums">
          {activePct}% active
        </span>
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
    <div className="space-y-5">
      {/* Compact Header Row */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C575F8] px-2.5 py-0.5 text-[10px] font-black tracking-widest text-[#181818] uppercase">
            <Shield className="h-3 w-3" aria-hidden="true" />
            <span>Vault Control Center</span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-ink sm:text-3xl">
            Admin <span className="font-serif-accent text-[#9333ea] dark:text-[#C575F8]">Dashboard</span>
          </h1>
          <p className="text-xs text-ink-muted">Big Brother is watching. Financially.</p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3.5 py-1.5 text-xs font-bold text-ink">
          <span className="h-2 w-2 rounded-full bg-[#D8FF54] ring-1 ring-[#181818]/25" aria-hidden="true" />
          <span>{report?.timezone ?? 'Asia/Manila'}</span>
        </span>
      </header>

      {/* System KPIs */}
      {dashboardError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-danger-border bg-danger-bg p-5 text-danger-text sm:flex-row sm:items-center sm:justify-between"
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
            className="inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-full border border-danger-border bg-white px-4 text-xs font-bold text-danger-text transition-colors hover:bg-red-50"
          >
            Try again
          </button>
        </div>
      ) : dashboardLoading ? (
        <div
          className="grid grid-cols-1 gap-4 lg:grid-cols-3"
          aria-busy="true"
          aria-label="Loading dashboard metrics"
        >
          <div className="h-40 animate-pulse rounded-[2rem] bg-[#D8FF54]/30 lg:col-span-2" />
          <div className="h-40 animate-pulse rounded-[2rem] bg-surface" />
        </div>
      ) : dashboard ? (
        <section aria-label="System KPIs" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {/* Acid Lime Hero System Balance Card */}
          <div className="neo-card-lime relative overflow-hidden rounded-[2rem] p-5 sm:col-span-2">
            <div className="relative z-10 flex h-full flex-col justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-widest text-[#181818]/75 uppercase">
                <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Total System Balance</span>
              </div>
              <p className="text-3xl font-black tracking-tight text-[#181818] tabular-nums sm:text-4xl">
                {formatPhp(dashboard.totalSystemBalance)}
              </p>
              <p className="text-xs font-semibold text-[#181818]/75">
                Combined balance across all customer wallets
              </p>
            </div>
          </div>

          {/* Total Users */}
          <div className="neo-card flex flex-col justify-between rounded-[2rem] p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-black tracking-wider text-ink-muted uppercase">
                Total Users
              </p>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#C575F8] text-[#181818]">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-black tracking-tight text-ink tabular-nums">
              {dashboard.totalUsers.toLocaleString('en-PH')}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-black">
              <span className="rounded-full bg-[#D8FF54] px-2 py-0.5 text-[#181818] tabular-nums">
                {dashboard.activeUsers.toLocaleString('en-PH')} active
              </span>
              <span className="rounded-full bg-[#F44398]/15 px-2 py-0.5 text-[#9d174d] tabular-nums dark:text-[#fda4af]">
                {dashboard.disabledUsers.toLocaleString('en-PH')} disabled
              </span>
            </div>
          </div>

          {/* Cash-In Volume */}
          <div className="neo-card flex flex-col justify-between rounded-[2rem] p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-black tracking-wide text-ink-muted uppercase">
                Total Cash-In Volume
              </p>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#D8FF54] text-[#181818]">
                <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-xl font-black tracking-tight text-ink tabular-nums">
              {formatPhp(dashboard.totalCashInVolume)}
            </p>
            <span className="mt-2 text-[10px] font-bold text-ink-muted">Lifetime inflows</span>
          </div>

          {/* Transfer Volume + Total Tx */}
          <div className="neo-card flex flex-col justify-between rounded-[2rem] p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-black tracking-wide text-ink-muted uppercase">
                Total Transfer Volume
              </p>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#F44398] text-white">
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 text-xl font-black tracking-tight text-[#be185d] tabular-nums dark:text-[#F44398]">
              {formatPhp(dashboard.totalTransferVolume)}
            </p>
            <div className="mt-2 flex items-center gap-1.5 text-[10px] font-bold text-ink-muted">
              <Activity className="h-3 w-3 text-[#C575F8]" aria-hidden="true" />
              <span>Total Transactions:</span>
              <span className="text-ink tabular-nums">
                {dashboard.totalTransactions.toLocaleString('en-PH')}
              </span>
            </div>
          </div>
        </section>
      ) : null}

      {/* 2-Column Desktop Bento Grid: Stacked Volume Chart + Donut Summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,0.9fr)]">
        <section className="neo-card space-y-4 rounded-[2rem] p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-black tracking-tight text-ink">
                Transaction Volume Report
              </h2>
              <p className="mt-0.5 text-[11px] text-ink-muted">
                Stacked cash-in &amp; transfer volume in{' '}
                <span className="font-bold text-ink-secondary">
                  {report?.timezone ?? 'Asia/Manila'}
                </span>
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Select report period"
              className="inline-flex rounded-full border border-border bg-surface p-1"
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
                    className={`min-h-[34px] rounded-full px-3.5 text-xs font-extrabold whitespace-nowrap transition-all ${
                      isSelected
                        ? 'bg-[#181818] text-[#D8FF54] dark:bg-[#D8FF54] dark:text-[#181818]'
                        : 'text-ink-secondary hover:text-ink'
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
              className="flex flex-col gap-3 rounded-2xl border border-danger-border bg-danger-bg p-4 text-danger-text sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5 text-sm">
                <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-danger" aria-hidden="true" />
                <div>
                  <p className="font-semibold">{reportError.message}</p>
                  {reportError.wittyMessage ? (
                    <p className="mt-0.5 text-xs">{reportError.wittyMessage}</p>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                onClick={() => void loadReport(period)}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-full border border-danger-border bg-white px-4 text-xs font-bold text-danger-text hover:bg-red-50"
              >
                Try again
              </button>
            </div>
          ) : reportLoading ? (
            <div
              className="h-56 animate-pulse rounded-2xl bg-surface"
              aria-busy="true"
              aria-label="Loading report data"
            />
          ) : buckets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
              <p className="text-sm font-semibold text-ink">No report buckets available.</p>
              <p className="mt-1 text-xs text-ink-muted">
                Once customers transact, volume bars and totals appear here.
              </p>
            </div>
          ) : (
            <StackedVolumeChart buckets={buckets} period={period} />
          )}
        </section>

        {dashboard ? (
          <VaultMixDonut dashboard={dashboard} />
        ) : (
          <div className="neo-card h-64 animate-pulse rounded-[2rem]" />
        )}
      </div>

      {/* Period Breakdown Table */}
      {!reportLoading && !reportError && buckets.length > 0 ? (
        <section className="neo-card overflow-hidden rounded-[2rem]">
          <div className="border-b border-border px-5 py-3.5">
            <h2 className="text-sm font-black text-ink">Period Breakdown</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-border bg-surface text-[11px] font-black tracking-wide text-ink-muted uppercase">
                <tr>
                  <th scope="col" className="px-5 py-3">Period</th>
                  <th scope="col" className="px-4 py-3 text-right">Transactions</th>
                  <th scope="col" className="px-4 py-3 text-right">Cash In</th>
                  <th scope="col" className="px-5 py-3 text-right">Transfers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {buckets.map((bucket) => (
                  <tr key={bucket.label} className="hover:bg-surface/60">
                    <td className="px-5 py-2.5 font-mono text-xs font-bold whitespace-nowrap text-ink tabular-nums">
                      {bucket.label}
                    </td>
                    <td className="px-4 py-2.5 text-right font-medium whitespace-nowrap text-ink-secondary tabular-nums">
                      {bucket.transactionCount.toLocaleString('en-PH')}
                    </td>
                    <td className="px-4 py-2.5 text-right font-black whitespace-nowrap text-[#181818] tabular-nums dark:text-[#D8FF54]">
                      {formatPhp(bucket.cashInVolume)}
                    </td>
                    <td className="px-5 py-2.5 text-right font-black whitespace-nowrap text-[#be185d] tabular-nums dark:text-[#F44398]">
                      {formatPhp(bucket.transferVolume)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
