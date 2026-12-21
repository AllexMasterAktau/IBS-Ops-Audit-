import { Plus, Trash2 } from 'lucide-react';
import { AssumptionItem, RiskCategory, RiskItem } from '../types/audit';
import { getRiskLevel } from '../utils/calculations';
import { AutoTextarea } from './AutoTextarea';

interface RisksTabProps {
  risks: RiskItem[];
  assumptions: AssumptionItem[];
  onUpdateRisk: (id: string, patch: Partial<RiskItem>) => void;
  onAddRisk: () => void;
  onDeleteRisk: (id: string) => void;
  onUpdateAssumption: (id: string, patch: Partial<AssumptionItem>) => void;
  onAddAssumption: () => void;
  onDeleteAssumption: (id: string) => void;
}

const CATEGORIES: RiskCategory[] = [
  'Операционные потери',
  'Риски изменений',
  'Данные',
  'Галлюцинации',
  'Интеграция',
  'Персонал',
  'Комплаенс',
];

function getCellTone(score: number): string {
  if (score <= 4) return 'bg-[#047857]/12 text-[#047857] border-[#047857]/25';
  if (score <= 9) return 'bg-[#C89B3C]/18 text-[#855C12] border-[#C89B3C]/40';
  if (score <= 15) return 'bg-[#C2410C]/15 text-[#C2410C] border-[#C2410C]/30';
  return 'bg-[#B42318]/15 text-[#B42318] border-[#B42318]/35';
}

export function RisksTab({
  risks,
  assumptions,
  onUpdateRisk,
  onAddRisk,
  onDeleteRisk,
  onUpdateAssumption,
  onAddAssumption,
  onDeleteAssumption,
}: RisksTabProps) {
  // Count risks per (prob, sev) cell for 5x5 HIRA matrix
  const countAt = (p: number, s: number) =>
    risks.filter((r) => r.probability === p && r.severity === s).length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="fs-h1 font-semibold text-[#0F1113] tracking-tight">
            06. Риски и допущения
          </h1>
          <p className="text-xs text-[#3A4046] mt-1">
            Операционные риски текущих потерь, риски изменений, матрица Вероятность × Тяжесть (1–25) и допущения расчёта
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded border bg-[#047857]/12 text-[#047857] border-[#047857]/25">
            1–4 Низкий
          </span>
          <span className="px-2.5 py-1 rounded border bg-[#C89B3C]/18 text-[#855C12] border-[#C89B3C]/40">
            5–9 Средний
          </span>
          <span className="px-2.5 py-1 rounded border bg-[#C2410C]/15 text-[#C2410C] border-[#C2410C]/30">
            10–15 Высокий
          </span>
          <span className="px-2.5 py-1 rounded border bg-[#B42318]/15 text-[#B42318] border-[#B42318]/35">
            16–25 Критический
          </span>
        </div>
      </div>

      {/* 5x5 Matrix + Legend */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 print-break-inside-avoid">
        <h2 className="text-sm font-semibold text-[#855C12] mb-3">
          Тепловая матрица рисков 5×5 (количество рисков в ячейках)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-xs tabular-nums">
            <thead>
              <tr>
                <th className="p-2 text-left text-[#3A4046] font-medium">
                  Вероятность \ Тяжесть
                </th>
                {[1, 2, 3, 4, 5].map((sev) => (
                  <th
                    key={sev}
                    className="p-2 text-center font-medium text-[#3A4046] min-w-[68px]"
                  >
                    Т = {sev}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[5, 4, 3, 2, 1].map((prob) => (
                <tr key={prob}>
                  <td className="p-2 font-medium text-[#3A4046] whitespace-nowrap">
                    В = {prob}
                  </td>
                  {[1, 2, 3, 4, 5].map((sev) => {
                    const score = prob * sev;
                    const cnt = countAt(prob, sev);
                    return (
                      <td key={sev} className="p-1">
                        <div
                          className={`rounded-md border px-2 py-2 text-center ${getCellTone(
                            score
                          )}`}
                        >
                          <div className="fs-caption font-medium">{score}</div>
                          <div className="fs-h2 font-semibold">
                            {cnt > 0 ? `${cnt} шт.` : '—'}
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Risk Register Table */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DC] pb-3">
          <h2 className="text-sm font-semibold text-[#0F1113]">
            Реестр операционных рисков и рисков изменений
          </h2>
          <button
            type="button"
            onClick={onAddRisk}
            className="no-print w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Добавить риск</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E2DC] text-[#3A4046]">
                <th className="py-2 pr-3 font-medium min-w-[220px]">Риск</th>
                <th className="py-2 pr-3 font-medium min-w-[165px]">Категория</th>
                <th className="py-2 pr-3 font-medium text-center min-w-[70px]">В (1–5)</th>
                <th className="py-2 pr-3 font-medium text-center min-w-[70px]">Т (1–5)</th>
                <th className="py-2 pr-3 font-medium text-center min-w-[115px]">Балл</th>
                <th className="py-2 pr-3 font-medium min-w-[240px]">Мера снижения риска</th>
                <th className="py-2 pr-3 font-medium min-w-[180px]">Ответственный</th>
                <th className="py-2 w-8 no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {risks.map((risk) => {
                const score = risk.probability * risk.severity;
                const lvl = getRiskLevel(score);
                return (
                  <tr key={risk.id} className="align-top hover:bg-[#FCFBFA]">
                    <td className="py-2.5 pr-3">
                      <AutoTextarea
                        value={risk.title}
                        onChange={(e) =>
                          onUpdateRisk(risk.id, { title: e.target.value })
                        }
                        aria-label="Описание риска"
                        className="w-full min-w-[220px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 font-medium text-[#0F1113]"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <select
                        value={risk.category}
                        onChange={(e) =>
                          onUpdateRisk(risk.id, {
                            category: e.target.value as RiskCategory,
                          })
                        }
                        className="rounded border border-[#D5CFC5] bg-white px-2 py-1 text-xs text-[#1F2429]"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 pr-3 text-center">
                      <select
                        value={risk.probability}
                        onChange={(e) =>
                          onUpdateRisk(risk.id, {
                            probability: Number(e.target.value),
                          })
                        }
                        className="rounded border border-[#D5CFC5] bg-white px-2 py-1 text-xs text-[#1F2429] tabular-nums"
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 pr-3 text-center">
                      <select
                        value={risk.severity}
                        onChange={(e) =>
                          onUpdateRisk(risk.id, {
                            severity: Number(e.target.value),
                          })
                        }
                        className="rounded border border-[#D5CFC5] bg-white px-2 py-1 text-xs text-[#1F2429] tabular-nums"
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 pr-3 text-center">
                      <span
                        className={`inline-block rounded border px-2 py-1 font-semibold tabular-nums whitespace-nowrap ${getCellTone(
                          score
                        )}`}
                      >
                        {score} · {lvl.label}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <AutoTextarea
                        value={risk.mitigation}
                        onChange={(e) =>
                          onUpdateRisk(risk.id, { mitigation: e.target.value })
                        }
                        aria-label="Мера снижения риска"
                        className="w-full min-w-[240px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 text-[#1F2429]"
                      />
                    </td>
                    <td className="py-2.5 pr-3">
                      <AutoTextarea
                        value={risk.owner}
                        onChange={(e) =>
                          onUpdateRisk(risk.id, { owner: e.target.value })
                        }
                        aria-label="Ответственный за риск"
                        className="w-full min-w-[180px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 text-[#0F1113]"
                      />
                    </td>
                    <td className="py-2.5 text-right no-print">
                      <button
                        type="button"
                        onClick={() => onDeleteRisk(risk.id)}
                        className="text-[#3A4046] hover:text-[#B42318]"
                        title="Удалить риск"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Explicit Assumptions */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-3 print-break-inside-avoid">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DC] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F1113]">
              Явный список допущений расчёта
            </h2>
            <p className="text-xs text-[#3A4046]">
              Все предпосылки, принятые в финансовой модели, доступны для проверки и правки
            </p>
          </div>
          <button
            type="button"
            onClick={onAddAssumption}
            className="no-print w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#D5CFC5] text-[#0F1113] rounded-lg hover:bg-[#F6F4EF] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Добавить допущение</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E2DC] text-[#3A4046]">
                <th className="py-2 pr-3 font-medium min-w-[200px]">Параметр / Допущение</th>
                <th className="py-2 pr-3 font-medium min-w-[160px]">Принятое значение</th>
                <th className="py-2 pr-3 font-medium min-w-[250px]">Обоснование</th>
                <th className="py-2 w-8 no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {assumptions.map((item) => (
                <tr key={item.id} className="align-top hover:bg-[#FCFBFA]">
                  <td className="py-2 pr-3">
                    <AutoTextarea
                      value={item.label}
                      onChange={(e) =>
                        onUpdateAssumption(item.id, { label: e.target.value })
                      }
                      aria-label="Параметр допущения"
                      className="w-full min-w-[200px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 font-medium text-[#0F1113]"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <AutoTextarea
                      value={item.value}
                      onChange={(e) =>
                        onUpdateAssumption(item.id, { value: e.target.value })
                      }
                      aria-label="Принятое значение"
                      className="w-full min-w-[160px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 font-semibold text-[#855C12] tabular-nums"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <AutoTextarea
                      value={item.comment}
                      onChange={(e) =>
                        onUpdateAssumption(item.id, { comment: e.target.value })
                      }
                      aria-label="Обоснование"
                      className="w-full min-w-[240px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 text-[#1F2429]"
                    />
                  </td>
                  <td className="py-2 text-right no-print">
                    <button
                      type="button"
                      onClick={() => onDeleteAssumption(item.id)}
                      className="text-[#3A4046] hover:text-[#B42318]"
                      title="Удалить допущение"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
