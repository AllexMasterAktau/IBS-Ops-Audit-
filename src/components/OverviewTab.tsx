import { useState } from 'react';
import { ArrowRight, CheckSquare, Edit3, ShieldAlert, TrendingUp } from 'lucide-react';
import {
  AuditCaseState,
  AuditTabId,
  ComputedMetrics,
  CurrencyCode,
} from '../types/audit';
import {
  convertFromKzt,
  formatMoneyFromKzt,
  formatPayback,
  formatRoiPct,
  formatSpaceNumber,
  getRiskLevel,
} from '../utils/calculations';
import { INDUSTRY_OPTIONS } from '../data/presets';
import { AutoTextarea } from './AutoTextarea';
import { StatusPill } from './StatusPill';

interface OverviewTabProps {
  audit: AuditCaseState;
  metrics: ComputedMetrics;
  currency: CurrencyCode;
  customRates: Partial<Record<CurrencyCode, number>>;
  onNavigateTab: (tab: AuditTabId) => void;
  onUpdateDecision: (
    field: keyof AuditCaseState['executiveDecision'],
    value: string
  ) => void;
}

export function OverviewTab({
  audit,
  metrics,
  currency,
  customRates,
  onNavigateTab,
  onUpdateDecision,
}: OverviewTabProps) {
  const [hoveredStepIdx, setHoveredStepIdx] = useState<number | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [editingDecision, setEditingDecision] = useState(false);

  // Prepare Chart 1 data: As-Is vs To-Be monthly hours by step index
  const asIsSteps = audit.processSteps
    .filter((s) => s.phase === 'as_is')
    .sort((a, b) => a.order - b.order);
  const toBeSteps = audit.processSteps
    .filter((s) => s.phase === 'to_be')
    .sort((a, b) => a.order - b.order);

  const stepPairsCount = Math.max(asIsSteps.length, toBeSteps.length, 1);
  const volume = Math.max(0, audit.roiInputs.volumePerMonth);

  const stepChartData = Array.from({ length: stepPairsCount }, (_, idx) => {
    const asStep = asIsSteps[idx];
    const tbStep = toBeSteps[idx];
    const asHours = asStep ? (asStep.minutes * volume) / 60 : 0;
    const tbHours = tbStep ? (tbStep.minutes * volume) / 60 : 0;
    return {
      index: idx + 1,
      label: `Этап ${idx + 1}`,
      asTitle: asStep?.title ?? '—',
      tbTitle: tbStep?.title ?? '—',
      asHours: Math.round(asHours * 10) / 10,
      tbHours: Math.round(tbHours * 10) / 10,
    };
  });

  const maxStepHours = Math.max(
    1,
    ...stepChartData.map((d) => Math.max(d.asHours, d.tbHours))
  );

  // Prepare Chart 2 data: Cumulative net effect (0..12 months)
  const monthlyPoints = metrics.monthlySeries.map((pt) => ({
    month: pt.month,
    val: convertFromKzt(pt.cumulativeNetKzt, currency, customRates),
    rawKzt: pt.cumulativeNetKzt,
  }));

  const minCum = Math.min(0, ...monthlyPoints.map((p) => p.val));
  const maxCum = Math.max(100, ...monthlyPoints.map((p) => p.val));
  const cumSpan = Math.max(1, maxCum - minCum);

  const chartW = 540;
  const chartH = 236;
  const padL = 82;
  const padR = 20;
  const padT = 24;
  const padB = 40;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const xForMonth = (m: number) => padL + (m / 12) * plotW;
  const yForVal = (v: number) => padT + ((maxCum - v) / cumSpan) * plotH;
  const zeroY = yForVal(0);

  const polylinePoints = monthlyPoints
    .map((p) => `${xForMonth(p.month).toFixed(1)},${yForVal(p.val).toFixed(1)}`)
    .join(' ');

  const areaPath =
    monthlyPoints.length > 0
      ? `M ${xForMonth(0).toFixed(1)},${zeroY.toFixed(1)} ` +
        monthlyPoints
          .map((p) => `L ${xForMonth(p.month).toFixed(1)},${yForVal(p.val).toFixed(1)}`)
          .join(' ') +
        ` L ${xForMonth(12).toFixed(1)},${zeroY.toFixed(1)} Z`
      : '';

  // Top risks summary for contour 2
  const sortedRisks = [...audit.risks].sort(
    (a, b) => b.probability * b.severity - a.probability * a.severity
  );
  const topRisk = sortedRisks[0];
  const criticalOrHighCount = audit.risks.filter(
    (r) => r.probability * r.severity >= 10
  ).length;

  const readinessToneClass =
    metrics.status === 'green'
      ? 'text-[#047857]'
      : metrics.status === 'ochre'
      ? 'text-[#855C12]'
      : 'text-[#B42318]';

  const netToneClass =
    metrics.netEffectPerMonthKzt > 0 ? 'text-[#047857]' : 'text-[#B42318]';

  return (
    <div className="space-y-6">
      {/* Context line (clean unboxed metadata) */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="fs-h1 font-semibold text-[#0F1113] tracking-tight">
            01. Обзор и потери
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#3A4046] tabular-nums">
            <span className="font-medium text-[#0F1113]">
              {audit.clientCompany.trim() || 'Подразделение не указано'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#1F2429]">
              {audit.caseTitle.trim() ||
                INDUSTRY_OPTIONS.find((o) => o.key === audit.industryKey)
                  ?.shortDesc ||
                'Процесс не указан'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">ID: {audit.caseId}</span>
            <span aria-hidden="true">·</span>
            <span>Диагностика: {metrics.briefCompletionPct}%</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print w-full sm:w-auto">
          <button
            type="button"
            onClick={() => onNavigateTab('brief')}
            className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium bg-white border border-[#D5CFC5] text-[#0F1113] rounded-lg hover:bg-[#FCFBFA] transition-colors whitespace-nowrap shrink-0"
          >
            Открыть диагностику
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('roi')}
            className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-0 px-3 py-1.5 text-xs font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] transition-colors whitespace-nowrap shrink-0"
          >
            Потери и экономия
          </button>
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 print-break-inside-avoid">
          <div className="text-xs font-semibold text-[#855C12]">
            Текущие потери в мес.
          </div>
          <div className="mt-2 fs-kpi font-semibold text-[#0F1113] tabular-nums leading-tight">
            {formatMoneyFromKzt(metrics.currentCostPerMonthKzt, currency, customRates)}
          </div>
          <div className="mt-2 text-xs text-[#3A4046] tabular-nums">
            Рутина: {formatSpaceNumber(metrics.currentHoursPerMonth, 1)} ч/мес ·{' '}
            {formatSpaceNumber(audit.roiInputs.volumePerMonth)} оп./мес
          </div>
        </div>

        <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 print-break-inside-avoid">
          <div className="text-xs font-semibold text-[#855C12]">
            Потенциал экономии в мес.
          </div>
          <div className={`mt-2 fs-kpi font-semibold tabular-nums leading-tight ${netToneClass}`}>
            {formatMoneyFromKzt(metrics.netEffectPerMonthKzt, currency, customRates)}
          </div>
          <div className="mt-2 text-xs text-[#3A4046] tabular-nums">
            Высвобождается {formatSpaceNumber(metrics.savedHoursPerMonth, 1)} ч/мес
            {' · '}валовая{' '}
            {formatMoneyFromKzt(metrics.grossSavingsPerMonthKzt, currency, customRates)}
          </div>
        </div>

        <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 print-break-inside-avoid">
          <div className="text-xs font-semibold text-[#855C12]">
            Окупаемость оптимизации
          </div>
          <div
            className={`mt-2 fs-kpi font-semibold tabular-nums leading-tight ${
              metrics.paybackMonths === null ? 'text-[#B42318]' : 'text-[#0F1113]'
            }`}
          >
            {formatPayback(metrics.paybackMonths)}
          </div>
          <div className="mt-2 text-xs text-[#3A4046] tabular-nums">
            Бюджет улучшений:{' '}
            {formatMoneyFromKzt(audit.roiInputs.pilotBudgetKzt, currency, customRates)}
            {' · '}ROI 12 мес: {formatRoiPct(metrics.roi12MonthsPct)}
          </div>
        </div>

        <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 print-break-inside-avoid">
          <div className="text-xs font-semibold text-[#855C12]">
            Индекс готовности к автоматизации (0–100)
          </div>
          <div className="mt-2 flex items-baseline gap-1.5 tabular-nums">
            <span className={`fs-kpi font-semibold leading-tight ${readinessToneClass}`}>
              {metrics.readinessIndex}
            </span>
            <span className="fs-h2 text-[#3A4046]">/ 100</span>
          </div>
          <div className="mt-2 h-1.5 w-full bg-[#E5E2DC] rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-200 ${
                metrics.readinessIndex >= 75
                  ? 'bg-[#047857]'
                  : metrics.readinessIndex >= 50
                  ? 'bg-[#C89B3C]'
                  : 'bg-[#B42318]'
              }`}
              style={{ width: `${metrics.readinessIndex}%` }}
            />
          </div>
          <div className="mt-2.5">
            <StatusPill status={metrics.status} label={metrics.statusLabel} compact />
          </div>
        </div>
      </div>

      {/* 2 Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 1: Labor hours As-Is vs To-Be by step */}
        <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 min-w-0 print-break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#0F1113]">
                Потери трудозатрат по шагам (ч/мес)
              </h2>
              <p className="text-xs text-[#3A4046] mt-0.5 tabular-nums">
                Текущие потери ({formatSpaceNumber(metrics.currentHoursPerMonth, 1)} ч) vs после
                оптимизации (
                {formatSpaceNumber(
                  Math.max(0, metrics.currentHoursPerMonth - metrics.savedHoursPerMonth),
                  1
                )}{' '}
                ч)
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#262B30] font-medium">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#3A4046]" />
                До (As-Is)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#C89B3C]" />
                После (To-Be)
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {stepChartData.map((row, idx) => {
              const asPct = Math.min(100, (row.asHours / maxStepHours) * 100);
              const tbPct = Math.min(100, (row.tbHours / maxStepHours) * 100);
              const isHovered = hoveredStepIdx === idx;
              return (
                <div
                  key={row.index}
                  onMouseEnter={() => setHoveredStepIdx(idx)}
                  onMouseLeave={() => setHoveredStepIdx(null)}
                  onClick={() => setHoveredStepIdx(isHovered ? null : idx)}
                  className={`rounded-md p-2 transition-colors cursor-pointer ${
                    isHovered ? 'bg-[#F6F4EF]' : 'bg-transparent'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 text-xs mb-1.5">
                    <span className="font-medium text-[#262B30] min-w-0 leading-snug">
                      {row.index}. {row.asTitle !== '—' ? row.asTitle : row.tbTitle}
                    </span>
                    <span className="text-[#262B30] tabular-nums shrink-0 whitespace-nowrap">
                      {formatSpaceNumber(row.asHours, 1)} ч →{' '}
                      <strong className="text-[#855C12]">
                        {formatSpaceNumber(row.tbHours, 1)} ч
                      </strong>
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="h-2 w-full bg-[#EFECE5] rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-[#3A4046] transition-all duration-200"
                        style={{ width: `${asPct}%` }}
                      />
                    </div>
                    <div className="h-2 w-full bg-[#EFECE5] rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-[#C89B3C] transition-all duration-200"
                        style={{ width: `${tbPct}%` }}
                      />
                    </div>
                  </div>
                  {isHovered && row.tbTitle !== '—' && (
                    <div className="mt-1.5 text-[11px] text-[#262B30]">
                      To-Be: {row.tbTitle}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart 2: Cumulative 12-month effect & payback */}
        <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 min-w-0 print-break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F1113]">
                Накопительный эффект оптимизации (12 мес)
              </h2>
              <p className="text-xs text-[#3A4046] mt-0.5 tabular-nums">
                Точка окупаемости:{' '}
                <strong className="text-[#0F1113]">
                  {formatPayback(metrics.paybackMonths)}
                </strong>
                {' · '}Итог 12 мес:{' '}
                <strong
                  className={
                    metrics.annualNetEffectKzt - audit.roiInputs.pilotBudgetKzt >= 0
                      ? 'text-[#047857]'
                      : 'text-[#B42318]'
                  }
                >
                  {formatMoneyFromKzt(
                    metrics.annualNetEffectKzt - audit.roiInputs.pilotBudgetKzt,
                    currency,
                    customRates
                  )}
                </strong>
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-[#855C12]" aria-hidden="true" />
          </div>

          <div className="relative w-full">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="График накопительного эффекта оптимизации за 12 месяцев"
            >
              {/* Horizontal grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                const v = minCum + t * cumSpan;
                const y = yForVal(v);
                return (
                  <g key={t}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#E5E2DC"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      style={{ fontSize: 'var(--fs-caption)' }}
                      className="fill-[#262B30] font-medium tabular-nums"
                    >
                      {formatSpaceNumber(Math.round(v / 1000))}k
                    </text>
                  </g>
                );
              })}

              {/* Break-even zero line */}
              <line
                x1={padL}
                y1={zeroY}
                x2={chartW - padR}
                y2={zeroY}
                stroke="#181A1D"
                strokeWidth="1.2"
              />

              {/* Positive/Negative area */}
              {areaPath && (
                <path
                  d={areaPath}
                  fill={
                    metrics.netEffectPerMonthKzt > 0
                      ? 'rgba(200, 155, 60, 0.16)'
                      : 'rgba(180, 35, 24, 0.12)'
                  }
                />
              )}

              {/* Main curve */}
              <polyline
                fill="none"
                stroke={metrics.netEffectPerMonthKzt > 0 ? '#047857' : '#B42318'}
                strokeWidth="2.5"
                points={polylinePoints}
              />

              {/* Break-even crossover marker */}
              {metrics.paybackMonths !== null &&
                metrics.paybackMonths >= 0 &&
                metrics.paybackMonths <= 12 && (
                  <g>
                    <circle
                      cx={xForMonth(metrics.paybackMonths)}
                      cy={zeroY}
                      r={5}
                      fill="#C89B3C"
                      stroke="#181A1D"
                      strokeWidth="1.5"
                    />
                    <text
                      x={xForMonth(metrics.paybackMonths)}
                      y={zeroY - 10}
                      textAnchor="middle"
                      style={{ fontSize: 'var(--fs-caption)' }}
                      className="fill-[#0F1113] font-semibold tabular-nums"
                    >
                      {formatSpaceNumber(metrics.paybackMonths, 1)} мес
                    </text>
                  </g>
                )}

              {/* Month ticks & hover targets */}
              {monthlyPoints.map((pt) => {
                const cx = xForMonth(pt.month);
                const cy = yForVal(pt.val);
                const active = hoveredMonth === pt.month;
                return (
                  <g key={pt.month}>
                    {pt.month % 2 === 0 && (
                      <text
                        x={cx}
                        y={chartH - 8}
                        textAnchor="middle"
                        style={{ fontSize: 'var(--fs-caption)' }}
                        className="fill-[#262B30] font-medium tabular-nums"
                      >
                        {pt.month}м
                      </text>
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={active ? 4.5 : 3}
                      fill={pt.val >= 0 ? '#047857' : '#B42318'}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    <rect
                      x={cx - 14}
                      y={padT}
                      width={28}
                      height={plotH + 12}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredMonth(pt.month)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      onClick={() =>
                        setHoveredMonth(hoveredMonth === pt.month ? null : pt.month)
                      }
                    />
                  </g>
                );
              })}
            </svg>

            {hoveredMonth !== null && (
              <div className="mt-1 px-3 py-1.5 rounded-md bg-[#F6F4EF] border border-[#E2DDD4] text-xs flex items-center justify-between tabular-nums">
                <span className="text-[#262B30]">Месяц {hoveredMonth}:</span>
                <span className="font-semibold text-[#0F1113]">
                  {formatMoneyFromKzt(
                    metrics.monthlySeries[hoveredMonth]?.cumulativeNetKzt ?? 0,
                    currency,
                    customRates
                  )}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Executive Summary: 3 Contours (Цифры -> Риски -> Решения) */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 print-break-inside-avoid">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E5E2DC]">
          <div className="min-w-0">
            <h2 className="fs-h2 font-semibold text-[#0F1113]">
              Управленческое резюме: Цифры → Риски → План действий
            </h2>
            <p className="text-xs text-[#3A4046] mt-0.5">
              Связанная модель обоснования оптимизации процесса для руководства компании
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingDecision((v) => !v)}
            className="no-print min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#D5CFC5] text-[#0F1113] rounded-lg hover:bg-[#F6F4EF] transition-colors whitespace-nowrap"
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{editingDecision ? 'Готово' : 'Редактировать вывод'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E2DC] pt-4">
          {/* Contour 1: Цифры */}
          <div className="pb-4 lg:pb-0 lg:pr-5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#855C12]">
              <span>01. Контур «Цифры»</span>
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="text-[#3A4046]">Текущие потери:</span>
                <span className="font-semibold text-[#0F1113] tabular-nums">
                  {formatMoneyFromKzt(metrics.currentCostPerMonthKzt, currency, customRates)}
                  /мес
                </span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="text-[#3A4046]">Время операции:</span>
                <span className="font-semibold text-[#0F1113] tabular-nums">
                  {metrics.totalAsIsMinutes} → {metrics.totalToBeMinutes} мин
                </span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="text-[#3A4046]">Чистый эффект:</span>
                <span className={`font-semibold tabular-nums ${netToneClass}`}>
                  {formatMoneyFromKzt(metrics.netEffectPerMonthKzt, currency, customRates)}
                  /мес
                </span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <span className="text-[#3A4046]">Окупаемость / ROI:</span>
                <span className="font-semibold text-[#0F1113] tabular-nums">
                  {formatPayback(metrics.paybackMonths)} ({formatRoiPct(metrics.roi12MonthsPct)})
                </span>
              </div>
            </div>
          </div>

          {/* Contour 2: Риски */}
          <div className="py-4 lg:py-0 lg:px-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#855C12]">
              <span>02. Контур «Риски и допущения»</span>
              <button
                type="button"
                onClick={() => onNavigateTab('risks')}
                className="no-print text-xs font-semibold text-[#855C12] hover:text-[#6B490D] underline"
              >
                Матрица ({audit.risks.length})
              </button>
            </div>
            {topRisk ? (
              <div className="space-y-2 text-xs text-[#1F2429]">
                <div className="flex items-start gap-2 text-sm text-[#0F1113]">
                  <ShieldAlert
                    className="w-4 h-4 text-[#855C12] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="font-semibold leading-snug">{topRisk.title}</span>
                </div>
                <div className="tabular-nums text-[#3A4046]">
                  Макс. балл:{' '}
                  <strong className="text-[#0F1113]">
                    {topRisk.probability * topRisk.severity} / 25
                  </strong>{' '}
                  ({getRiskLevel(topRisk.probability * topRisk.severity).label}) · Высоких и
                  критических: {criticalOrHighCount}
                </div>
                <p className="leading-relaxed text-[#1F2429]">
                  <span className="font-semibold text-[#0F1113]">Мера:</span>{' '}
                  {topRisk.mitigation}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#3A4046]">Риски не добавлены.</p>
            )}
          </div>

          {/* Contour 3: Решения */}
          <div className="pt-4 lg:pt-0 lg:pl-5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#855C12]">
              <span>03. Контур «Решение и шаг»</span>
            </div>

            {editingDecision ? (
              <div className="space-y-2 text-xs">
                <label className="block min-w-0">
                  <span className="text-[#3A4046] font-medium">Рекомендация:</span>
                  <AutoTextarea
                    minRows={2}
                    value={audit.executiveDecision.recommendation}
                    onChange={(e) => onUpdateDecision('recommendation', e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D5CFC5] bg-[#FCFBFA] px-2.5 py-1.5 text-xs text-[#1F2429] focus:outline-none focus:border-[#181A1D]"
                  />
                </label>
                <label className="block min-w-0">
                  <span className="text-[#3A4046] font-medium">Следующий шаг:</span>
                  <AutoTextarea
                    minRows={2}
                    value={audit.executiveDecision.nextStep}
                    onChange={(e) => onUpdateDecision('nextStep', e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D5CFC5] bg-[#FCFBFA] px-2.5 py-1.5 text-xs text-[#1F2429] focus:outline-none focus:border-[#181A1D]"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <AutoTextarea
                    value={audit.executiveDecision.owner}
                    onChange={(e) => onUpdateDecision('owner', e.target.value)}
                    placeholder="Ответственный"
                    className="w-full rounded-md border border-[#D5CFC5] bg-[#FCFBFA] px-2 py-1.5 text-xs text-[#1F2429] placeholder:text-[#646B73]/85 focus:outline-none focus:border-[#181A1D]"
                  />
                  <AutoTextarea
                    value={audit.executiveDecision.deadline}
                    onChange={(e) => onUpdateDecision('deadline', e.target.value)}
                    placeholder="Срок"
                    className="w-full rounded-md border border-[#D5CFC5] bg-[#FCFBFA] px-2 py-1.5 text-xs text-[#1F2429] placeholder:text-[#646B73]/85 focus:outline-none focus:border-[#181A1D]"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                <p className="text-sm font-semibold text-[#0F1113] leading-snug">
                  {audit.executiveDecision.recommendation}
                </p>
                <div className="flex items-start gap-1.5 text-[#1F2429]">
                  <ArrowRight className="w-3.5 h-3.5 text-[#855C12] shrink-0 mt-0.5" />
                  <span>{audit.executiveDecision.nextStep}</span>
                </div>
                <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[#3A4046] tabular-nums">
                  <span className="inline-flex items-center gap-1 font-medium text-[#1F2429]">
                    <CheckSquare className="w-3.5 h-3.5 text-[#855C12]" />
                    {audit.executiveDecision.owner}
                  </span>
                  <span>·</span>
                  <span>Срок: {audit.executiveDecision.deadline}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
