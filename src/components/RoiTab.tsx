import { SlidersHorizontal } from 'lucide-react';
import {
  ComputedMetrics,
  CurrencyCode,
  ExchangeRateState,
  ReadinessScores,
  RoiInputs,
} from '../types/audit';
import {
  CURRENCIES,
  convertFromKzt,
  convertToKzt,
  formatMoneyFromKzt,
  formatPayback,
  formatRoiPct,
  formatSpaceNumber,
} from '../utils/calculations';
import { formatRateDisplayNote } from '../utils/exchangeRates';
import { StatusPill } from './StatusPill';

interface RoiTabProps {
  roiInputs: RoiInputs;
  readinessScores: ReadinessScores;
  metrics: ComputedMetrics;
  currency: CurrencyCode;
  customRates: Partial<Record<CurrencyCode, number>>;
  exchangeRates: ExchangeRateState;
  onOpenRateModal: () => void;
  onUpdateRoi: (patch: Partial<RoiInputs>) => void;
  onUpdateReadiness: (patch: Partial<ReadinessScores>) => void;
}

const READINESS_META: {
  key: keyof ReadinessScores;
  title: string;
  weightPct: number;
  levels: string[];
}[] = [
  {
    key: 'volume',
    title: 'Объём регулярных операций',
    weightPct: 25,
    levels: [
      '0 — разовые задачи',
      '1 — до 150/мес (не окупается)',
      '2 — 150–250/мес',
      '3 — 250–400/мес',
      '4 — 400–1000/мес',
      '5 — >1000 операций/мес',
    ],
  },
  {
    key: 'unstructuredData',
    title: 'Доля неструктурированных данных (текст, PDF, фото, голос)',
    weightPct: 20,
    levels: [
      '0 — всё строго структурировано (ИИ не нужен)',
      '1 — почти чистый CSV/формы',
      '2 — редкие свободные комментарии',
      '3 — смешанный поток',
      '4 — много разнородных писем и таблиц',
      '5 — хаос фото/сканов/мессенджеров',
    ],
  },
  {
    key: 'dataReadiness',
    title: 'Готовность справочников, прайсов и регламентов',
    weightPct: 20,
    levels: [
      '0 — правил нет совсем',
      '1 — знания только в головах',
      '2 — фрагментарные файлы без стандарта',
      '3 — есть черновые регламенты',
      '4 — актуальный каталог/база знаний',
      '5 — чистые справочники и история за год+',
    ],
  },
  {
    key: 'integrations',
    title: 'Доступность интеграций и API учётных систем',
    weightPct: 15,
    levels: [
      '0 — закрытый контур без API',
      '1 — только ручной экспорт',
      '2 — сложные доработки в legacy-системе',
      '3 — частичный обмен по файлам/почте',
      '4 — есть REST API / вебхуки с доработкой',
      '5 — готовые открытые API и тестовый стенд',
    ],
  },
  {
    key: 'security',
    title: 'Безопасность, комплаенс и допустимость ошибки',
    weightPct: 20,
    levels: [
      '0 — прямой запрет ИБ на любые внешние сервисы',
      '1 — критические риски без HITL',
      '2 — жёсткие требования, нужен дорогой On-Prem',
      '3 — допустимо при обезличивании ПДн',
      '4 — черновик с проверкой человеком (HITL)',
      '5 — низкая цена ошибки / открытый контур',
    ],
  },
];

export function RoiTab({
  roiInputs,
  readinessScores,
  metrics,
  currency,
  customRates,
  exchangeRates,
  onOpenRateModal,
  onUpdateRoi,
  onUpdateReadiness,
}: RoiTabProps) {
  const sym = CURRENCIES[currency].symbol;
  const hourlyDisplay = Math.round(
    convertFromKzt(roiInputs.hourlyRateKzt, currency, customRates)
  );
  const budgetDisplay = Math.round(
    convertFromKzt(roiInputs.pilotBudgetKzt, currency, customRates)
  );
  const supportDisplay = Math.round(
    convertFromKzt(roiInputs.monthlySupportCostKzt, currency, customRates)
  );

  const handleMoneyInput = (
    field: 'hourlyRateKzt' | 'pilotBudgetKzt' | 'monthlySupportCostKzt',
    rawVal: string
  ) => {
    const num = parseFloat(rawVal);
    if (!Number.isFinite(num) || num < 0) {
      onUpdateRoi({ [field]: 0 });
      return;
    }
    onUpdateRoi({ [field]: Math.round(convertToKzt(num, currency, customRates)) });
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="fs-h1 font-semibold text-[#0F1113] tracking-tight">
            05. Потери и экономия
          </h1>
          <p className="text-xs text-[#3A4046] mt-1 tabular-nums">
            Калькулятор текущих потерь, стоимости рутины, экономии и окупаемости улучшений ·{' '}
            {formatRateDisplayNote(currency, exchangeRates)}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenRateModal}
          className="no-print w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#D5CFC5] text-[#0F1113] rounded-lg hover:bg-[#FCFBFA]"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#855C12]" />
          <span>Настроить курс валют</span>
        </button>
      </div>

      {/* Inputs + Output Summary (2 cols on PC >=1024px -> 1 col on Tablet & Phone) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Economic inputs */}
        <div className="lg:col-span-7 bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-5 min-w-0">
          <h2 className="text-sm font-semibold text-[#855C12] border-b border-[#E5E2DC] pb-2.5">
            Параметры рутины и бюджета оптимизации
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Volume */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="roi-volume" className="font-medium text-[#0F1113]">
                  Объём операций / мес
                </label>
                <span className="font-semibold text-[#0F1113] tabular-nums">
                  {formatSpaceNumber(roiInputs.volumePerMonth)}
                </span>
              </div>
              <input
                id="roi-volume"
                type="number"
                min={0}
                value={roiInputs.volumePerMonth}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  onUpdateRoi({ volumePerMonth: Number.isFinite(v) && v >= 0 ? v : 0 });
                }}
                className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 fs-body text-[#0F1113] font-medium tabular-nums"
              />
              <input
                type="range"
                min={0}
                max={3000}
                step={20}
                value={Math.min(3000, roiInputs.volumePerMonth)}
                onChange={(e) =>
                  onUpdateRoi({ volumePerMonth: Number(e.target.value) })
                }
                className="w-full ibs-slider no-print"
              />
            </div>

            {/* Minutes */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="roi-minutes" className="font-medium text-[#0F1113]">
                  Минут на 1 операцию (As-Is)
                </label>
                <span className="font-semibold text-[#0F1113] tabular-nums">
                  {formatSpaceNumber(roiInputs.minutesPerOperation, 1)} мин
                </span>
              </div>
              <input
                id="roi-minutes"
                type="number"
                min={0}
                step="0.5"
                value={roiInputs.minutesPerOperation}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  onUpdateRoi({
                    minutesPerOperation: Number.isFinite(v) && v >= 0 ? v : 0,
                  });
                }}
                className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 fs-body text-[#0F1113] font-medium tabular-nums"
              />
              <input
                type="range"
                min={1}
                max={90}
                step={1}
                value={Math.min(90, roiInputs.minutesPerOperation)}
                onChange={(e) =>
                  onUpdateRoi({ minutesPerOperation: Number(e.target.value) })
                }
                className="w-full ibs-slider no-print"
              />
            </div>

            {/* Hourly rate */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="roi-rate" className="font-medium text-[#0F1113]">
                  Стоимость часа сотрудника ({sym})
                </label>
                <span className="font-semibold text-[#0F1113] tabular-nums">
                  {formatSpaceNumber(hourlyDisplay)} {sym}/ч
                </span>
              </div>
              <input
                id="roi-rate"
                type="number"
                min={0}
                value={hourlyDisplay}
                onChange={(e) => handleMoneyInput('hourlyRateKzt', e.target.value)}
                className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 fs-body text-[#0F1113] font-medium tabular-nums"
              />
            </div>

            {/* Automation % */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="roi-auto" className="font-medium text-[#0F1113]">
                  Доля сокращения рутины (%)
                </label>
                <span className="font-semibold text-[#855C12] tabular-nums">
                  {roiInputs.automationSharePct}%
                </span>
              </div>
              <input
                id="roi-auto"
                type="number"
                min={0}
                max={100}
                value={roiInputs.automationSharePct}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  const clamped = Number.isFinite(v)
                    ? Math.min(100, Math.max(0, v))
                    : 0;
                  onUpdateRoi({ automationSharePct: clamped });
                }}
                className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 fs-body text-[#0F1113] font-medium tabular-nums"
              />
              <input
                type="range"
                min={0}
                max={95}
                step={1}
                value={roiInputs.automationSharePct}
                onChange={(e) =>
                  onUpdateRoi({ automationSharePct: Number(e.target.value) })
                }
                className="w-full ibs-slider no-print"
              />
            </div>

            {/* Optimization budget */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="roi-budget" className="font-medium text-[#0F1113]">
                  Бюджет внедрения оптимизации ({sym})
                </label>
                <span className="font-semibold text-[#0F1113] tabular-nums">
                  {formatSpaceNumber(budgetDisplay)} {sym}
                </span>
              </div>
              <input
                id="roi-budget"
                type="number"
                min={0}
                value={budgetDisplay}
                onChange={(e) => handleMoneyInput('pilotBudgetKzt', e.target.value)}
                className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 fs-body text-[#0F1113] font-medium tabular-nums"
              />
            </div>

            {/* Support cost */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <label htmlFor="roi-support" className="font-medium text-[#0F1113]">
                  Поддержка сервисов и лицензий ({sym}/мес)
                </label>
                <span className="font-semibold text-[#0F1113] tabular-nums">
                  {formatSpaceNumber(supportDisplay)} {sym}
                </span>
              </div>
              <input
                id="roi-support"
                type="number"
                min={0}
                value={supportDisplay}
                onChange={(e) =>
                  handleMoneyInput('monthlySupportCostKzt', e.target.value)
                }
                className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 fs-body text-[#0F1113] font-medium tabular-nums"
              />
            </div>
          </div>
        </div>

        {/* Right: Live Financial Breakdown */}
        <div className="lg:col-span-5 bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E2DC] pb-2.5">
            <h2 className="text-sm font-semibold text-[#0F1113]">
              Итоги расчёта потерь и экономии
            </h2>
            <StatusPill status={metrics.status} label={metrics.statusLabel} compact />
          </div>

          <div className="space-y-2.5 fs-body">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-[#3A4046]">Текущие потери в часах:</span>
              <span className="font-semibold text-[#0F1113] tabular-nums">
                {formatSpaceNumber(metrics.currentHoursPerMonth, 1)} ч/мес
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-[#3A4046]">Стоимость рутины (потери):</span>
              <span className="font-semibold text-[#B42318] tabular-nums">
                {formatMoneyFromKzt(metrics.currentCostPerMonthKzt, currency, customRates)}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 pt-2 border-t border-[#EFECE5]">
              <span className="text-[#3A4046]">Потенциал высвобождения:</span>
              <span className="font-semibold text-[#0F1113] tabular-nums">
                {formatSpaceNumber(metrics.savedHoursPerMonth, 1)} ч/мес
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-[#3A4046]">Валовая экономия / мес:</span>
              <span className="font-semibold text-[#0F1113] tabular-nums">
                {formatMoneyFromKzt(metrics.grossSavingsPerMonthKzt, currency, customRates)}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-[#3A4046]">Минус поддержка / мес:</span>
              <span className="font-medium text-[#1F2429] tabular-nums">
                −{formatMoneyFromKzt(roiInputs.monthlySupportCostKzt, currency, customRates)}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 pt-2 border-t border-[#E5E2DC] fs-h2">
              <span className="font-semibold text-[#0F1113]">Чистая экономия / мес:</span>
              <span
                className={`font-semibold tabular-nums ${
                  metrics.netEffectPerMonthKzt > 0
                    ? 'text-[#047857]'
                    : 'text-[#B42318]'
                }`}
              >
                {formatMoneyFromKzt(metrics.netEffectPerMonthKzt, currency, customRates)}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-[#3A4046]">Годовой чистый эффект (до затрат на запуск):</span>
              <span className="font-semibold text-[#0F1113] tabular-nums">
                {formatMoneyFromKzt(metrics.annualNetEffectKzt, currency, customRates)}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-[#3A4046]">Окупаемость улучшений:</span>
              <span
                className={`font-semibold tabular-nums ${
                  metrics.paybackMonths === null ? 'text-[#B42318]' : 'text-[#0F1113]'
                }`}
              >
                {formatPayback(metrics.paybackMonths)}
              </span>
            </div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="text-[#3A4046]">ROI за 12 месяцев:</span>
              <span className="font-semibold text-[#0F1113] tabular-nums">
                {formatRoiPct(metrics.roi12MonthsPct)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Readiness Scoring 5 Criteria */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-4 print-break-inside-avoid">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DC] pb-3">
          <div className="min-w-0">
            <h2 className="fs-h2 font-semibold text-[#0F1113]">
              Индекс готовности процесса к автоматизации (0–100)
            </h2>
            <p className="text-xs text-[#3A4046] mt-0.5 tabular-nums">
              Формула: round((Объём×25 + Неструкт×20 + Данные×20 + Интеграции×15 + Безопасность×20) / 5)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="fs-kpi font-semibold tabular-nums text-[#0F1113] leading-tight">
              {metrics.readinessIndex}
              <span className="fs-h2 font-normal text-[#3A4046]"> / 100</span>
            </span>
            <StatusPill status={metrics.status} label={metrics.statusLabel} compact />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {READINESS_META.map((crit) => {
            const val = readinessScores[crit.key];
            return (
              <div
                key={crit.key}
                className="rounded-lg border border-[#EFECE5] bg-[#FCFBFA] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F1113]">
                    {crit.title}
                  </span>
                  <span className="text-[#855C12] font-semibold tabular-nums shrink-0">
                    {val} / 5 (вес {crit.weightPct}%)
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={5}
                  step={1}
                  value={val}
                  onChange={(e) =>
                    onUpdateReadiness({ [crit.key]: Number(e.target.value) })
                  }
                  className="w-full ibs-slider no-print"
                />
                <div className="text-xs text-[#1F2429]">{crit.levels[val]}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sensitivity Scenarios Table */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-3 print-break-inside-avoid">
        <div>
          <h2 className="fs-h2 font-semibold text-[#0F1113]">
            Три сценария оптимизации (консервативный / базовый / оптимистичный)
          </h2>
          <p className="text-xs text-[#3A4046] mt-0.5">
            Проверка устойчивости экономии при изменении доли сокращения рутины (−15 п.п. / +12 п.п.)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E2DC] text-[#3A4046]">
                <th className="py-2 pr-4 font-medium">Сценарий</th>
                <th className="py-2 pr-4 font-medium text-right">Автоматизация</th>
                <th className="py-2 pr-4 font-medium text-right">Экономия часов/мес</th>
                <th className="py-2 pr-4 font-medium text-right">Чистый эффект/мес</th>
                <th className="py-2 pr-4 font-medium text-right">Окупаемость</th>
                <th className="py-2 font-medium text-right">ROI 12 мес</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5] text-[#1F2429] tabular-nums">
              {[
                metrics.scenarios.pessimistic,
                metrics.scenarios.base,
                metrics.scenarios.optimistic,
              ].map((sc) => (
                <tr
                  key={sc.label}
                  className={
                    sc.label === 'Базовый' ? 'bg-[#F6F4EF] font-medium' : ''
                  }
                >
                  <td className="py-2.5 pr-4 font-medium text-[#0F1113]">{sc.label}</td>
                  <td className="py-2.5 pr-4 text-right">{sc.automationPct}%</td>
                  <td className="py-2.5 pr-4 text-right">
                    {formatSpaceNumber(sc.savedHoursPerMonth, 1)} ч
                  </td>
                  <td
                    className={`py-2.5 pr-4 text-right font-semibold ${
                      sc.netEffectPerMonthKzt > 0
                        ? 'text-[#047857]'
                        : 'text-[#B42318]'
                    }`}
                  >
                    {formatMoneyFromKzt(
                      sc.netEffectPerMonthKzt,
                      currency,
                      customRates
                    )}
                  </td>
                  <td className="py-2.5 pr-4 text-right">
                    {formatPayback(sc.paybackMonths)}
                  </td>
                  <td className="py-2.5 text-right">
                    {formatRoiPct(sc.roi12MonthsPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
