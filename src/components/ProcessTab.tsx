import { ArrowDown, ArrowRight, Link2, Plus, Trash2 } from 'lucide-react';
import {
  ComputedMetrics,
  CurrencyCode,
  FontScaleLevel,
  ProcessStep,
  StepTag,
} from '../types/audit';
import { formatMoneyFromKzt, formatSpaceNumber } from '../utils/calculations';
import { AutoTextarea } from './AutoTextarea';

interface ProcessTabProps {
  steps: ProcessStep[];
  metrics: ComputedMetrics;
  volumePerMonth: number;
  hourlyRateKzt: number;
  currency: CurrencyCode;
  customRates: Partial<Record<CurrencyCode, number>>;
  fontScale: FontScaleLevel;
  syncProcessToRoi: boolean;
  onToggleSync: (next: boolean) => void;
  onUpdateStep: (id: string, patch: Partial<ProcessStep>) => void;
  onAddStep: (phase: 'as_is' | 'to_be') => void;
  onDeleteStep: (id: string) => void;
}

const TAG_META: Record<
  StepTag,
  { label: string; badgeClass: string }
> = {
  bottleneck: {
    label: 'Узкое место',
    badgeClass: 'bg-[#B42318]/10 text-[#B42318] border-[#B42318]/30',
  },
  ai_point: {
    label: 'Точка автоматизации / ИИ',
    badgeClass: 'bg-[#855C12]/10 text-[#855C12] border-[#855C12]/35',
  },
  human_control: {
    label: 'Контроль человека',
    badgeClass: 'bg-[#047857]/10 text-[#047857] border-[#047857]/30',
  },
  standard: {
    label: 'Обычный шаг',
    badgeClass: 'bg-[#E5E2DC] text-[#3A4046] border-[#D5CFC5]',
  },
};

export function ProcessTab({
  steps,
  metrics,
  volumePerMonth,
  hourlyRateKzt,
  currency,
  customRates,
  fontScale,
  syncProcessToRoi,
  onToggleSync,
  onUpdateStep,
  onAddStep,
  onDeleteStep,
}: ProcessTabProps) {
  const asIsSteps = steps
    .filter((s) => s.phase === 'as_is')
    .sort((a, b) => a.order - b.order);
  const toBeSteps = steps
    .filter((s) => s.phase === 'to_be')
    .sort((a, b) => a.order - b.order);

  const safeVol = Math.max(0, volumePerMonth);
  const safeRate = Math.max(0, hourlyRateKzt);
  const useGridTwoCols = fontScale >= 1;

  const renderChain = (
    phase: 'as_is' | 'to_be',
    phaseTitle: string,
    phaseSubtitle: string,
    totalMinutes: number,
    list: ProcessStep[]
  ) => {
    const chainHoursMonth = (totalMinutes * safeVol) / 60;
    const chainCostMonthKzt = chainHoursMonth * safeRate;

    return (
      <section className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E2DC]">
          <div className="min-w-0">
            <h2 className="fs-h2 font-semibold text-[#0F1113]">{phaseTitle}</h2>
            <p className="fs-body text-[#3A4046] mt-0.5">{phaseSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 tabular-nums">
              <div className="sm:text-right">
                <div className="fs-caption text-[#3A4046]">Цикл / 1 оп.</div>
                <div className="fs-h2 font-semibold text-[#0F1113]">
                  {formatSpaceNumber(totalMinutes, 1)} мин
                </div>
              </div>
              <div className="sm:text-right">
                <div className="fs-caption text-[#3A4046]">
                  {phase === 'as_is' ? 'Потери / мес' : 'Затраты / мес'}
                </div>
                <div
                  className={`fs-h2 font-semibold ${
                    phase === 'as_is' ? 'text-[#B42318]' : 'text-[#047857]'
                  }`}
                >
                  {formatSpaceNumber(chainHoursMonth, 1)} ч ·{' '}
                  {formatMoneyFromKzt(chainCostMonthKzt, currency, customRates)}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onAddStep(phase)}
              className="no-print min-h-[40px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Добавить шаг</span>
            </button>
          </div>
        </div>

        {list.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#3A4046]">
            Шагов пока нет. Нажмите «Добавить шаг», чтобы построить карту процесса.
          </div>
        ) : (
          /* Standard font: horizontal chain on PC (>=1024px) & 1-col on <1024px; Enlarged font (A+ / A++): 2x2 grid on PC (>=1024px) & 1-col on <1024px */
          <div
            className={
              useGridTwoCols
                ? 'grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch'
                : 'flex flex-col lg:flex-row lg:items-stretch lg:overflow-x-auto lg:pb-2 gap-1 lg:gap-1.5'
            }
          >
            {list.map((step, idx) => {
              const tagInfo = TAG_META[step.tag];
              const stepHoursMonth = (Math.max(0, step.minutes) * safeVol) / 60;
              const stepCostMonthKzt = stepHoursMonth * safeRate;

              return (
                <div
                  key={step.id}
                  className={
                    useGridTwoCols
                      ? 'flex flex-col items-stretch min-w-0'
                      : 'flex flex-col lg:flex-row lg:items-stretch lg:flex-1 lg:min-w-[265px] min-w-0'
                  }
                >
                  <div className="flex-1 flex flex-col justify-between rounded-lg border border-[#E2DDD4] bg-[#FCFBFA] p-3.5 space-y-2.5 min-w-0 print-break-inside-avoid">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-2 flex-1 min-w-[175px]">
                          <span className="inline-flex items-center justify-center min-w-[1.6em] h-[1.6em] px-1 rounded-md bg-[#181A1D] text-[#C89B3C] fs-body font-semibold tabular-nums shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <AutoTextarea
                            fontScale={fontScale}
                            value={step.title}
                            onChange={(e) =>
                              onUpdateStep(step.id, { title: e.target.value })
                            }
                            aria-label={`Название шага ${idx + 1}`}
                            placeholder="Название шага..."
                            className="flex-1 min-w-0 w-full bg-transparent border-b border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none fs-h2 font-medium text-[#0F1113] placeholder:text-[#646B73]/85 py-0.5"
                          />
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 max-w-full">
                          <select
                            value={step.tag}
                            onChange={(e) =>
                              onUpdateStep(step.id, { tag: e.target.value as StepTag })
                            }
                            className={`max-w-full min-h-[34px] sm:min-h-0 rounded-full border px-2.5 py-0.5 text-xs font-medium focus:outline-none ${tagInfo.badgeClass}`}
                          >
                            <option value="standard">Обычный шаг</option>
                            <option value="bottleneck">Узкое место</option>
                            <option value="ai_point">Точка автоматизации / ИИ</option>
                            <option value="human_control">Контроль человека</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => onDeleteStep(step.id)}
                            title="Удалить шаг"
                            className="no-print min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1 text-[#3A4046] hover:text-[#B42318] transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Step-level monthly loss/cost strip */}
                      <div className="rounded-md border border-[#E5E2DC] bg-white px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] tabular-nums">
                        <span className="text-[#3A4046]">
                          {phase === 'as_is' ? 'Потери шага:' : 'Нагрузка шага:'}
                        </span>
                        <span
                          className={`font-semibold ${
                            step.tag === 'bottleneck'
                              ? 'text-[#B42318]'
                              : phase === 'to_be'
                              ? 'text-[#047857]'
                              : 'text-[#0F1113]'
                          }`}
                        >
                          {formatSpaceNumber(stepHoursMonth, 1)} ч/мес ·{' '}
                          {formatMoneyFromKzt(stepCostMonthKzt, currency, customRates)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-2 gap-2 text-xs">
                        <label className="block sm:col-span-1 lg:col-span-2 min-w-0">
                          <span className="text-[#3A4046] font-medium">Роль / Исполнитель</span>
                          <AutoTextarea
                            fontScale={fontScale}
                            value={step.role}
                            onChange={(e) =>
                              onUpdateStep(step.id, { role: e.target.value })
                            }
                            placeholder="Исполнитель..."
                            className="mt-1 w-full rounded-md border border-[#D5CFC5] bg-white px-2.5 py-1.5 text-xs text-[#1F2429] placeholder:text-[#646B73]/85 focus:border-[#181A1D] focus:outline-none"
                          />
                        </label>
                        <label className="block min-w-0">
                          <span className="text-[#3A4046] font-medium">Время (мин)</span>
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={step.minutes}
                            onChange={(e) => {
                              const num = parseFloat(e.target.value);
                              onUpdateStep(step.id, {
                                minutes: Number.isFinite(num) && num >= 0 ? num : 0,
                              });
                            }}
                            className="mt-1 w-full min-h-[38px] sm:min-h-0 rounded-md border border-[#D5CFC5] bg-white px-2.5 py-1.5 text-xs text-[#0F1113] font-medium tabular-nums"
                          />
                        </label>
                        <label className="block min-w-0">
                          <span className="text-[#3A4046] font-medium">Ручной труд (%)</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={step.manualSharePct}
                            onChange={(e) => {
                              const num = parseInt(e.target.value, 10);
                              const clamped = Number.isFinite(num)
                                ? Math.min(100, Math.max(0, num))
                                : 0;
                              onUpdateStep(step.id, { manualSharePct: clamped });
                            }}
                            className="mt-1 w-full min-h-[38px] sm:min-h-0 rounded-md border border-[#D5CFC5] bg-white px-2.5 py-1.5 text-xs text-[#0F1113] font-medium tabular-nums"
                          />
                        </label>
                      </div>
                    </div>

                    <AutoTextarea
                      fontScale={fontScale}
                      value={step.note}
                      onChange={(e) =>
                        onUpdateStep(step.id, { note: e.target.value })
                      }
                      placeholder="Комментарий к шагу..."
                      className="w-full rounded-md border border-[#EFECE5] bg-white px-2.5 py-1.5 text-xs text-[#1F2429] placeholder:text-[#646B73]/85 focus:border-[#D5CFC5] focus:outline-none"
                    />
                  </div>

                  {idx < list.length - 1 && (
                    <>
                      <div className="flex lg:hidden justify-center py-1.5 text-[#855C12]">
                        <ArrowDown className="w-4 h-4" aria-hidden="true" />
                      </div>
                      {!useGridTwoCols && (
                        <div className="hidden lg:flex items-center justify-center px-1 text-[#855C12] shrink-0">
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="fs-h1 font-semibold text-[#0F1113] tracking-tight">
            03. Карта потерь (As-Is → To-Be)
          </h1>
          <p className="fs-body text-[#3A4046] mt-1">
            Потери в часах и деньгах на каждом шаге текущего процесса и целевая схема после оптимизации
          </p>
        </div>

        {/* Summary & Sync bar */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="bg-white border border-[#E2DDD4] rounded-[10px] px-3.5 sm:px-4 py-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
            <div>
              <span className="text-[#3A4046]">As-Is: </span>
              <strong className="text-[#0F1113]">
                {formatSpaceNumber(metrics.totalAsIsMinutes, 1)} мин
              </strong>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-[#855C12]" />
            <div>
              <span className="text-[#3A4046]">To-Be: </span>
              <strong className="text-[#047857]">
                {formatSpaceNumber(metrics.totalToBeMinutes, 1)} мин
              </strong>
            </div>
            <span className="text-[#D5CFC5] hidden sm:inline">|</span>
            <div>
              <span className="text-[#3A4046]">Сокращение: </span>
              <strong className="text-[#855C12]">
                {metrics.processDerivedAutomationPct}%
              </strong>
            </div>
          </div>

          <label className="no-print min-h-[40px] sm:min-h-0 inline-flex items-center gap-2 bg-white border border-[#E2DDD4] rounded-[10px] px-3 py-2 text-xs text-[#1F2429] cursor-pointer">
            <input
              type="checkbox"
              checked={syncProcessToRoi}
              onChange={(e) => onToggleSync(e.target.checked)}
              className="accent-[#181A1D] w-4 h-4 sm:w-3.5 sm:h-3.5"
            />
            <Link2 className="w-3.5 h-3.5 text-[#855C12]" />
            <span className="font-medium">Автопересчёт экономии по карте</span>
          </label>
        </div>
      </div>

      {/* Horizontal process flow chains on PC (>=1024px) / Vertical flow on Tablet & Mobile */}
      <div className="space-y-5">
        {renderChain(
          'as_is',
          'Текущий процесс и потери (As-Is)',
          'Сколько часов и денег компания теряет на каждом шаге до оптимизации',
          metrics.totalAsIsMinutes,
          asIsSteps
        )}
        {renderChain(
          'to_be',
          'Целевой процесс после оптимизации (To-Be)',
          'Оптимизированный маршрут: регламент, простая автоматизация и точечный ИИ при контроле сотрудника',
          metrics.totalToBeMinutes,
          toBeSteps
        )}
      </div>
    </div>
  );
}
