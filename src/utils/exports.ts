import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import * as pdfMakeNs from 'pdfmake/build/pdfmake';
import type {
  Content,
  TableCell as PdfTableCell,
  TDocumentDefinitions,
} from 'pdfmake/interfaces';
import PptxGenJS from 'pptxgenjs';
import * as XLSX from 'xlsx';
import { DEFAULT_OPTIMIZATION_TIERS } from '../components/PassportTab';
import { INDUSTRY_OPTIONS } from '../data/presets';
import {
  AuditCaseState,
  ComputedMetrics,
  CurrencyCode,
  ExchangeRateState,
  OptimizationRecommendation,
} from '../types/audit';
import {
  CURRENCIES,
  convertFromKzt,
  formatMoneyFromKzt,
  formatPayback,
  formatRoiPct,
  formatSpaceNumber,
  getRiskLevel,
} from './calculations';
import { formatRateDisplayNote } from './exchangeRates';

const DEV_LINK_URL = 'https://t.me/AllexMaster';
const DEV_LINK_TEXT = 'Intelligent Business Systems® 2026';

function getIndustryDisplayName(audit: AuditCaseState): string {
  if (audit.industryKey === 'custom') {
    return audit.customIndustryName.trim() || 'Другая отрасль (свой вариант)';
  }
  return (
    INDUSTRY_OPTIONS.find((o) => o.key === audit.industryKey)?.label ??
    audit.industryKey
  );
}

function getOptimizationTiers(audit: AuditCaseState): OptimizationRecommendation[] {
  return audit.passport.optimizationTiers && audit.passport.optimizationTiers.length > 0
    ? audit.passport.optimizationTiers
    : DEFAULT_OPTIMIZATION_TIERS;
}

function formatBriefAnswerExport(value: string | string[]): string {
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(', ') : 'Не заполнено';
  }
  const trimmed = String(value ?? '').trim();
  return trimmed.length > 0 ? trimmed : 'Не заполнено';
}

function formatExportTimestamp(): string {
  return new Date().toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilePrefix(audit: AuditCaseState): string {
  const id = (audit.caseId || 'IBS-AUDIT').replace(/[^a-zA-Z0-9_-]+/g, '_');
  return `IBS_Process_Audit_${id}`;
}

async function fetchAssetBytes(url: string): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

async function fetchAssetDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function computeStepLoss(
  minutes: number,
  volumePerMonth: number,
  hourlyRateKzt: number
): { hoursPerMonth: number; costPerMonthKzt: number } {
  const hoursPerMonth = (Math.max(0, minutes) * Math.max(0, volumePerMonth)) / 60;
  const costPerMonthKzt = hoursPerMonth * Math.max(0, hourlyRateKzt);
  return { hoursPerMonth, costPerMonthKzt };
}

/* ============================================================================
 * 1. WORD (.docx) — «Аналитический отчёт об оптимизации процессов»
 * ==========================================================================*/
function makeCell(
  text: string,
  options?: { bold?: boolean; shaded?: boolean; widthPct?: number }
): TableCell {
  return new TableCell({
    width: options?.widthPct
      ? { size: options.widthPct, type: WidthType.PERCENTAGE }
      : undefined,
    shading: options?.shaded
      ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F6F4EF' }
      : undefined,
    margins: { top: 80, bottom: 80, left: 110, right: 110 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: 'E2DDD4' },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'E2DDD4' },
      left: { style: BorderStyle.SINGLE, size: 4, color: 'E2DDD4' },
      right: { style: BorderStyle.SINGLE, size: 4, color: 'E2DDD4' },
    },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text: text || '—',
            bold: Boolean(options?.bold),
            font: 'Calibri',
            size: 20,
            color: '16181A',
          }),
        ],
      }),
    ],
  });
}

function makeTable(headers: string[], rows: string[][]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map((h) => makeCell(h, { bold: true, shaded: true })),
      }),
      ...rows.map(
        (r) =>
          new TableRow({
            children: r.map((cell) => makeCell(cell)),
          })
      ),
    ],
  });
}

function sectionHeading(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 120 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 26,
        color: '141619',
        font: 'Calibri',
      }),
    ],
  });
}

function bodyParagraph(text: string, boldPrefix?: string): Paragraph {
  const runs: TextRun[] = [];
  if (boldPrefix) {
    runs.push(
      new TextRun({
        text: `${boldPrefix} `,
        bold: true,
        size: 21,
        color: '16181A',
        font: 'Calibri',
      })
    );
  }
  runs.push(
    new TextRun({
      text,
      size: 21,
      color: '16181A',
      font: 'Calibri',
    })
  );
  return new Paragraph({ spacing: { after: 100 }, children: runs });
}

export async function exportToWord(
  audit: AuditCaseState,
  metrics: ComputedMetrics,
  currency: CurrencyCode,
  customRates: Partial<Record<CurrencyCode, number>>,
  exchangeRates?: ExchangeRateState
): Promise<void> {
  const industryName = getIndustryDisplayName(audit);
  const clientCompanyExport = audit.clientCompany.trim() || 'Не указано';
  const caseTitleExport = audit.caseTitle.trim() || industryName;
  const exportedAt = formatExportTimestamp();
  const tiers = getOptimizationTiers(audit);
  const rateNote = exchangeRates
    ? formatRateDisplayNote(currency, exchangeRates)
    : CURRENCIES[currency].label;
  const asIsSteps = audit.processSteps
    .filter((s) => s.phase === 'as_is')
    .sort((a, b) => a.order - b.order);
  const toBeSteps = audit.processSteps
    .filter((s) => s.phase === 'to_be')
    .sort((a, b) => a.order - b.order);

  const darkLogoBytes = await fetchAssetBytes('/assets/ibs-logo-dark.png');

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          ...(darkLogoBytes
            ? [
                new Paragraph({
                  spacing: { after: 120 },
                  children: [
                    new ImageRun({
                      type: 'png',
                      data: darkLogoBytes,
                      transformation: { width: 185, height: 68 },
                    }),
                  ],
                }),
              ]
            : []),
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { after: 60 },
            children: [
              new TextRun({
                text: 'IBS PROCESS AUDIT · АУДИТ ПОТЕРЬ И ОПТИМИЗАЦИЯ ПРОЦЕССОВ',
                bold: true,
                size: 20,
                color: '9A6F1D',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: `Аналитический отчёт об оптимизации процессов: ${caseTitleExport}`,
                bold: true,
                size: 32,
                color: '141619',
                font: 'Calibri',
              }),
            ],
          }),
          bodyParagraph(clientCompanyExport, 'Компания / Подразделение:'),
          bodyParagraph(industryName, 'Отрасль:'),
          bodyParagraph(
            `${audit.auditDate} · ID: ${audit.caseId} · Выгружено: ${exportedAt}`,
            'Дата и код отчёта:'
          ),
          bodyParagraph(
            `${metrics.statusLabel} (Индекс готовности: ${metrics.readinessIndex} / 100)`,
            'Итоговая рекомендация:'
          ),
          bodyParagraph(rateNote, 'Валюта и курс расчёта:'),

          sectionHeading('1. Управленческое резюме (Потери → Риски → План оптимизации)'),
          makeTable(
            ['Показатель', 'Значение'],
            [
              [
                'Текущие потери на рутине в месяц',
                `${formatMoneyFromKzt(metrics.currentCostPerMonthKzt, currency, customRates)} (${formatSpaceNumber(metrics.currentHoursPerMonth, 1)} ч/мес)`,
              ],
              [
                'Потенциал чистой экономии в месяц',
                `${formatMoneyFromKzt(metrics.netEffectPerMonthKzt, currency, customRates)} (${formatSpaceNumber(metrics.savedHoursPerMonth, 1)} ч/мес)`,
              ],
              ['Окупаемость оптимизации', formatPayback(metrics.paybackMonths)],
              ['Индекс готовности к автоматизации', `${metrics.readinessIndex} / 100`],
              ['ROI за 12 месяцев', formatRoiPct(metrics.roi12MonthsPct)],
            ]
          ),
          new Paragraph({ spacing: { after: 100 } }),
          bodyParagraph(audit.executiveDecision.recommendation, 'Рекомендация:'),
          bodyParagraph(audit.executiveDecision.nextStep, 'Следующий шаг:'),
          bodyParagraph(
            `${audit.executiveDecision.owner} · Срок: ${audit.executiveDecision.deadline}`,
            'Ответственный и срок:'
          ),

          sectionHeading('2. Результаты диагностики процесса'),
          makeTable(
            ['Раздел', 'Вопрос', 'Ответ'],
            audit.briefQuestions.map((q) => [
              q.block,
              q.label,
              formatBriefAnswerExport(q.value),
            ])
          ),

          sectionHeading('3. Карта потерь: Текущий процесс (As-Is) → Целевой (To-Be)'),
          bodyParagraph(
            `Длительность цикла снижается с ${metrics.totalAsIsMinutes} мин до ${metrics.totalToBeMinutes} мин (−${metrics.processDerivedAutomationPct}%). Объём операций: ${formatSpaceNumber(audit.roiInputs.volumePerMonth)} / мес.`,
            'Сводка по процессу:'
          ),
          makeTable(
            ['Контур', '№', 'Шаг процесса', 'Роль', 'Мин', 'Потери / нагрузка в мес', 'Примечание'],
            [
              ...asIsSteps.map((s, i) => {
                const loss = computeStepLoss(
                  s.minutes,
                  audit.roiInputs.volumePerMonth,
                  audit.roiInputs.hourlyRateKzt
                );
                return [
                  'As-Is (До)',
                  String(i + 1),
                  s.title,
                  s.role,
                  String(s.minutes),
                  `${formatSpaceNumber(loss.hoursPerMonth, 1)} ч · ${formatMoneyFromKzt(loss.costPerMonthKzt, currency, customRates)}`,
                  s.note,
                ];
              }),
              ...toBeSteps.map((s, i) => {
                const loss = computeStepLoss(
                  s.minutes,
                  audit.roiInputs.volumePerMonth,
                  audit.roiInputs.hourlyRateKzt
                );
                return [
                  'To-Be (После)',
                  String(i + 1),
                  s.title,
                  s.role,
                  String(s.minutes),
                  `${formatSpaceNumber(loss.hoursPerMonth, 1)} ч · ${formatMoneyFromKzt(loss.costPerMonthKzt, currency, customRates)}`,
                  s.note,
                ];
              }),
            ]
          ),

          sectionHeading('4. План оптимизации по 3 уровням и целевой контур'),
          bodyParagraph(audit.passport.pilotName, 'Программа оптимизации:'),
          bodyParagraph(audit.passport.goal, 'Целевой результат:'),
          makeTable(
            ['Уровень и статус', 'Мероприятие и цель', 'Границы применения', 'Ответственный и срок', 'Ожидаемый эффект'],
            tiers.map((t) => [
              `${t.tierLabel} (${t.recommended ? 'Рекомендовано' : 'Отложено / Не требуется'})`,
              `${t.title}. ${t.goal}`,
              t.scope,
              `${t.owner} · ${t.timeline}`,
              t.expectedEffect,
            ])
          ),
          new Paragraph({ spacing: { after: 100 } }),
          bodyParagraph(audit.passport.inScope.join('; '), 'Входит в план (In Scope):'),
          bodyParagraph(
            audit.passport.outOfScope.join('; '),
            'Нецелесообразно / Исключено (Out of Scope):'
          ),
          bodyParagraph(audit.passport.outputFormat, 'Целевой результат:'),
          bodyParagraph(audit.passport.humanInTheLoop, 'Контроль сотрудников:'),
          makeTable(
            ['Система / Интеграция', 'Класс', 'Готовность', 'Примечание'],
            audit.passport.integrations.map((intg) => [
              intg.name,
              intg.systemType,
              intg.ready ? 'Готово' : 'Требует подготовки',
              intg.notes,
            ])
          ),

          sectionHeading('5. Потери, экономия и сценарии оптимизации'),
          makeTable(
            [
              'Сценарий',
              'Снижение рутины',
              'Экономия ч/мес',
              'Чистая экономия/мес',
              'Окупаемость',
            ],
            [
              metrics.scenarios.pessimistic,
              metrics.scenarios.base,
              metrics.scenarios.optimistic,
            ].map((sc) => [
              sc.label,
              `${sc.automationPct}%`,
              `${formatSpaceNumber(sc.savedHoursPerMonth, 1)} ч`,
              formatMoneyFromKzt(sc.netEffectPerMonthKzt, currency, customRates),
              formatPayback(sc.paybackMonths),
            ])
          ),

          sectionHeading('6. Матрица рисков и допущения расчёта'),
          makeTable(
            ['Риск', 'Категория', 'В×Т = Балл', 'Мера снижения', 'Ответственный'],
            audit.risks.map((r) => {
              const score = r.probability * r.severity;
              return [
                r.title,
                r.category,
                `${r.probability}×${r.severity} = ${score} (${getRiskLevel(score).label})`,
                r.mitigation,
                r.owner,
              ];
            })
          ),
          new Paragraph({ spacing: { after: 100 } }),
          makeTable(
            ['Допущение', 'Значение', 'Обоснование'],
            audit.assumptions.map((a) => [a.label, a.value, a.comment])
          ),

          new Paragraph({
            spacing: { before: 280, after: 40 },
            border: {
              top: { style: BorderStyle.SINGLE, size: 6, color: 'E2DDD4' },
            },
            children: [
              new TextRun({
                text: 'Разработчик: ',
                size: 18,
                color: '52575C',
                font: 'Calibri',
              }),
              new ExternalHyperlink({
                link: DEV_LINK_URL,
                children: [
                  new TextRun({
                    text: DEV_LINK_TEXT,
                    bold: true,
                    underline: {},
                    size: 18,
                    color: '9A6F1D',
                    font: 'Calibri',
                  }),
                ],
              }),
              new TextRun({
                text: `   ·   Выгружено: ${exportedAt}`,
                size: 18,
                color: '52575C',
                font: 'Calibri',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerBlobDownload(blob, `${safeFilePrefix(audit)}_Report.docx`);
}

/* ============================================================================
 * 2. EXCEL (.xlsx) — «Финансовая модель потерь и экономии» с живыми формулами
 * ==========================================================================*/
export function exportToExcel(
  audit: AuditCaseState,
  metrics: ComputedMetrics,
  currency: CurrencyCode,
  customRates: Partial<Record<CurrencyCode, number>>,
  exchangeRates?: ExchangeRateState
): void {
  const wb = XLSX.utils.book_new();
  const sym = CURRENCIES[currency].symbol;
  const industryName = getIndustryDisplayName(audit);
  const clientCompanyExport = audit.clientCompany.trim() || 'Не указано';
  const caseTitleExport = audit.caseTitle.trim() || industryName;
  const exportedAt = formatExportTimestamp();
  const tiers = getOptimizationTiers(audit);
  const rateNote = exchangeRates
    ? formatRateDisplayNote(currency, exchangeRates)
    : CURRENCIES[currency].label;

  const hourly = Math.round(
    convertFromKzt(audit.roiInputs.hourlyRateKzt, currency, customRates)
  );
  const budget = Math.round(
    convertFromKzt(audit.roiInputs.pilotBudgetKzt, currency, customRates)
  );
  const support = Math.round(
    convertFromKzt(audit.roiInputs.monthlySupportCostKzt, currency, customRates)
  );

  // Sheet 1: Расчёт ROI (with live formulas!)
  const roiSheet: XLSX.WorkSheet = {
    A1: { t: 's', v: 'МОДЕЛЬ ПОТЕРЬ И ЭКОНОМИИ ОПТИМИЗАЦИИ ПРОЦЕССА' },
    C1: { t: 's', v: `Выгружено: ${exportedAt}` },
    A2: { t: 's', v: `Процесс: ${caseTitleExport} (${clientCompanyExport})` },
    C2: { t: 's', v: `Курс: ${rateNote}` },
    A3: { t: 's', v: 'Исходные параметры' },
    B3: { t: 's', v: 'Значение' },
    C3: { t: 's', v: 'Единица / Примечание' },

    A4: { t: 's', v: 'Объём операций в месяц' },
    B4: { t: 'n', v: audit.roiInputs.volumePerMonth },
    C4: { t: 's', v: 'операций/мес' },

    A5: { t: 's', v: 'Длительность 1 операции (As-Is)' },
    B5: { t: 'n', v: audit.roiInputs.minutesPerOperation },
    C5: { t: 's', v: 'мин' },

    A6: { t: 's', v: `Стоимость часа сотрудника (${sym})` },
    B6: { t: 'n', v: hourly },
    C6: { t: 's', v: `${sym}/ч` },

    A7: { t: 's', v: 'Доля сокращения рутины (%)' },
    B7: { t: 'n', v: audit.roiInputs.automationSharePct },
    C7: { t: 's', v: '%' },

    A8: { t: 's', v: `Разовые затраты на оптимизацию (${sym})` },
    B8: { t: 'n', v: budget },
    C8: { t: 's', v: sym },

    A9: { t: 's', v: `Ежемесячная поддержка и сервисы (${sym})` },
    B9: { t: 'n', v: support },
    C9: { t: 's', v: `${sym}/мес` },

    A10: { t: 's', v: 'Расчётные показатели (формулы)' },
    B10: { t: 's', v: 'Результат' },
    C10: { t: 's', v: 'Формула модели' },

    A11: { t: 's', v: 'Текущие трудозатраты на рутине (ч/мес)' },
    B11: { t: 'n', f: 'ROUND(B4*B5/60,1)' },
    C11: { t: 's', v: 'Объём * Минуты / 60' },

    A12: { t: 's', v: `Текущие потери компании (${sym}/мес)` },
    B12: { t: 'n', f: 'ROUND(B11*B6,0)' },
    C12: { t: 's', v: 'Текущие часы * Ставка часа' },

    A13: { t: 's', v: 'Сэкономленные часы (ч/мес)' },
    B13: { t: 'n', f: 'ROUND(B11*(B7/100),1)' },
    C13: { t: 's', v: 'Текущие часы * (Доля оптимизации / 100)' },

    A14: { t: 's', v: `Валовая экономия (${sym}/мес)` },
    B14: { t: 'n', f: 'ROUND(B13*B6,0)' },
    C14: { t: 's', v: 'Сэкономленные часы * Ставка часа' },

    A15: { t: 's', v: `Потенциал чистой экономии (${sym}/мес)` },
    B15: { t: 'n', f: 'ROUND(B14-B9,0)' },
    C15: { t: 's', v: 'Валовая экономия - Поддержка' },

    A16: { t: 's', v: `Годовая чистая экономия (${sym}/год)` },
    B16: { t: 'n', f: 'ROUND(B15*12,0)' },
    C16: { t: 's', v: 'Чистая экономия * 12' },

    A17: { t: 's', v: 'Срок окупаемости оптимизации (мес)' },
    B17: { t: 's', f: 'IF(B15>0,ROUND(B8/B15,1),"Не окупается")' },
    C17: { t: 's', v: 'Бюджет / Чистая экономия' },

    A18: { t: 's', v: 'ROI за 12 месяцев (%)' },
    B18: { t: 's', f: 'IF(B8>0,ROUND(((B15*12-B8)/B8)*100,1),"—")' },
    C18: { t: 's', v: '((Эффект*12 - Бюджет)/Бюджет)*100' },

    A20: { t: 's', v: 'Помесячный накопительный поток (0–12 мес)' },
    A21: { t: 's', v: 'Месяц' },
    B21: { t: 's', v: `Чистая экономия за месяц (${sym})` },
    C21: { t: 's', v: `Накопительный итог (${sym})` },
  };

  for (let m = 0; m <= 12; m++) {
    const row = 22 + m;
    roiSheet[`A${row}`] = { t: 'n', v: m };
    roiSheet[`B${row}`] =
      m === 0 ? { t: 'n', f: '-B8' } : { t: 'n', f: 'B15' };
    roiSheet[`C${row}`] =
      m === 0
        ? { t: 'n', f: `B${row}` }
        : { t: 'n', f: `C${row - 1}+B${row}` };
  }
  roiSheet['!ref'] = 'A1:C34';
  roiSheet['!cols'] = [{ wch: 46 }, { wch: 20 }, { wch: 38 }];

  // Sheet 2: Сводка и KPI (references 'Расчёт ROI' + readiness formula!)
  const summarySheet: XLSX.WorkSheet = {
    A1: { t: 's', v: 'АНАЛИТИЧЕСКИЙ ОТЧЁТ ОБ ОПТИМИЗАЦИИ ПРОЦЕССОВ — СВОДКА' },
    A3: { t: 's', v: 'Параметр диагностики' },
    B3: { t: 's', v: 'Значение' },
    A4: { t: 's', v: 'ID отчёта' },
    B4: { t: 's', v: audit.caseId },
    A5: { t: 's', v: 'Дата диагностики' },
    B5: { t: 's', v: audit.auditDate },
    A6: { t: 's', v: 'Компания / Подразделение' },
    B6: { t: 's', v: clientCompanyExport },
    A7: { t: 's', v: 'Отрасль' },
    B7: { t: 's', v: industryName },
    A8: { t: 's', v: 'Рутинный процесс' },
    B8: { t: 's', v: caseTitleExport },
    A9: { t: 's', v: 'Итоговая рекомендация' },
    B9: { t: 's', v: metrics.statusLabel },
    A10: { t: 's', v: 'Валюта и курс расчёта' },
    B10: { t: 's', v: rateNote },

    A11: { t: 's', v: 'Ключевые KPI (ссылки на модель)' },
    B11: { t: 's', v: 'Значение' },
    A12: { t: 's', v: `Текущие потери в мес. (${sym}/мес)` },
    B12: { t: 'n', f: "'Расчёт ROI'!B12" },
    A13: { t: 's', v: `Потенциал экономии в мес. (${sym}/мес)` },
    B13: { t: 'n', f: "'Расчёт ROI'!B15" },
    A14: { t: 's', v: 'Высвобождение времени (ч/мес)' },
    B14: { t: 'n', f: "'Расчёт ROI'!B13" },
    A15: { t: 's', v: 'Окупаемость оптимизации (мес)' },
    B15: { t: 'n', f: "'Расчёт ROI'!B17" },
    A16: { t: 's', v: 'ROI за 12 месяцев (%)' },
    B16: { t: 'n', f: "'Расчёт ROI'!B18" },

    A18: { t: 's', v: 'Критерии индекса готовности к автоматизации (0–5)' },
    B18: { t: 's', v: 'Балл' },
    A19: { t: 's', v: 'Объём рутины (вес 25%)' },
    B19: { t: 'n', v: audit.readinessScores.volume },
    A20: { t: 's', v: 'Неструктурированные данные (вес 20%)' },
    B20: { t: 'n', v: audit.readinessScores.unstructuredData },
    A21: { t: 's', v: 'Стандарты и регламенты (вес 20%)' },
    B21: { t: 'n', v: audit.readinessScores.dataReadiness },
    A22: { t: 's', v: 'Готовность систем к обмену данными (вес 15%)' },
    B22: { t: 'n', v: audit.readinessScores.integrations },
    A23: { t: 's', v: 'Безопасность и допустимость ошибки (вес 20%)' },
    B23: { t: 'n', v: audit.readinessScores.security },
    A24: { t: 's', v: 'ИНДЕКС ГОТОВНОСТИ К АВТОМАТИЗАЦИИ (0–100)' },
    B24: {
      t: 'n',
      f: 'ROUND((B19*25+B20*20+B21*20+B22*15+B23*20)/5,0)',
    },

    A26: { t: 's', v: 'Управленческое решение' },
    B26: { t: 's', v: audit.executiveDecision.recommendation },
    A27: { t: 's', v: 'Следующий шаг' },
    B27: { t: 's', v: audit.executiveDecision.nextStep },
    A28: { t: 's', v: 'Ответственный и срок' },
    B28: {
      t: 's',
      v: `${audit.executiveDecision.owner} (${audit.executiveDecision.deadline})`,
    },
    A30: { t: 's', v: 'Дата и время выгрузки' },
    B30: { t: 's', v: exportedAt },
    A31: { t: 's', v: 'Разработчик' },
    B31: {
      t: 's',
      v: DEV_LINK_TEXT,
      l: { Target: DEV_LINK_URL, Tooltip: 'Открыть контакт разработчика' },
    },
  };
  summarySheet['!ref'] = 'A1:B31';
  summarySheet['!cols'] = [{ wch: 46 }, { wch: 56 }];

  // Sheet 3: Карта потерь As-Is To-Be (live formulas per step!)
  const asIsSteps = audit.processSteps
    .filter((s) => s.phase === 'as_is')
    .sort((a, b) => a.order - b.order);
  const toBeSteps = audit.processSteps
    .filter((s) => s.phase === 'to_be')
    .sort((a, b) => a.order - b.order);
  const allSteps = [...asIsSteps, ...toBeSteps];

  const procRows: (string | number | { t: string; f: string })[][] = [
    [
      'Контур',
      '№',
      'Шаг процесса',
      'Роль',
      'Минуты',
      'Ручной труд (%)',
      'Потери / нагрузка (ч/мес)',
      `Стоимость шага (${sym}/мес)`,
      'Комментарий',
    ],
    ...allSteps.map((s, idx) => {
      const excelRow = idx + 2;
      return [
        s.phase === 'as_is' ? 'As-Is' : 'To-Be',
        idx + 1,
        s.title,
        s.role,
        s.minutes,
        s.manualSharePct,
        { t: 'n', f: `ROUND(E${excelRow}*'Расчёт ROI'!$B$4/60,1)` },
        { t: 'n', f: `ROUND(G${excelRow}*'Расчёт ROI'!$B$6,0)` },
        s.note,
      ];
    }),
  ];
  const lastStepRow = 1 + allSteps.length;
  procRows.push([]);
  procRows.push([
    'Итого As-Is (текущие потери)',
    '',
    '',
    '',
    { t: 'n', f: `SUMIF(A2:A${lastStepRow},"As-Is",E2:E${lastStepRow})` },
    '',
    { t: 'n', f: `SUMIF(A2:A${lastStepRow},"As-Is",G2:G${lastStepRow})` },
    { t: 'n', f: `SUMIF(A2:A${lastStepRow},"As-Is",H2:H${lastStepRow})` },
    '',
  ]);
  procRows.push([
    'Итого To-Be (после оптимизации)',
    '',
    '',
    '',
    { t: 'n', f: `SUMIF(A2:A${lastStepRow},"To-Be",E2:E${lastStepRow})` },
    '',
    { t: 'n', f: `SUMIF(A2:A${lastStepRow},"To-Be",G2:G${lastStepRow})` },
    { t: 'n', f: `SUMIF(A2:A${lastStepRow},"To-Be",H2:H${lastStepRow})` },
    '',
  ]);
  const procSheet = XLSX.utils.aoa_to_sheet(procRows);
  procSheet['!cols'] = [
    { wch: 24 },
    { wch: 6 },
    { wch: 42 },
    { wch: 22 },
    { wch: 10 },
    { wch: 14 },
    { wch: 22 },
    { wch: 22 },
    { wch: 38 },
  ];

  // Sheet 4: Диагностика, План и Риски
  const briefRiskRows: (string | number | { t: string; f: string })[][] = [
    ['БЛОК 1: ДИАГНОСТИКА ПРОЦЕССА', '', '', '', '', ''],
    ['Раздел', 'Вопрос', 'Ответ', '', '', ''],
    ...audit.briefQuestions.map((q) => [
      q.block,
      q.label,
      formatBriefAnswerExport(q.value),
      '',
      '',
      '',
    ]),
    [],
    ['БЛОК 2: ПЛАН ОПТИМИЗАЦИИ ПО 3 УРОВНЯМ', '', '', '', '', ''],
    ['Уровень', 'Статус', 'Мероприятие и цель', 'Границы применения', 'Ответственный / Срок', 'Ожидаемый эффект'],
    ...tiers.map((t) => [
      t.tierLabel,
      t.recommended ? 'Рекомендовано' : 'Отложено / Не требуется',
      `${t.title}. ${t.goal}`,
      t.scope,
      `${t.owner} · ${t.timeline}`,
      t.expectedEffect,
    ]),
    [],
  ];
  const riskHeaderRow = briefRiskRows.length + 2;
  briefRiskRows.push(['БЛОК 3: МАТРИЦА РИСКОВ 5×5', '', '', '', '', '']);
  briefRiskRows.push([
    'Риск',
    'Категория',
    'Вероятность (1-5)',
    'Тяжесть (1-5)',
    'Балл (В×Т)',
    'Мера снижения / Ответственный',
  ]);
  audit.risks.forEach((r, idx) => {
    const excelRow = riskHeaderRow + 1 + idx;
    briefRiskRows.push([
      r.title,
      r.category,
      r.probability,
      r.severity,
      { t: 'n', f: `C${excelRow}*D${excelRow}` },
      `${r.mitigation} (${r.owner})`,
    ]);
  });
  briefRiskRows.push([]);
  briefRiskRows.push(['БЛОК 4: ДОПУЩЕНИЯ МОДЕЛИ', '', '', '', '', '']);
  briefRiskRows.push(['Параметр', 'Значение', 'Обоснование', '', '', '']);
  audit.assumptions.forEach((a) => {
    briefRiskRows.push([a.label, a.value, a.comment, '', '', '']);
  });

  const briefRiskSheet = XLSX.utils.aoa_to_sheet(briefRiskRows);
  briefRiskSheet['!cols'] = [
    { wch: 36 },
    { wch: 24 },
    { wch: 36 },
    { wch: 28 },
    { wch: 24 },
    { wch: 44 },
  ];

  XLSX.utils.book_append_sheet(wb, summarySheet, 'Сводка и KPI');
  XLSX.utils.book_append_sheet(wb, roiSheet, 'Расчёт ROI');
  XLSX.utils.book_append_sheet(wb, procSheet, 'Карта потерь');
  XLSX.utils.book_append_sheet(wb, briefRiskSheet, 'Диагностика, План и Риски');

  XLSX.writeFile(wb, `${safeFilePrefix(audit)}_Model.xlsx`);
}

/* ============================================================================
 * 3. POWERPOINT (.pptx) — «Аналитический отчёт об оптимизации процессов» (7 слайдов IBS)
 * ==========================================================================*/
export async function exportToPowerPoint(
  audit: AuditCaseState,
  metrics: ComputedMetrics,
  currency: CurrencyCode,
  customRates: Partial<Record<CurrencyCode, number>>,
  exchangeRates?: ExchangeRateState
): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pptx.author = 'IBS Process Audit';
  const industryName = getIndustryDisplayName(audit);
  const clientCompanyExport = audit.clientCompany.trim() || 'Не указано';
  const caseTitleExport = audit.caseTitle.trim() || industryName;
  const exportedAt = formatExportTimestamp();
  const tiers = getOptimizationTiers(audit);
  pptx.title = `Аналитический отчёт об оптимизации процессов — ${caseTitleExport}`;

  const C_DARK = '141619';
  const C_OCHRE = 'C89B3C';
  const C_OCHRE_DARK = '9A6F1D';
  const C_PAPER = 'F6F4EF';
  const C_WHITE = 'FFFFFF';
  const C_INK = '16181A';
  const C_MUTED = '52575C';
  const C_BORDER = 'E2DDD4';
  const C_STATUS =
    metrics.status === 'green'
      ? '047857'
      : metrics.status === 'ochre'
      ? '9A6F1D'
      : 'B42318';

  const rateNote = exchangeRates
    ? formatRateDisplayNote(currency, exchangeRates)
    : CURRENCIES[currency].label;
  const asIsSteps = audit.processSteps
    .filter((s) => s.phase === 'as_is')
    .sort((a, b) => a.order - b.order);
  const toBeSteps = audit.processSteps
    .filter((s) => s.phase === 'to_be')
    .sort((a, b) => a.order - b.order);

  const [logoLightDataUrl, logoDarkDataUrl] = await Promise.all([
    fetchAssetDataUrl('/assets/ibs-logo.png'),
    fetchAssetDataUrl('/assets/ibs-logo-dark.png'),
  ]);

  const addHeader = (slide: PptxGenJS.Slide, num: string, title: string) => {
    slide.background = { color: C_PAPER };
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.333,
      h: 0.78,
      fill: { color: C_WHITE },
      line: { color: C_BORDER, width: 1 },
    });
    slide.addText(`${num}  ${title}`, {
      x: 0.6,
      y: 0.16,
      w: 7.8,
      h: 0.45,
      fontFace: 'IBM Plex Sans',
      fontSize: 18,
      bold: true,
      color: C_INK,
    });
    slide.addText(clientCompanyExport, {
      x: 8.4,
      y: 0.21,
      w: logoDarkDataUrl ? 2.85 : 4.3,
      h: 0.35,
      align: 'right',
      fontFace: 'IBM Plex Sans',
      fontSize: 10,
      color: C_MUTED,
    });
    if (logoDarkDataUrl) {
      slide.addImage({
        data: logoDarkDataUrl,
        x: 11.4,
        y: 0.12,
        w: 1.48,
        h: 0.54,
      });
    }
  };

  // SLIDE 1: Титул
  const s1 = pptx.addSlide();
  s1.background = { color: C_DARK };
  s1.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.24,
    h: 7.5,
    fill: { color: C_OCHRE },
  });
  if (logoLightDataUrl) {
    s1.addImage({
      data: logoLightDataUrl,
      x: 0.85,
      y: 0.45,
      w: 2.35,
      h: 0.88,
    });
  }
  s1.addText('IBS PROCESS AUDIT · АУДИТ ПОТЕРЬ И ОПТИМИЗАЦИЯ ПРОЦЕССОВ', {
    x: 0.85,
    y: logoLightDataUrl ? 1.45 : 0.75,
    w: 11.5,
    h: 0.35,
    fontFace: 'IBM Plex Sans',
    fontSize: 12,
    bold: true,
    color: C_OCHRE,
  });
  s1.addText('Аналитический отчёт об оптимизации процессов', {
    x: 0.85,
    y: logoLightDataUrl ? 1.85 : 1.2,
    w: 11.5,
    h: 0.55,
    fontFace: 'IBM Plex Sans',
    fontSize: 22,
    bold: true,
    color: 'D1D5DB',
  });
  s1.addText(caseTitleExport, {
    x: 0.85,
    y: logoLightDataUrl ? 2.45 : 1.85,
    w: 11.4,
    h: 1.25,
    fontFace: 'IBM Plex Sans',
    fontSize: 28,
    bold: true,
    color: C_WHITE,
  });
  s1.addText(`${clientCompanyExport}\nОтрасль: ${industryName}`, {
    x: 0.85,
    y: logoLightDataUrl ? 3.8 : 3.25,
    w: 10,
    h: 0.9,
    fontFace: 'IBM Plex Sans',
    fontSize: 15,
    color: 'D1D5DB',
  });
  s1.addShape(pptx.ShapeType.rect, {
    x: 0.85,
    y: 4.95,
    w: 6.4,
    h: 0.65,
    fill: { color: C_STATUS },
  });
  s1.addText(
    `${metrics.statusLabel}  ·  ${metrics.readinessIndex}/100`,
    {
      x: 0.95,
      y: 5.05,
      w: 6.2,
      h: 0.45,
      align: 'center',
      fontFace: 'IBM Plex Sans',
      fontSize: 12,
      bold: true,
      color: C_WHITE,
    }
  );
  s1.addText(
    `Дата аудита: ${audit.auditDate}   |   ID: ${audit.caseId}   |   Выгружено: ${exportedAt}\n${rateNote}`,
    {
      x: 0.85,
      y: 6.25,
      w: 11.6,
      h: 0.55,
      fontFace: 'IBM Plex Sans',
      fontSize: 10,
      color: '8B9299',
    }
  );
  s1.addText(
    [
      { text: 'Разработчик: ', options: { color: '8B9299' } },
      {
        text: DEV_LINK_TEXT,
        options: {
          color: C_OCHRE,
          bold: true,
          underline: { style: 'sng' },
          hyperlink: { url: DEV_LINK_URL },
        },
      },
    ],
    {
      x: 0.85,
      y: 6.88,
      w: 11.6,
      h: 0.35,
      fontFace: 'IBM Plex Sans',
      fontSize: 10,
    }
  );

  // SLIDE 2: Диагностика и контекст
  const s2 = pptx.addSlide();
  addHeader(s2, '01.', 'Диагностика процесса и ключевые потери');
  const briefHighlights = audit.briefQuestions.slice(0, 6).map((q) => {
    const ans = formatBriefAnswerExport(q.value);
    return `${q.label}\n→ ${ans}`;
  });
  s2.addShape(pptx.ShapeType.rect, {
    x: 0.6,
    y: 1.15,
    w: 12.13,
    h: 5.75,
    fill: { color: C_WHITE },
    line: { color: C_BORDER, width: 1 },
  });
  s2.addText(briefHighlights.join('\n\n'), {
    x: 0.95,
    y: 1.4,
    w: 11.4,
    h: 5.25,
    fontFace: 'IBM Plex Sans',
    fontSize: 12.5,
    color: C_INK,
    valign: 'top',
  });

  // SLIDE 3: Карта потерь As-Is -> To-Be
  const s3 = pptx.addSlide();
  addHeader(
    s3,
    '02.',
    `Карта потерь (As-Is → To-Be): ${metrics.totalAsIsMinutes} мин → ${metrics.totalToBeMinutes} мин`
  );
  s3.addShape(pptx.ShapeType.rect, {
    x: 0.6,
    y: 1.15,
    w: 5.85,
    h: 5.75,
    fill: { color: C_WHITE },
    line: { color: C_BORDER, width: 1 },
  });
  s3.addText(
    `ТЕКУЩИЕ ПОТЕРИ (As-Is · ${metrics.totalAsIsMinutes} мин · ${formatMoneyFromKzt(metrics.currentCostPerMonthKzt, currency, customRates)}/мес)`,
    {
      x: 0.85,
      y: 1.35,
      w: 5.35,
      h: 0.4,
      fontFace: 'IBM Plex Sans',
      fontSize: 11.5,
      bold: true,
      color: 'B42318',
    }
  );
  s3.addText(
    asIsSteps
      .map((st, i) => {
        const loss = computeStepLoss(
          st.minutes,
          audit.roiInputs.volumePerMonth,
          audit.roiInputs.hourlyRateKzt
        );
        return `${i + 1}. ${st.title} (${st.minutes} мин · ${formatSpaceNumber(loss.hoursPerMonth, 1)} ч/мес · ${formatMoneyFromKzt(loss.costPerMonthKzt, currency, customRates)})`;
      })
      .join('\n\n'),
    {
      x: 0.85,
      y: 1.85,
      w: 5.35,
      h: 4.8,
      fontFace: 'IBM Plex Sans',
      fontSize: 11.5,
      color: C_INK,
      valign: 'top',
    }
  );

  s3.addShape(pptx.ShapeType.rect, {
    x: 6.88,
    y: 1.15,
    w: 5.85,
    h: 5.75,
    fill: { color: C_WHITE },
    line: { color: C_OCHRE, width: 1.5 },
  });
  s3.addText(`ЦЕЛЕВОЙ ПРОЦЕСС (To-Be · ${metrics.totalToBeMinutes} мин)`, {
    x: 7.13,
    y: 1.35,
    w: 5.35,
    h: 0.4,
    fontFace: 'IBM Plex Sans',
    fontSize: 12,
    bold: true,
    color: C_OCHRE_DARK,
  });
  s3.addText(
    toBeSteps
      .map((st, i) => {
        const loss = computeStepLoss(
          st.minutes,
          audit.roiInputs.volumePerMonth,
          audit.roiInputs.hourlyRateKzt
        );
        return `${i + 1}. ${st.title} (${st.minutes} мин · ${formatSpaceNumber(loss.hoursPerMonth, 1)} ч/мес · ${st.role})`;
      })
      .join('\n\n'),
    {
      x: 7.13,
      y: 1.85,
      w: 5.35,
      h: 4.8,
      fontFace: 'IBM Plex Sans',
      fontSize: 11.5,
      color: C_INK,
      valign: 'top',
    }
  );

  // SLIDE 4: План оптимизации по 3 уровням
  const s4 = pptx.addSlide();
  addHeader(s4, '03.', `План оптимизации по 3 уровням: ${audit.passport.pilotName}`);
  tiers.slice(0, 3).forEach((t, idx) => {
    const y = 1.1 + idx * 1.95;
    s4.addShape(pptx.ShapeType.rect, {
      x: 0.6,
      y,
      w: 12.13,
      h: 1.75,
      fill: { color: C_WHITE },
      line: { color: t.recommended ? C_OCHRE : C_BORDER, width: t.recommended ? 1.5 : 1 },
    });
    s4.addText(
      `${t.tierLabel}   [${t.recommended ? 'Рекомендовано' : 'Отложено / Не требуется'}]`,
      {
        x: 0.85,
        y: y + 0.14,
        w: 11.6,
        h: 0.3,
        fontFace: 'IBM Plex Sans',
        fontSize: 11.5,
        bold: true,
        color: t.recommended ? C_OCHRE_DARK : 'B42318',
      }
    );
    s4.addText(`${t.title}\nЦель: ${t.goal}\nГраницы: ${t.scope}`, {
      x: 0.85,
      y: y + 0.48,
      w: 7.6,
      h: 1.15,
      fontFace: 'IBM Plex Sans',
      fontSize: 10.5,
      color: C_INK,
      valign: 'top',
    });
    s4.addText(
      `Ответственный: ${t.owner}\nСрок: ${t.timeline}\nЭффект: ${t.expectedEffect}`,
      {
        x: 8.65,
        y: y + 0.48,
        w: 3.85,
        h: 1.15,
        fontFace: 'IBM Plex Sans',
        fontSize: 10,
        color: C_MUTED,
        valign: 'top',
      }
    );
  });

  // SLIDE 5: Потери, экономия и сценарии
  const s5 = pptx.addSlide();
  addHeader(s5, '04.', 'Потери, экономия, окупаемость и сценарии');
  const kpiBoxes = [
    {
      title: 'ТЕКУЩИЕ ПОТЕРИ',
      val: `${formatMoneyFromKzt(metrics.currentCostPerMonthKzt, currency, customRates)}/мес`,
    },
    {
      title: 'ПОТЕНЦИАЛ ЭКОНОМИИ',
      val: `${formatMoneyFromKzt(metrics.netEffectPerMonthKzt, currency, customRates)}/мес`,
    },
    { title: 'ОКУПАЕМОСТЬ', val: formatPayback(metrics.paybackMonths) },
    { title: 'ROI ЗА 12 МЕС', val: formatRoiPct(metrics.roi12MonthsPct) },
  ];
  kpiBoxes.forEach((b, idx) => {
    const x = 0.6 + idx * 3.1;
    s5.addShape(pptx.ShapeType.rect, {
      x,
      y: 1.15,
      w: 2.9,
      h: 1.45,
      fill: { color: C_WHITE },
      line: { color: C_BORDER, width: 1 },
    });
    s5.addText(b.title, {
      x: x + 0.2,
      y: 1.3,
      w: 2.5,
      h: 0.3,
      fontFace: 'IBM Plex Sans',
      fontSize: 10,
      bold: true,
      color: C_OCHRE_DARK,
    });
    s5.addText(b.val, {
      x: x + 0.2,
      y: 1.75,
      w: 2.5,
      h: 0.5,
      fontFace: 'IBM Plex Sans',
      fontSize: 17,
      bold: true,
      color: C_INK,
    });
  });

  const scenarioTableRows: PptxGenJS.TableRow[] = [
    [
      { text: 'Сценарий', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'Снижение рутины', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'Экономия ч/мес', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'Чистая экономия/мес', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'Окупаемость', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
    ],
    ...[
      metrics.scenarios.pessimistic,
      metrics.scenarios.base,
      metrics.scenarios.optimistic,
    ].map((sc) => [
      { text: sc.label },
      { text: `${sc.automationPct}%` },
      { text: `${formatSpaceNumber(sc.savedHoursPerMonth, 1)} ч` },
      {
        text: formatMoneyFromKzt(
          sc.netEffectPerMonthKzt,
          currency,
          customRates
        ),
      },
      { text: formatPayback(sc.paybackMonths) },
    ]),
  ];
  s5.addTable(scenarioTableRows, {
    x: 0.6,
    y: 2.95,
    w: 12.13,
    colW: [2.4, 2.0, 2.3, 3.0, 2.43],
    fontFace: 'IBM Plex Sans',
    fontSize: 12,
    border: { type: 'solid', color: C_BORDER, pt: 1 },
    fill: { color: C_WHITE },
    rowH: 0.55,
  });
  s5.addText(`Валюта и курс расчёта: ${rateNote}`, {
    x: 0.6,
    y: 6.9,
    w: 12.13,
    h: 0.35,
    fontFace: 'IBM Plex Sans',
    fontSize: 10,
    color: C_MUTED,
  });

  // SLIDE 6: Готовность и Риски
  const s6 = pptx.addSlide();
  addHeader(
    s6,
    '05.',
    `Индекс готовности (${metrics.readinessIndex}/100) и ключевые риски`
  );
  const riskRows: PptxGenJS.TableRow[] = [
    [
      { text: 'Риск', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'Категория', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'В×Т', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
      { text: 'Мера снижения', options: { bold: true, fill: { color: C_DARK }, color: C_WHITE } },
    ],
    ...audit.risks.slice(0, 5).map((r) => [
      { text: r.title },
      { text: r.category },
      { text: `${r.probability * r.severity} / 25` },
      { text: r.mitigation },
    ]),
  ];
  s6.addTable(riskRows, {
    x: 0.6,
    y: 1.2,
    w: 12.13,
    colW: [3.8, 1.8, 1.2, 5.33],
    fontFace: 'IBM Plex Sans',
    fontSize: 11,
    border: { type: 'solid', color: C_BORDER, pt: 1 },
    fill: { color: C_WHITE },
    rowH: 0.72,
  });

  // SLIDE 7: Итоговое решение и план действий
  const s7 = pptx.addSlide();
  addHeader(s7, '06.', 'Итоговое решение и план действий');
  s7.addShape(pptx.ShapeType.rect, {
    x: 0.6,
    y: 1.2,
    w: 12.13,
    h: 5.3,
    fill: { color: C_WHITE },
    line: { color: C_OCHRE, width: 1.5 },
  });
  s7.addText(
    `ВЕРДИКТ АУДИТА: ${metrics.statusLabel}\n\n` +
      `Рекомендация:\n${audit.executiveDecision.recommendation}\n\n` +
      `Следующий шаг:\n${audit.executiveDecision.nextStep}\n\n` +
      `Ответственный: ${audit.executiveDecision.owner}   ·   Срок: ${audit.executiveDecision.deadline}\n\n` +
      `Ожидаемый эффект:\n${audit.executiveDecision.expectedEffect}`,
    {
      x: 1.0,
      y: 1.5,
      w: 11.3,
      h: 4.7,
      fontFace: 'IBM Plex Sans',
      fontSize: 13.5,
      color: C_INK,
      valign: 'top',
    }
  );
  s7.addText(
    [
      { text: `Выгружено: ${exportedAt}   |   Разработчик: `, options: { color: C_MUTED } },
      {
        text: DEV_LINK_TEXT,
        options: {
          color: C_OCHRE_DARK,
          bold: true,
          underline: { style: 'sng' },
          hyperlink: { url: DEV_LINK_URL },
        },
      },
    ],
    {
      x: 0.6,
      y: 6.82,
      w: 12.13,
      h: 0.35,
      fontFace: 'IBM Plex Sans',
      fontSize: 10,
    }
  );

  await pptx.writeFile({ fileName: `${safeFilePrefix(audit)}_Presentation.pptx` });
}

/* ============================================================================
 * 4. JSON Export / Import
 * ==========================================================================*/
export function exportToJson(audit: AuditCaseState): void {
  const payload = JSON.stringify(audit, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, `${safeFilePrefix(audit)}_Draft.json`);
}

export function parseImportedJson(rawText: string): AuditCaseState {
  const parsed = JSON.parse(rawText) as Partial<AuditCaseState>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !parsed.industryKey ||
    !Array.isArray(parsed.briefQuestions) ||
    !Array.isArray(parsed.processSteps) ||
    !parsed.roiInputs ||
    !parsed.readinessScores ||
    !parsed.passport
  ) {
    throw new Error('Файл не соответствует структуре черновика IBS Process Audit.');
  }
  return parsed as AuditCaseState;
}

/* ============================================================================
 * 5. PDF (.pdf) — Векторный отчёт с кириллицей и кликабельным колонтитулом
 * ==========================================================================*/
let pdfFontsLoaded = false;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function getPdfMakeInstance(): typeof pdfMakeNs {
  const mod = pdfMakeNs as unknown as { default?: typeof pdfMakeNs };
  return mod.default ?? pdfMakeNs;
}

async function ensurePdfFonts(): Promise<typeof pdfMakeNs> {
  const pdfMake = getPdfMakeInstance();
  if (pdfFontsLoaded) return pdfMake;

  const [regBuf, boldBuf] = await Promise.all([
    fetchAssetBytes('/assets/fonts/DejaVuSans.ttf'),
    fetchAssetBytes('/assets/fonts/DejaVuSans-Bold.ttf'),
  ]);

  if (!regBuf || !boldBuf) {
    throw new Error('Не удалось загрузить шрифты кириллицы для генерации PDF.');
  }

  pdfMake.addVirtualFileSystem({
    'DejaVuSans.ttf': arrayBufferToBase64(regBuf),
    'DejaVuSans-Bold.ttf': arrayBufferToBase64(boldBuf),
  });

  pdfMake.setFonts({
    DejaVuSans: {
      normal: 'DejaVuSans.ttf',
      bold: 'DejaVuSans-Bold.ttf',
      italics: 'DejaVuSans.ttf',
      bolditalics: 'DejaVuSans-Bold.ttf',
    },
  });

  pdfFontsLoaded = true;
  return pdfMake;
}

function pdfTableHeaderCell(text: string): PdfTableCell {
  return {
    text,
    bold: true,
    fontSize: 8.2,
    color: '#FFFFFF',
    fillColor: '#141619',
    margin: [5, 5, 5, 5],
  };
}

function pdfTableCell(
  text: string,
  opts?: {
    bold?: boolean;
    color?: string;
    fillColor?: string;
    alignment?: 'left' | 'right' | 'center';
  }
): PdfTableCell {
  return {
    text: text || '—',
    bold: opts?.bold ?? false,
    fontSize: 8.2,
    color: opts?.color ?? '#16181A',
    fillColor: opts?.fillColor,
    alignment: opts?.alignment ?? 'left',
    margin: [5, 4, 5, 4],
  };
}

function pdfSectionTitle(num: string, title: string): Content {
  return {
    margin: [0, 14, 0, 6],
    text: [
      { text: `${num} `, color: '#9A6F1D', bold: true, fontSize: 11.5 },
      { text: title, color: '#141619', bold: true, fontSize: 11.5 },
    ],
  };
}

export async function exportToPdf(
  audit: AuditCaseState,
  metrics: ComputedMetrics,
  currency: CurrencyCode,
  customRates: Partial<Record<CurrencyCode, number>>,
  exchangeRates?: ExchangeRateState
): Promise<void> {
  const pdfMake = await ensurePdfFonts();
  const logoLightDataUrl = await fetchAssetDataUrl('/assets/ibs-logo.png');

  const industryName = getIndustryDisplayName(audit);
  const clientCompanyExport = audit.clientCompany.trim() || 'Не указано';
  const caseTitleExport = audit.caseTitle.trim() || industryName;
  const tiers = getOptimizationTiers(audit);
  const rateNote = exchangeRates
    ? formatRateDisplayNote(currency, exchangeRates)
    : CURRENCIES[currency].label;
  const safeIndustrySlug =
    industryName
      .replace(/[^\p{L}\p{N}-]+/gu, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'Audit';
  const dateIso = new Date().toISOString().slice(0, 10);
  const fileName = `IBS_Process_Audit_${safeIndustrySlug}_${dateIso}.pdf`;

  const exportedAt = formatExportTimestamp();

  const statusHex =
    metrics.status === 'green'
      ? '#047857'
      : metrics.status === 'ochre'
      ? '#9A6F1D'
      : '#B42318';

  const asIsSteps = audit.processSteps
    .filter((s) => s.phase === 'as_is')
    .sort((a, b) => a.order - b.order);
  const toBeSteps = audit.processSteps
    .filter((s) => s.phase === 'to_be')
    .sort((a, b) => a.order - b.order);

  const sym = CURRENCIES[currency].symbol;
  const hourly = Math.round(
    convertFromKzt(audit.roiInputs.hourlyRateKzt, currency, customRates)
  );
  const budget = Math.round(
    convertFromKzt(audit.roiInputs.pilotBudgetKzt, currency, customRates)
  );
  const support = Math.round(
    convertFromKzt(audit.roiInputs.monthlySupportCostKzt, currency, customRates)
  );

  const tableLayoutClean = {
    hLineWidth: () => 0.5,
    vLineWidth: () => 0.5,
    hLineColor: () => '#E2DDD4',
    vLineColor: () => '#E2DDD4',
    paddingLeft: () => 2,
    paddingRight: () => 2,
    paddingTop: () => 1,
    paddingBottom: () => 1,
  };

  const docDef: TDocumentDefinitions = {
    pageSize: 'A4',
    pageMargins: [28, 28, 28, 42],
    defaultStyle: {
      font: 'DejaVuSans',
      fontSize: 8.8,
      color: '#16181A',
      lineHeight: 1.25,
    },
    info: {
      title: `Аналитический отчёт об оптимизации процессов — ${caseTitleExport}`,
      author: DEV_LINK_TEXT,
      subject: industryName,
    },
    footer: (currentPage: number, pageCount: number): Content => ({
      margin: [28, 8, 28, 0],
      stack: [
        {
          canvas: [
            {
              type: 'line',
              x1: 0,
              y1: 0,
              x2: 539,
              y2: 0,
              lineWidth: 0.6,
              lineColor: '#E2DDD4',
            },
          ],
        },
        {
          margin: [0, 5, 0, 0],
          columns: [
            {
              width: '*',
              fontSize: 7.8,
              color: '#52575C',
              text: [
                { text: 'Разработчик: ' },
                {
                  text: DEV_LINK_TEXT,
                  link: DEV_LINK_URL,
                  color: '#9A6F1D',
                  bold: true,
                  decoration: 'underline',
                },
              ],
            },
            {
              width: 'auto',
              fontSize: 7.8,
              color: '#52575C',
              alignment: 'right',
              text: `Выгружено: ${exportedAt}  ·  Стр. ${currentPage} из ${pageCount}`,
            },
          ],
        },
      ],
    }),
    content: [
      // Dark IBS Header Block (#141619)
      {
        table: {
          widths: ['*', 'auto'],
          body: [
            [
              {
                fillColor: '#141619',
                margin: [14, 12, 10, 12],
                stack: [
                  ...(logoLightDataUrl
                    ? [
                        {
                          image: logoLightDataUrl,
                          width: 132,
                          margin: [0, 0, 0, 8],
                        } as Content,
                      ]
                    : []),
                  {
                    text: 'IBS PROCESS AUDIT · АУДИТ ПОТЕРЬ И ОПТИМИЗАЦИЯ ПРОЦЕССОВ',
                    color: '#C89B3C',
                    bold: true,
                    fontSize: 8.2,
                    margin: [0, 0, 0, 3],
                  },
                  {
                    text: 'Аналитический отчёт об оптимизации процессов',
                    color: '#D1D5DB',
                    bold: true,
                    fontSize: 10.5,
                    margin: [0, 0, 0, 3],
                  },
                  {
                    text: caseTitleExport,
                    color: '#FFFFFF',
                    bold: true,
                    fontSize: 13,
                    margin: [0, 0, 0, 4],
                  },
                  {
                    text: `${clientCompanyExport}  ·  Отрасль: ${industryName}`,
                    color: '#D1D5DB',
                    fontSize: 8.3,
                  },
                ],
              },
              {
                fillColor: '#141619',
                margin: [8, 12, 14, 12],
                alignment: 'right',
                stack: [
                  {
                    text: `ID: ${audit.caseId}`,
                    color: '#8B9299',
                    fontSize: 8,
                    alignment: 'right',
                    margin: [0, 0, 0, 3],
                  },
                  {
                    text: `Дата диагностики: ${audit.auditDate}`,
                    color: '#D1D5DB',
                    fontSize: 8,
                    alignment: 'right',
                    margin: [0, 0, 0, 8],
                  },
                  {
                    table: {
                      body: [
                        [
                          {
                            text: `${metrics.statusLabel}\nИндекс готовности: ${metrics.readinessIndex} / 100`,
                            color: '#FFFFFF',
                            fillColor: statusHex,
                            bold: true,
                            fontSize: 8,
                            alignment: 'center',
                            margin: [8, 5, 8, 5],
                          },
                        ],
                      ],
                    },
                    layout: 'noBorders',
                  },
                ],
              },
            ],
          ],
        },
        layout: 'noBorders',
      },

      // Section 1: Краткое резюме и KPI
      pdfSectionTitle('01.', 'Обзор потерь и ключевые показатели (KPI)'),
      {
        margin: [0, 0, 0, 8],
        table: {
          widths: ['*', '*', '*', '*'],
          body: [
            [
              {
                fillColor: '#FCFBFA',
                margin: [7, 6, 7, 6],
                stack: [
                  { text: 'Текущие потери / мес', color: '#B42318', fontSize: 7.5, bold: true },
                  {
                    text: formatMoneyFromKzt(metrics.currentCostPerMonthKzt, currency, customRates),
                    color: '#B42318',
                    fontSize: 11.5,
                    bold: true,
                    margin: [0, 3, 0, 2],
                  },
                  {
                    text: `${formatSpaceNumber(metrics.currentHoursPerMonth, 1)} ч рутины в мес`,
                    color: '#52575C',
                    fontSize: 7.3,
                  },
                ],
              },
              {
                fillColor: '#FCFBFA',
                margin: [7, 6, 7, 6],
                stack: [
                  { text: 'Потенциал экономии / мес', color: '#9A6F1D', fontSize: 7.5, bold: true },
                  {
                    text: formatMoneyFromKzt(metrics.netEffectPerMonthKzt, currency, customRates),
                    color: metrics.netEffectPerMonthKzt > 0 ? '#047857' : '#B42318',
                    fontSize: 11.5,
                    bold: true,
                    margin: [0, 3, 0, 2],
                  },
                  {
                    text: `Высвобождается ${formatSpaceNumber(metrics.savedHoursPerMonth, 1)} ч/мес`,
                    color: '#52575C',
                    fontSize: 7.3,
                  },
                ],
              },
              {
                fillColor: '#FCFBFA',
                margin: [7, 6, 7, 6],
                stack: [
                  { text: 'Окупаемость оптимизации', color: '#9A6F1D', fontSize: 7.5, bold: true },
                  {
                    text: formatPayback(metrics.paybackMonths),
                    color: metrics.paybackMonths === null ? '#B42318' : '#16181A',
                    fontSize: 11.5,
                    bold: true,
                    margin: [0, 3, 0, 2],
                  },
                  {
                    text: `Бюджет: ${formatMoneyFromKzt(audit.roiInputs.pilotBudgetKzt, currency, customRates)}`,
                    color: '#52575C',
                    fontSize: 7.3,
                  },
                ],
              },
              {
                fillColor: '#FCFBFA',
                margin: [7, 6, 7, 6],
                stack: [
                  { text: 'Готовность (0–100)', color: '#9A6F1D', fontSize: 7.5, bold: true },
                  {
                    text: `${metrics.readinessIndex} / 100`,
                    color: statusHex,
                    fontSize: 12,
                    bold: true,
                    margin: [0, 3, 0, 2],
                  },
                  {
                    text: `ROI 12 мес: ${formatRoiPct(metrics.roi12MonthsPct)}`,
                    color: '#52575C',
                    fontSize: 7.3,
                  },
                ],
              },
            ],
          ],
        },
        layout: tableLayoutClean,
      },
      {
        table: {
          widths: ['*'],
          body: [
            [
              {
                fillColor: '#F6F4EF',
                margin: [8, 7, 8, 7],
                stack: [
                  {
                    text: [
                      { text: 'Рекомендация: ', bold: true, color: '#9A6F1D' },
                      { text: audit.executiveDecision.recommendation },
                    ],
                    margin: [0, 0, 0, 3],
                  },
                  {
                    text: [
                      { text: 'Следующий шаг: ', bold: true, color: '#16181A' },
                      { text: audit.executiveDecision.nextStep },
                    ],
                    margin: [0, 0, 0, 3],
                  },
                  {
                    text: `Ответственный: ${audit.executiveDecision.owner}  ·  Срок: ${audit.executiveDecision.deadline}  ·  Эффект: ${audit.executiveDecision.expectedEffect}`,
                    color: '#52575C',
                    fontSize: 8,
                    margin: [0, 0, 0, 2],
                  },
                  {
                    text: `Валюта и курс расчёта: ${rateNote}`,
                    color: '#52575C',
                    fontSize: 8,
                  },
                ],
              },
            ],
          ],
        },
        layout: tableLayoutClean,
      },

      // Section 2: Диагностика процесса
      pdfSectionTitle('02.', 'Результаты диагностики процесса'),
      {
        table: {
          headerRows: 1,
          widths: [105, 175, '*'],
          body: [
            [
              pdfTableHeaderCell('Раздел'),
              pdfTableHeaderCell('Вопрос'),
              pdfTableHeaderCell('Ответ'),
            ],
            ...audit.briefQuestions.map((q, idx) => {
              const ans = formatBriefAnswerExport(q.value);
              const bg = idx % 2 === 1 ? '#FCFBFA' : undefined;
              return [
                pdfTableCell(q.block, { color: '#52575C', fillColor: bg }),
                pdfTableCell(q.label, { bold: true, fillColor: bg }),
                pdfTableCell(ans, { fillColor: bg }),
              ];
            }),
          ],
        },
        layout: tableLayoutClean,
      },

      // Section 3: Карта потерь As-Is -> To-Be
      pdfSectionTitle('03.', 'Карта потерь (As-Is) → Целевой процесс (To-Be)'),
      {
        text: `Длительность цикла: ${metrics.totalAsIsMinutes} мин (As-Is) → ${metrics.totalToBeMinutes} мин (To-Be), сокращение на ${metrics.processDerivedAutomationPct}%. Объём: ${formatSpaceNumber(audit.roiInputs.volumePerMonth)} опер./мес.`,
        color: '#52575C',
        fontSize: 8.3,
        margin: [0, 0, 0, 6],
      },
      {
        table: {
          headerRows: 1,
          widths: [58, 20, '*', 76, 32, 46, 78],
          body: [
            [
              pdfTableHeaderCell('Контур'),
              pdfTableHeaderCell('№'),
              pdfTableHeaderCell('Шаг процесса'),
              pdfTableHeaderCell('Роль'),
              pdfTableHeaderCell('Мин'),
              pdfTableHeaderCell('ч/мес'),
              pdfTableHeaderCell('Потери / мес'),
            ],
            ...[
              ...asIsSteps.map((s, i) => ({ s, i, contour: 'As-Is (До)' })),
              ...toBeSteps.map((s, i) => ({ s, i, contour: 'To-Be (После)' })),
            ].map(({ s, i, contour }, rowIdx) => {
              const bg = rowIdx % 2 === 1 ? '#FCFBFA' : undefined;
              const isAsIs = contour.startsWith('As-Is');
              const loss = computeStepLoss(
                s.minutes,
                audit.roiInputs.volumePerMonth,
                audit.roiInputs.hourlyRateKzt
              );
              return [
                pdfTableCell(contour, {
                  bold: true,
                  color: isAsIs ? '#52575C' : '#9A6F1D',
                  fillColor: bg,
                }),
                pdfTableCell(String(i + 1), { alignment: 'center', fillColor: bg }),
                pdfTableCell(s.note ? `${s.title}\n(${s.note})` : s.title, { fillColor: bg }),
                pdfTableCell(s.role, { fillColor: bg }),
                pdfTableCell(String(s.minutes), { alignment: 'right', fillColor: bg }),
                pdfTableCell(`${formatSpaceNumber(loss.hoursPerMonth, 1)} ч`, {
                  alignment: 'right',
                  fillColor: bg,
                }),
                pdfTableCell(formatMoneyFromKzt(loss.costPerMonthKzt, currency, customRates), {
                  bold: isAsIs,
                  color: isAsIs ? '#B42318' : '#047857',
                  alignment: 'right',
                  fillColor: bg,
                }),
              ];
            }),
          ],
        },
        layout: tableLayoutClean,
      },

      // Section 4: План оптимизации по 3 уровням
      pdfSectionTitle('04.', 'План оптимизации по 3 уровням и целевой контур'),
      {
        margin: [0, 0, 0, 6],
        table: {
          headerRows: 1,
          widths: [105, '*', 92, 95],
          body: [
            [
              pdfTableHeaderCell('Уровень / Статус'),
              pdfTableHeaderCell('Мероприятие, цель и границы'),
              pdfTableHeaderCell('Ответственный / Срок'),
              pdfTableHeaderCell('Ожидаемый эффект'),
            ],
            ...tiers.map((t, idx) => {
              const bg = idx % 2 === 1 ? '#FCFBFA' : undefined;
              return [
                pdfTableCell(
                  `${t.tierLabel}\n[${t.recommended ? 'Рекомендовано' : 'Отложено'}]`,
                  {
                    bold: true,
                    color: t.recommended ? '#047857' : '#B42318',
                    fillColor: bg,
                  }
                ),
                pdfTableCell(`${t.title}\nЦель: ${t.goal}\nГраницы: ${t.scope}`, {
                  fillColor: bg,
                }),
                pdfTableCell(`${t.owner}\nСрок: ${t.timeline}`, { fillColor: bg }),
                pdfTableCell(t.expectedEffect, { fillColor: bg }),
              ];
            }),
          ],
        },
        layout: tableLayoutClean,
      },
      {
        margin: [0, 0, 0, 6],
        table: {
          widths: [130, '*'],
          body: [
            [
              pdfTableCell('Целевая программа', { bold: true, fillColor: '#F6F4EF' }),
              pdfTableCell(audit.passport.pilotName, { bold: true }),
            ],
            [
              pdfTableCell('Входит в контур (In Scope)', { bold: true, color: '#047857', fillColor: '#F6F4EF' }),
              pdfTableCell(audit.passport.inScope.map((x) => `• ${x}`).join('\n')),
            ],
            [
              pdfTableCell('Не входит (Out of Scope)', { bold: true, color: '#B42318', fillColor: '#F6F4EF' }),
              pdfTableCell(audit.passport.outOfScope.map((x) => `× ${x}`).join('\n')),
            ],
            [
              pdfTableCell('Контроль сотрудников', { bold: true, fillColor: '#F6F4EF' }),
              pdfTableCell(audit.passport.humanInTheLoop),
            ],
          ],
        },
        layout: tableLayoutClean,
      },
      {
        margin: [0, 0, 0, 6],
        table: {
          headerRows: 1,
          widths: [140, 80, 85, '*'],
          body: [
            [
              pdfTableHeaderCell('Система / Интеграция'),
              pdfTableHeaderCell('Класс'),
              pdfTableHeaderCell('Готовность'),
              pdfTableHeaderCell('Примечание'),
            ],
            ...audit.passport.integrations.map((intg, idx) => {
              const bg = idx % 2 === 1 ? '#FCFBFA' : undefined;
              return [
                pdfTableCell(intg.name, { bold: true, fillColor: bg }),
                pdfTableCell(intg.systemType, { fillColor: bg }),
                pdfTableCell(intg.ready ? 'Готово' : 'Подготовка', {
                  bold: true,
                  color: intg.ready ? '#047857' : '#9A6F1D',
                  fillColor: bg,
                }),
                pdfTableCell(intg.notes, { fillColor: bg }),
              ];
            }),
          ],
        },
        layout: tableLayoutClean,
      },

      // Section 5: Потери, экономия и сценарии
      pdfSectionTitle('05.', 'Потери, экономия, сценарии и готовность'),
      {
        text: `Применённый курс: ${rateNote}`,
        color: '#52575C',
        fontSize: 8.2,
        margin: [0, 0, 0, 5],
      },
      {
        margin: [0, 0, 0, 6],
        table: {
          headerRows: 1,
          widths: ['*', 110, '*', 110],
          body: [
            [
              pdfTableHeaderCell('Исходный параметр'),
              pdfTableHeaderCell('Значение'),
              pdfTableHeaderCell('Расчётный показатель'),
              pdfTableHeaderCell('Значение'),
            ],
            [
              pdfTableCell('Объём операций / мес'),
              pdfTableCell(formatSpaceNumber(audit.roiInputs.volumePerMonth), { alignment: 'right' }),
              pdfTableCell('Текущие потери / мес'),
              pdfTableCell(formatMoneyFromKzt(metrics.currentCostPerMonthKzt, currency, customRates), { alignment: 'right', color: '#B42318', bold: true }),
            ],
            [
              pdfTableCell('Минут на 1 операцию'),
              pdfTableCell(`${formatSpaceNumber(audit.roiInputs.minutesPerOperation, 1)} мин`, { alignment: 'right' }),
              pdfTableCell('Валовая экономия / мес'),
              pdfTableCell(formatMoneyFromKzt(metrics.grossSavingsPerMonthKzt, currency, customRates), { alignment: 'right' }),
            ],
            [
              pdfTableCell(`Ставка часа (${sym}/ч)`),
              pdfTableCell(`${formatSpaceNumber(hourly)} ${sym}`, { alignment: 'right' }),
              pdfTableCell(`Поддержка (${sym}/мес)`),
              pdfTableCell(`−${formatSpaceNumber(support)} ${sym}`, { alignment: 'right' }),
            ],
            [
              pdfTableCell(`Бюджет оптимизации (${sym})`),
              pdfTableCell(`${formatSpaceNumber(budget)} ${sym}`, { alignment: 'right' }),
              pdfTableCell('Чистая экономия / мес', { bold: true }),
              pdfTableCell(formatMoneyFromKzt(metrics.netEffectPerMonthKzt, currency, customRates), {
                bold: true,
                color: metrics.netEffectPerMonthKzt > 0 ? '#047857' : '#B42318',
                alignment: 'right',
              }),
            ],
          ],
        },
        layout: tableLayoutClean,
      },
      {
        margin: [0, 0, 0, 6],
        table: {
          headerRows: 1,
          widths: ['*', 80, 90, 110, 85, 70],
          body: [
            [
              pdfTableHeaderCell('Сценарий'),
              pdfTableHeaderCell('Снижение'),
              pdfTableHeaderCell('Экономия ч'),
              pdfTableHeaderCell('Чистая экон./мес'),
              pdfTableHeaderCell('Окупаемость'),
              pdfTableHeaderCell('ROI 12м'),
            ],
            ...[
              metrics.scenarios.pessimistic,
              metrics.scenarios.base,
              metrics.scenarios.optimistic,
            ].map((sc) => {
              const bg = sc.label === 'Базовый' ? '#F6F4EF' : undefined;
              return [
                pdfTableCell(sc.label, { bold: sc.label === 'Базовый', fillColor: bg }),
                pdfTableCell(`${sc.automationPct}%`, { alignment: 'right', fillColor: bg }),
                pdfTableCell(`${formatSpaceNumber(sc.savedHoursPerMonth, 1)} ч`, { alignment: 'right', fillColor: bg }),
                pdfTableCell(formatMoneyFromKzt(sc.netEffectPerMonthKzt, currency, customRates), {
                  bold: true,
                  color: sc.netEffectPerMonthKzt > 0 ? '#047857' : '#B42318',
                  alignment: 'right',
                  fillColor: bg,
                }),
                pdfTableCell(formatPayback(sc.paybackMonths), { alignment: 'right', fillColor: bg }),
                pdfTableCell(formatRoiPct(sc.roi12MonthsPct), { alignment: 'right', fillColor: bg }),
              ];
            }),
          ],
        },
        layout: tableLayoutClean,
      },

      // Section 6: Риски и допущения
      pdfSectionTitle('06.', 'Матрица рисков (В × Т) и допущения расчёта'),
      {
        margin: [0, 0, 0, 6],
        table: {
          headerRows: 1,
          widths: [140, 72, 64, '*', 82],
          body: [
            [
              pdfTableHeaderCell('Риск'),
              pdfTableHeaderCell('Категория'),
              pdfTableHeaderCell('В×Т = Балл'),
              pdfTableHeaderCell('Мера снижения риска'),
              pdfTableHeaderCell('Ответственный'),
            ],
            ...audit.risks.map((r, idx) => {
              const score = r.probability * r.severity;
              const lvl = getRiskLevel(score);
              const scoreColor =
                score <= 4
                  ? '#047857'
                  : score <= 9
                  ? '#9A6F1D'
                  : score <= 15
                  ? '#C2410C'
                  : '#B42318';
              const bg = idx % 2 === 1 ? '#FCFBFA' : undefined;
              return [
                pdfTableCell(r.title, { bold: true, fillColor: bg }),
                pdfTableCell(r.category, { fillColor: bg }),
                pdfTableCell(`${r.probability}×${r.severity} = ${score}\n(${lvl.label})`, {
                  bold: true,
                  color: scoreColor,
                  alignment: 'center',
                  fillColor: bg,
                }),
                pdfTableCell(r.mitigation, { fillColor: bg }),
                pdfTableCell(r.owner, { fillColor: bg }),
              ];
            }),
          ],
        },
        layout: tableLayoutClean,
      },
      {
        table: {
          headerRows: 1,
          widths: [140, 110, '*'],
          body: [
            [
              pdfTableHeaderCell('Допущение модели'),
              pdfTableHeaderCell('Значение'),
              pdfTableHeaderCell('Комментарий / Обоснование'),
            ],
            ...audit.assumptions.map((a, idx) => {
              const bg = idx % 2 === 1 ? '#FCFBFA' : undefined;
              return [
                pdfTableCell(a.label, { bold: true, fillColor: bg }),
                pdfTableCell(a.value, { bold: true, color: '#9A6F1D', fillColor: bg }),
                pdfTableCell(a.comment, { fillColor: bg }),
              ];
            }),
          ],
        },
        layout: tableLayoutClean,
      },
    ],
  };

  const blob = await pdfMake.createPdf(docDef).getBlob();
  triggerBlobDownload(blob, fileName);
}
