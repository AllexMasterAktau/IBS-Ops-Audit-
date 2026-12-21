import { useEffect, useState } from 'react';
import { RefreshCw, RotateCcw, X } from 'lucide-react';
import { ExchangeRateState } from '../types/audit';

interface ExchangeRateModalProps {
  open: boolean;
  rates: ExchangeRateState;
  syncing: boolean;
  onClose: () => void;
  onSyncOfficial: () => Promise<void>;
  onApplyManual: (usdToKzt: number, usdToRub: number, rubToKzt: number) => void;
  onResetOfficial: () => void;
}

export function ExchangeRateModal({
  open,
  rates,
  syncing,
  onClose,
  onSyncOfficial,
  onApplyManual,
  onResetOfficial,
}: ExchangeRateModalProps) {
  const [usdKztStr, setUsdKztStr] = useState(String(rates.usdToKzt));
  const [usdRubStr, setUsdRubStr] = useState(String(rates.usdToRub));
  const [rubKztStr, setRubKztStr] = useState(String(rates.rubToKzt));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setUsdKztStr(String(rates.usdToKzt));
      setUsdRubStr(String(rates.usdToRub));
      setRubKztStr(String(rates.rubToKzt));
      setError(null);
    }
  }, [open, rates]);

  if (!open) return null;

  const parsePositive = (val: string): number | null => {
    const cleaned = val.replace(',', '.').trim();
    if (!cleaned) return null;
    const num = Number(cleaned);
    if (!Number.isFinite(num) || num <= 0) return null;
    return Math.round(num * 10000) / 10000;
  };

  const handleUsdKztChange = (val: string) => {
    setUsdKztStr(val);
    setError(null);
    const uKzt = parsePositive(val);
    const uRub = parsePositive(usdRubStr);
    if (uKzt && uRub) {
      setRubKztStr((uKzt / uRub).toFixed(2));
    }
  };

  const handleUsdRubChange = (val: string) => {
    setUsdRubStr(val);
    setError(null);
    const uKzt = parsePositive(usdKztStr);
    const uRub = parsePositive(val);
    if (uKzt && uRub) {
      setRubKztStr((uKzt / uRub).toFixed(2));
    }
  };

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const uKzt = parsePositive(usdKztStr);
    const uRub = parsePositive(usdRubStr);
    const rKzt = parsePositive(rubKztStr);

    if (!uKzt || !uRub || !rKzt) {
      setError('Все три курса должны быть положительными числами больше нуля.');
      return;
    }
    onApplyManual(uKzt, uRub, rKzt);
    onClose();
  };

  const statusBadge =
    rates.status === 'synced'
      ? {
          text: 'Синхронизировано',
          cls: 'bg-[#047857]/10 text-[#047857] border-[#047857]/30',
        }
      : rates.status === 'manual'
      ? {
          text: 'Вручную',
          cls: 'bg-[#855C12]/12 text-[#855C12] border-[#855C12]/35',
        }
      : {
          text: `Из кэша (${rates.updatedAt})`,
          cls: 'bg-[#855C12]/10 text-[#855C12] border-[#855C12]/30',
        };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exchange-modal-title"
      onClick={onClose}
    >
      <div
        className="ibs-scale-scope w-full max-w-[calc(100vw-24px)] sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-[10px] border border-[#E2DDD4] bg-white p-4 sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E5E2DC] pb-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="exchange-modal-title"
                className="text-base font-semibold text-[#0F1113]"
              >
                Актуальный курс валют
              </h2>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusBadge.cls}`}
              >
                {statusBadge.text}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#3A4046] tabular-nums">
              Обновлено: {rates.updatedAt}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-[#3A4046] hover:text-[#0F1113] rounded-lg hover:bg-[#F6F4EF] shrink-0"
            aria-label="Закрыть окно курсов"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Official Sources */}
        <div className="rounded-lg border border-[#E2DDD4] bg-[#FCFBFA] p-3 text-xs space-y-1">
          <div className="flex justify-between gap-2">
            <span className="text-[#3A4046]">Источник RUB (ЦБ РФ):</span>
            <span className="font-medium text-[#0F1113] text-right">
              {rates.cbrSourceLabel}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[#3A4046]">Источник KZT (РК):</span>
            <span className="font-medium text-[#0F1113] text-right">
              {rates.nbkSourceLabel}
            </span>
          </div>
        </div>

        {/* 3 Editable Rate Fields */}
        <form onSubmit={handleApply} className="space-y-3">
          <div className="space-y-3">
            <label className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3 text-sm">
              <span className="font-medium text-[#0F1113] whitespace-nowrap">
                1 USD =
              </span>
              <div className="flex items-center gap-2 w-full sm:flex-1 sm:max-w-[240px]">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={usdKztStr}
                  onChange={(e) => handleUsdKztChange(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 text-sm font-semibold text-[#0F1113] tabular-nums focus:outline-none focus:border-[#181A1D]"
                />
                <span className="text-xs text-[#3A4046] font-medium w-14 shrink-0">
                  ₸ (KZT)
                </span>
              </div>
            </label>

            <label className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3 text-sm">
              <span className="font-medium text-[#0F1113] whitespace-nowrap">
                1 USD =
              </span>
              <div className="flex items-center gap-2 w-full sm:flex-1 sm:max-w-[240px]">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={usdRubStr}
                  onChange={(e) => handleUsdRubChange(e.target.value)}
                  className="w-full min-h-[40px] rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 text-sm font-semibold text-[#0F1113] tabular-nums focus:outline-none focus:border-[#181A1D]"
                />
                <span className="text-xs text-[#3A4046] font-medium w-14 shrink-0">
                  ₽ (RUB)
                </span>
              </div>
            </label>

            <label className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-3 text-sm">
              <span className="font-medium text-[#0F1113] whitespace-nowrap">
                1 RUB =
              </span>
              <div className="flex items-center gap-2 w-full sm:flex-1 sm:max-w-[240px]">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={rubKztStr}
                  onChange={(e) => {
                    setRubKztStr(e.target.value);
                    setError(null);
                  }}
                  className="w-full min-h-[40px] rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 text-sm font-semibold text-[#0F1113] tabular-nums focus:outline-none focus:border-[#181A1D]"
                />
                <span className="text-xs text-[#3A4046] font-medium w-14 shrink-0">
                  ₸ (KZT)
                </span>
              </div>
            </label>
          </div>

          {error && (
            <div className="rounded-md bg-[#B42318]/10 border border-[#B42318]/30 px-3 py-2 text-xs text-[#B42318]">
              {error}
            </div>
          )}

          <div className="pt-3 border-t border-[#E5E2DC] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
            <button
              type="button"
              onClick={() => void onSyncOfficial()}
              disabled={syncing}
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#D5CFC5] text-[#0F1113] rounded-lg hover:bg-[#F6F4EF] transition-colors disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#855C12] ${
                  syncing ? 'animate-spin' : ''
                }`}
              />
              <span>
                {syncing ? 'Загрузка...' : 'Обновить с Нацбанков (КЗ / РФ)'}
              </span>
            </button>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:ml-auto">
              <button
                type="button"
                onClick={onResetOfficial}
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#D5CFC5] text-[#0F1113] rounded-lg hover:bg-[#F6F4EF] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Сбросить к официальному</span>
              </button>

              <button
                type="submit"
                className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-3.5 py-2 text-xs font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] transition-colors"
              >
                Применить ручной курс
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
