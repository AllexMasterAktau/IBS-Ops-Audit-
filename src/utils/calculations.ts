import {
  AuditCaseState,
  ComputedMetrics,
  CurrencyCode,
  CurrencyConfig,
  QualificationStatus,
  ReadinessScores,
  RoiInputs,
  ScenarioMetrics,
} from '../types/audit';

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  KZT: {
    code: 'KZT',
    symbol: '₸',
    label: 'Тенге (₸)',
    rateFromKzt: 1,
    decimals: 0,
  },
  RUB: {
    code: 'RUB',
    symbol: '₽',
    label: 'Рубль (₽)',
    rateFromKzt: 0.2,
    decimals: 0,
  },
  USD: {
    code: 'USD',
    symbol: '$',
    label: 'Доллар ($)',
    rateFromKzt: 0.002,
    decimals: 0,
  },
};

export function clampNonNegative(value: number, fallback = 0): number {
  if (!Number.isFinite(value) || Number.isNaN(value) || value < 0) {
    return fallback;
  }
  return value;
}

export function clampRange(value: number, min: number, max: number, fallback = min): number {
  if (!Number.isFinite(value) || Number.isNaN(value)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, value));
}

export function convertFromKzt(
  amountKzt: number,
  currency: CurrencyCode,
  customRates?: Partial<Record<CurrencyCode, number>>
): number {
  const rate = customRates?.[currency] ?? CURRENCIES[currency].rateFromKzt;
  return amountKzt * rate;
}

export function convertToKzt(
  amountInCurrency: number,
  currency: CurrencyCode,
  customRates?: Partial<Record<CurrencyCode, number>>
): number {
  const rate = customRates?.[currency] ?? CURRENCIES[currency].rateFromKzt;
  if (rate <= 0) return amountInCurrency;
  return amountInCurrency / rate;
}

/**
 * Formats a number with Russian space thousands separators (e.g., 1 800 000).
 */
export function formatSpaceNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value) || Number.isNaN(value)) {
    return '0';
  }
  const fixed = value.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const sign = intPart.startsWith('-') ? '-' : '';
  const digits = sign ? intPart.slice(1) : intPart;
  const formattedInt = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  if (decimals > 0 && decPart !== undefined) {
    return `${sign}${formattedInt},${decPart}`;
  }
  return `${sign}${formattedInt}`;
}

export function formatMoneyFromKzt(
  amountKzt: number,
  currency: CurrencyCode,
  customRates?: Partial<Record<CurrencyCode, number>>,
  decimals?: number
): string {
  const converted = convertFromKzt(amountKzt, currency, customRates);
  const dec = decimals ?? (currency === 'USD' && Math.abs(converted) < 100 && Math.abs(converted) > 0 ? 1 : CURRENCIES[currency].decimals);
  return `${formatSpaceNumber(Math.round(converted * Math.pow(10, dec)) / Math.pow(10, dec), dec)} ${CURRENCIES[currency].symbol}`;
}

export function formatPayback(paybackMonths: number | null): string {
  if (paybackMonths === null || !Number.isFinite(paybackMonths)) {
    return 'Не окупается';
  }
  return `${formatSpaceNumber(paybackMonths, 1)} мес`;
}

export function formatRoiPct(roiPct: number | null): string {
  if (roiPct === null || !Number.isFinite(roiPct)) {
    return '—';
  }
  const rounded = Math.round(roiPct);
  return `${rounded > 0 ? '+' : ''}${formatSpaceNumber(rounded, 0)}%`;
}

export function computeReadinessIndex(scores: ReadinessScores): number {
  const vol = clampRange(scores.volume, 0, 5, 0);
  const uns = clampRange(scores.unstructuredData, 0, 5, 0);
  const dat = clampRange(scores.dataReadiness, 0, 5, 0);
  const intg = clampRange(scores.integrations, 0, 5, 0);
  const sec = clampRange(scores.security, 0, 5, 0);

  return Math.round((vol * 25 + uns * 20 + dat * 20 + intg * 15 + sec * 20) / 5);
}

export function computeQualificationStatus(
  readinessIndex: number,
  netEffectPerMonthKzt: number,
  paybackMonths: number | null
): { status: QualificationStatus; statusLabel: string } {
  if (netEffectPerMonthKzt <= 0 || paybackMonths === null || readinessIndex < 50) {
    return {
      status: 'red',
      statusLabel: 'Сложная автоматизация не окупится — оптимизируйте регламент',
    };
  }
  if (readinessIndex >= 75) {
    return {
      status: 'green',
      statusLabel: 'Высокий потенциал автоматизации (включая ИИ)',
    };
  }
  return {
    status: 'ochre',
    statusLabel: 'Рекомендуется базовая оптимизация и правила',
  };
}

function computeScenario(
  label: string,
  currentHoursPerMonth: number,
  hourlyRateKzt: number,
  automationPct: number,
  pilotBudgetKzt: number,
  monthlySupportCostKzt: number
): ScenarioMetrics {
  const safeAuto = clampRange(automationPct, 0, 100, 0);
  const savedHoursPerMonth = currentHoursPerMonth * (safeAuto / 100);
  const grossSavings = savedHoursPerMonth * hourlyRateKzt;
  const netEffect = grossSavings - monthlySupportCostKzt;
  const paybackMonths =
    netEffect > 0 && pilotBudgetKzt >= 0
      ? Math.round((pilotBudgetKzt / netEffect) * 10) / 10
      : null;
  const roi12MonthsPct =
    pilotBudgetKzt > 0
      ? ((netEffect * 12 - pilotBudgetKzt) / pilotBudgetKzt) * 100
      : null;

  return {
    label,
    automationPct: Math.round(safeAuto),
    savedHoursPerMonth,
    netEffectPerMonthKzt: netEffect,
    paybackMonths,
    roi12MonthsPct,
  };
}

export function computeAuditMetrics(state: AuditCaseState): ComputedMetrics {
  const roi: RoiInputs = {
    volumePerMonth: clampNonNegative(state.roiInputs.volumePerMonth, 0),
    minutesPerOperation: clampNonNegative(state.roiInputs.minutesPerOperation, 0),
    hourlyRateKzt: clampNonNegative(state.roiInputs.hourlyRateKzt, 0),
    automationSharePct: clampRange(state.roiInputs.automationSharePct, 0, 100, 0),
    pilotBudgetKzt: clampNonNegative(state.roiInputs.pilotBudgetKzt, 0),
    monthlySupportCostKzt: clampNonNegative(state.roiInputs.monthlySupportCostKzt, 0),
  };

  const currentHoursPerMonth = (roi.volumePerMonth * roi.minutesPerOperation) / 60;
  const currentCostPerMonthKzt = currentHoursPerMonth * roi.hourlyRateKzt;
  const savedHoursPerMonth = currentHoursPerMonth * (roi.automationSharePct / 100);
  const grossSavingsPerMonthKzt = savedHoursPerMonth * roi.hourlyRateKzt;
  const netEffectPerMonthKzt = grossSavingsPerMonthKzt - roi.monthlySupportCostKzt;
  const annualNetEffectKzt = netEffectPerMonthKzt * 12;

  const paybackMonths =
    netEffectPerMonthKzt > 0
      ? Math.round((roi.pilotBudgetKzt / netEffectPerMonthKzt) * 10) / 10
      : null;

  const roi12MonthsPct =
    roi.pilotBudgetKzt > 0
      ? ((netEffectPerMonthKzt * 12 - roi.pilotBudgetKzt) / roi.pilotBudgetKzt) * 100
      : null;

  const readinessIndex = computeReadinessIndex(state.readinessScores);
  const { status, statusLabel } = computeQualificationStatus(
    readinessIndex,
    netEffectPerMonthKzt,
    paybackMonths
  );

  // Process times
  const asIsSteps = state.processSteps.filter((s) => s.phase === 'as_is');
  const toBeSteps = state.processSteps.filter((s) => s.phase === 'to_be');
  const totalAsIsMinutes =
    Math.round(asIsSteps.reduce((acc, s) => acc + clampNonNegative(s.minutes, 0), 0) * 10) / 10;
  const totalToBeMinutes =
    Math.round(toBeSteps.reduce((acc, s) => acc + clampNonNegative(s.minutes, 0), 0) * 10) / 10;
  const processDerivedAutomationPct =
    totalAsIsMinutes > 0
      ? clampRange(
          Math.round(((totalAsIsMinutes - totalToBeMinutes) / totalAsIsMinutes) * 100),
          0,
          98,
          0
        )
      : 0;

  // Brief completion
  const briefTotalCount = state.briefQuestions.length;
  const briefFilledCount = state.briefQuestions.filter((q) => {
    if (Array.isArray(q.value)) return q.value.length > 0;
    return String(q.value ?? '').trim().length > 0;
  }).length;
  const briefCompletionPct =
    briefTotalCount > 0 ? Math.round((briefFilledCount / briefTotalCount) * 100) : 0;

  // Scenarios (sensitivity: pessimistic -15pp, base, optimistic +12pp)
  const pessimisticAuto = clampRange(roi.automationSharePct - 15, 5, 95, 5);
  const optimisticAuto = clampRange(roi.automationSharePct + 12, 5, 95, 95);

  const scenarios = {
    pessimistic: computeScenario(
      'Консервативный',
      currentHoursPerMonth,
      roi.hourlyRateKzt,
      pessimisticAuto,
      roi.pilotBudgetKzt,
      roi.monthlySupportCostKzt * 1.15
    ),
    base: computeScenario(
      'Базовый',
      currentHoursPerMonth,
      roi.hourlyRateKzt,
      roi.automationSharePct,
      roi.pilotBudgetKzt,
      roi.monthlySupportCostKzt
    ),
    optimistic: computeScenario(
      'Оптимистичный',
      currentHoursPerMonth,
      roi.hourlyRateKzt,
      optimisticAuto,
      roi.pilotBudgetKzt,
      roi.monthlySupportCostKzt * 0.9
    ),
  };

  // Monthly cumulative series 0..12
  const monthlySeries = Array.from({ length: 13 }, (_, month) => {
    const cumulativeGrossKzt = netEffectPerMonthKzt * month;
    const cumulativeNetKzt = cumulativeGrossKzt - roi.pilotBudgetKzt;
    return {
      month,
      cumulativeGrossKzt,
      cumulativeNetKzt,
      budgetLineKzt: roi.pilotBudgetKzt,
    };
  });

  return {
    currentHoursPerMonth,
    currentCostPerMonthKzt,
    savedHoursPerMonth,
    grossSavingsPerMonthKzt,
    netEffectPerMonthKzt,
    annualNetEffectKzt,
    paybackMonths,
    roi12MonthsPct,
    readinessIndex,
    status,
    statusLabel,
    totalAsIsMinutes,
    totalToBeMinutes,
    processDerivedAutomationPct,
    briefCompletionPct,
    briefFilledCount,
    briefTotalCount,
    scenarios,
    monthlySeries,
  };
}

export function getRiskLevel(score: number): {
  label: string;
  tone: 'low' | 'medium' | 'high' | 'critical';
} {
  if (score <= 4) return { label: 'Низкий', tone: 'low' };
  if (score <= 9) return { label: 'Средний', tone: 'medium' };
  if (score <= 15) return { label: 'Высокий', tone: 'high' };
  return { label: 'Критический', tone: 'critical' };
}
