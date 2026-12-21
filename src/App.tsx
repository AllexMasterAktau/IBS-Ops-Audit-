import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  ChevronDown,
  ClipboardList,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Home,
  Layers,
  Menu,
  PenLine,
  Presentation,
  Printer,
  RotateCcw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { BriefTab } from './components/BriefTab';
import { ExchangeRateModal } from './components/ExchangeRateModal';
import { GuideTab } from './components/GuideTab';
import { HomeTab } from './components/HomeTab';
import { OverviewTab } from './components/OverviewTab';
import { PassportTab } from './components/PassportTab';
import { ProcessTab } from './components/ProcessTab';
import { RisksTab } from './components/RisksTab';
import { RoiTab } from './components/RoiTab';
import { StatusPill } from './components/StatusPill';
import {
  INDUSTRY_OPTIONS,
  PRESET_CASES,
  clearBriefFields,
  clonePresetCase,
  fillBriefWithDemo,
  migrateLegacyBriefCase,
} from './data/presets';
import {
  AgentPassport,
  AssumptionItem,
  AuditCaseState,
  AuditTabId,
  BriefBlock,
  CurrencyCode,
  ExchangeRateState,
  FontScaleStep,
  IndustryKey,
  ProcessStep,
  ReadinessScores,
  RiskItem,
  RoiInputs,
} from './types/audit';
import { clampRange, computeAuditMetrics } from './utils/calculations';
import {
  createDefaultExchangeRateState,
  exchangeStateToCustomRates,
  fetchOfficialExchangeRates,
} from './utils/exchangeRates';
import {
  exportToExcel,
  exportToJson,
  exportToPdf,
  exportToPowerPoint,
  exportToWord,
  parseImportedJson,
} from './utils/exports';

const STORAGE_KEY = 'ibs_presale_audit_studio_v1';

interface FontScalePreset {
  caption: string;
  body: string;
  h2: string;
  h1: string;
  hero: string;
  kpi: string;
}

const FONT_SCALE_PRESETS: Record<FontScaleStep, FontScalePreset> = {
  [-3]: { caption: '9px', body: '9px', h2: '11px', h1: '13px', hero: '18px', kpi: '20px' },
  [-2]: { caption: '9.5px', body: '10px', h2: '12px', h1: '14px', hero: '20px', kpi: '22px' },
  [-1]: { caption: '10px', body: '11px', h2: '13px', h1: '15px', hero: '22px', kpi: '24px' },
  [0]: { caption: '11px', body: '12px', h2: '14px', h1: '16px', hero: '24px', kpi: '26px' },
  [1]: { caption: '12.5px', body: '14px', h2: '16px', h1: '18px', hero: '27px', kpi: '29px' },
  [2]: { caption: '14px', body: '16px', h2: '18px', h1: '20px', hero: '30px', kpi: '32px' },
  [3]: { caption: '15.5px', body: '18px', h2: '20px', h1: '22px', hero: '34px', kpi: '36px' },
};

interface PersistedWorkspace {
  activeIndustry: IndustryKey;
  currency: CurrencyCode;
  fontScale: FontScaleStep;
  exchangeRates: ExchangeRateState;
  briefPlaceholderMigrated?: boolean;
  casesByIndustry: Partial<Record<IndustryKey, AuditCaseState>>;
}

const NAV_ITEMS: {
  id: AuditTabId;
  num: string;
  label: string;
  Icon: typeof BarChart3;
}[] = [
  { id: 'home', num: '', label: 'Главная', Icon: Home },
  { id: 'overview', num: '01.', label: 'Обзор и потери', Icon: BarChart3 },
  { id: 'brief', num: '02.', label: 'Диагностика процесса', Icon: ClipboardList },
  { id: 'process', num: '03.', label: 'Карта потерь', Icon: GitBranch },
  { id: 'passport', num: '04.', label: 'План оптимизации', Icon: Layers },
  { id: 'roi', num: '05.', label: 'Потери и экономия', Icon: Calculator },
  { id: 'risks', num: '06.', label: 'Риски и допущения', Icon: ShieldAlert },
  { id: 'guide', num: '07.', label: 'Как пользоваться', Icon: BookOpen },
];

function parseFontScaleStep(val: unknown): FontScaleStep {
  if (typeof val === 'number' && Number.isInteger(val) && val >= -3 && val <= 3) {
    return val as FontScaleStep;
  }
  if (val === '90') return -1;
  if (val === '100') return 0;
  if (val === '115') return 1;
  if (val === '130') return 2;
  return 0;
}

function formatFontStep(step: FontScaleStep): string {
  if (step > 0) return `+${step}`;
  if (step < 0) return `−${Math.abs(step)}`;
  return '0';
}

function loadInitialWorkspace(): PersistedWorkspace {
  const defaultRates = createDefaultExchangeRateState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedWorkspace> & {
        customRates?: Partial<Record<CurrencyCode, number>>;
      };
      if (parsed && parsed.activeIndustry && parsed.casesByIndustry) {
        let exchangeRates = defaultRates;
        if (
          parsed.exchangeRates &&
          typeof parsed.exchangeRates.usdToKzt === 'number' &&
          parsed.exchangeRates.usdToKzt > 0 &&
          typeof parsed.exchangeRates.usdToRub === 'number' &&
          parsed.exchangeRates.usdToRub > 0 &&
          typeof parsed.exchangeRates.rubToKzt === 'number' &&
          parsed.exchangeRates.rubToKzt > 0
        ) {
          exchangeRates = {
            ...defaultRates,
            ...parsed.exchangeRates,
            officialBaseline:
              parsed.exchangeRates.officialBaseline ??
              defaultRates.officialBaseline,
          };
        } else if (parsed.customRates) {
          const uKzt =
            parsed.customRates.USD && parsed.customRates.USD > 0
              ? Math.round((1 / parsed.customRates.USD) * 100) / 100
              : defaultRates.usdToKzt;
          const rKzt =
            parsed.customRates.RUB && parsed.customRates.RUB > 0
              ? Math.round((1 / parsed.customRates.RUB) * 100) / 100
              : defaultRates.rubToKzt;
          const uRub = Math.round((uKzt / rKzt) * 100) / 100;
          exchangeRates = {
            ...defaultRates,
            usdToKzt: uKzt,
            rubToKzt: rKzt,
            usdToRub: uRub,
            status:
              parsed.customRates.USD || parsed.customRates.RUB
                ? 'manual'
                : 'cached',
          };
        }

        let casesByIndustry = parsed.casesByIndustry;
        if (!parsed.briefPlaceholderMigrated) {
          const migrated: Partial<Record<IndustryKey, AuditCaseState>> = {};
          for (const [k, v] of Object.entries(parsed.casesByIndustry)) {
            if (v) {
              migrated[k as IndustryKey] = migrateLegacyBriefCase(v);
            }
          }
          casesByIndustry = migrated;
        } else {
          const hydrated: Partial<Record<IndustryKey, AuditCaseState>> = {};
          for (const [k, v] of Object.entries(parsed.casesByIndustry)) {
            if (!v) continue;
            const preset = PRESET_CASES[k as IndustryKey];
            const hasTiers =
              v.passport?.optimizationTiers &&
              v.passport.optimizationTiers.length > 0;
            hydrated[k as IndustryKey] =
              !hasTiers && preset?.passport?.optimizationTiers
                ? {
                    ...v,
                    passport: {
                      ...v.passport,
                      optimizationTiers: JSON.parse(
                        JSON.stringify(preset.passport.optimizationTiers)
                      ),
                    },
                  }
                : v;
          }
          casesByIndustry = hydrated;
        }

        return {
          activeIndustry: parsed.activeIndustry,
          currency: parsed.currency ?? 'KZT',
          fontScale: parseFontScaleStep(parsed.fontScale),
          exchangeRates,
          briefPlaceholderMigrated: true,
          casesByIndustry,
        };
      }
    }
  } catch {
    // Fallback to clean preset state
  }
  return {
    activeIndustry: 'b2b_sales',
    currency: 'KZT',
    fontScale: 0,
    exchangeRates: defaultRates,
    briefPlaceholderMigrated: true,
    casesByIndustry: {
      b2b_sales: clonePresetCase('b2b_sales'),
    },
  };
}

export default function App() {
  const [workspace, setWorkspace] = useState<PersistedWorkspace>(() =>
    loadInitialWorkspace()
  );
  const [activeTab, setActiveTab] = useState<AuditTabId>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [syncingRates, setSyncingRates] = useState(false);
  const [syncProcessToRoi, setSyncProcessToRoi] = useState(true);
  const [exportingFormat, setExportingFormat] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: 'ok' | 'error';
  } | null>(null);

  const exportMenuRef = useRef<HTMLDivElement>(null);
  const mobileExportBtnRef = useRef<HTMLButtonElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const activeAudit: AuditCaseState = useMemo(() => {
    const existing = workspace.casesByIndustry[workspace.activeIndustry];
    if (existing) return existing;
    return clonePresetCase(workspace.activeIndustry);
  }, [workspace]);

  const customRates = useMemo(
    () => exchangeStateToCustomRates(workspace.exchangeRates),
    [workspace.exchangeRates]
  );

  const metrics = useMemo(
    () => computeAuditMetrics(activeAudit),
    [activeAudit]
  );

  // Persist to localStorage automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore storage quota errors
    }
  }, [workspace]);

  // Apply root CSS typography variables synchronously before paint and notify AutoTextarea
  useLayoutEffect(() => {
    const preset =
      FONT_SCALE_PRESETS[workspace.fontScale] ?? FONT_SCALE_PRESETS[0];
    const root = document.documentElement;
    root.style.setProperty('--fs-caption', preset.caption);
    root.style.setProperty('--fs-body', preset.body);
    root.style.setProperty('--fs-h2', preset.h2);
    root.style.setProperty('--fs-h1', preset.h1);
    root.style.setProperty('--fs-hero', preset.hero);
    root.style.setProperty('--fs-kpi', preset.kpi);
    root.setAttribute('data-font-step', String(workspace.fontScale));
    window.dispatchEvent(
      new CustomEvent('ibs:font-scale-change', { detail: workspace.fontScale })
    );
  }, [workspace.fontScale]);

  // Close export dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(target) &&
        (!mobileExportBtnRef.current || !mobileExportBtnRef.current.contains(target))
      ) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Background official CBR/NBK exchange rate sync on initial load
  useEffect(() => {
    let cancelled = false;
    fetchOfficialExchangeRates(workspace.exchangeRates.officialBaseline).then(
      (res) => {
        if (cancelled || !res.syncedLive) return;
        setWorkspace((prev) => {
          const isManual = prev.exchangeRates.status === 'manual';
          return {
            ...prev,
            exchangeRates: isManual
              ? {
                  ...prev.exchangeRates,
                  officialBaseline: res.baseline,
                }
              : {
                  ...res.baseline,
                  status: 'synced',
                  officialBaseline: res.baseline,
                },
          };
        });
      }
    );
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-hide toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = (message: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ message, tone });
  };

  const handleSyncOfficialRates = async () => {
    setSyncingRates(true);
    try {
      const res = await fetchOfficialExchangeRates(
        workspace.exchangeRates.officialBaseline
      );
      if (res.syncedLive) {
        setWorkspace((prev) => ({
          ...prev,
          exchangeRates: {
            ...res.baseline,
            status: 'synced',
            officialBaseline: res.baseline,
          },
        }));
        showToast('Курсы валют обновлены по данным Нацбанков (КЗ / РФ)');
      } else {
        setWorkspace((prev) => ({
          ...prev,
          exchangeRates: {
            ...prev.exchangeRates.officialBaseline,
            status: 'cached',
            officialBaseline: prev.exchangeRates.officialBaseline,
          },
        }));
        showToast(
          'Серверы курсов недоступны — применён локальный кэш',
          'error'
        );
      }
    } finally {
      setSyncingRates(false);
    }
  };

  const handleApplyManualRates = (
    usdToKzt: number,
    usdToRub: number,
    rubToKzt: number
  ) => {
    const nowLabel = new Date().toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    setWorkspace((prev) => ({
      ...prev,
      exchangeRates: {
        ...prev.exchangeRates,
        usdToKzt,
        usdToRub,
        rubToKzt,
        status: 'manual',
        updatedAt: nowLabel,
      },
    }));
    showToast('Применён ручной курс валют');
  };

  const handleResetToOfficialRates = () => {
    setWorkspace((prev) => {
      const baseline = prev.exchangeRates.officialBaseline;
      const isReserve = baseline.cbrSourceLabel.includes('резервный');
      return {
        ...prev,
        exchangeRates: {
          ...baseline,
          status: isReserve ? 'cached' : 'synced',
          officialBaseline: baseline,
        },
      };
    });
    showToast('Курс сброшен к официальному значению');
  };

  const updateActiveAudit = (
    updater: (prev: AuditCaseState) => AuditCaseState
  ) => {
    setWorkspace((prev) => {
      const current =
        prev.casesByIndustry[prev.activeIndustry] ??
        clonePresetCase(prev.activeIndustry);
      const nextCase = updater(current);
      return {
        ...prev,
        casesByIndustry: {
          ...prev.casesByIndustry,
          [prev.activeIndustry]: nextCase,
        },
      };
    });
  };

  const handleSelectIndustry = (key: IndustryKey) => {
    setWorkspace((prev) => ({
      ...prev,
      activeIndustry: key,
      casesByIndustry: {
        ...prev.casesByIndustry,
        [key]: prev.casesByIndustry[key] ?? clonePresetCase(key),
      },
    }));
  };

  const handleResetCase = () => {
    const fresh = clonePresetCase(workspace.activeIndustry);
    setWorkspace((prev) => ({
      ...prev,
      casesByIndustry: {
        ...prev.casesByIndustry,
        [prev.activeIndustry]: fresh,
      },
    }));
    showToast('Текущий кейс сброшен к эталонным данным');
  };

  const handleManualSave = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
      showToast('Черновик сохранён локально в браузере');
    } catch {
      showToast('Не удалось сохранить в localStorage', 'error');
    }
  };

  // Process Step handlers with optional ROI sync
  const applyStepsUpdate = (
    stepsUpdater: (prevSteps: ProcessStep[]) => ProcessStep[]
  ) => {
    updateActiveAudit((prev) => {
      const nextSteps = stepsUpdater(prev.processSteps);
      if (!syncProcessToRoi) {
        return { ...prev, processSteps: nextSteps };
      }
      const asIsMin =
        Math.round(
          nextSteps
            .filter((s) => s.phase === 'as_is')
            .reduce((acc, s) => acc + Math.max(0, s.minutes), 0) * 10
        ) / 10;
      const toBeMin =
        Math.round(
          nextSteps
            .filter((s) => s.phase === 'to_be')
            .reduce((acc, s) => acc + Math.max(0, s.minutes), 0) * 10
        ) / 10;

      const derivedAuto =
        asIsMin > 0
          ? clampRange(
              Math.round(((asIsMin - toBeMin) / asIsMin) * 100),
              0,
              98,
              0
            )
          : prev.roiInputs.automationSharePct;

      return {
        ...prev,
        processSteps: nextSteps,
        roiInputs: {
          ...prev.roiInputs,
          minutesPerOperation: asIsMin,
          automationSharePct: derivedAuto,
        },
      };
    });
  };

  const handleExportOffice = async (
    format: 'docx' | 'xlsx' | 'pptx' | 'pdf' | 'print' | 'json'
  ) => {
    setExportMenuOpen(false);
    try {
      if (format === 'print') {
        window.print();
        return;
      }
      if (format === 'json') {
        exportToJson(activeAudit);
        showToast('Черновик выгружен в JSON');
        return;
      }
      setExportingFormat(format);
      if (format === 'docx') {
        await exportToWord(
          activeAudit,
          metrics,
          workspace.currency,
          customRates,
          workspace.exchangeRates
        );
        showToast('Сформирован документ Word (.docx)');
      } else if (format === 'xlsx') {
        exportToExcel(
          activeAudit,
          metrics,
          workspace.currency,
          customRates,
          workspace.exchangeRates
        );
        showToast('Сформирована финмодель Excel (.xlsx)');
      } else if (format === 'pptx') {
        await exportToPowerPoint(
          activeAudit,
          metrics,
          workspace.currency,
          customRates,
          workspace.exchangeRates
        );
        showToast('Сформирована презентация PowerPoint (.pptx)');
      } else if (format === 'pdf') {
        await exportToPdf(
          activeAudit,
          metrics,
          workspace.currency,
          customRates,
          workspace.exchangeRates
        );
        showToast('Сформирован отчёт PDF (.pdf)');
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Ошибка при формировании файла';
      showToast(msg, 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  const handleImportJsonFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedJson(text);
      setWorkspace((prev) => ({
        ...prev,
        activeIndustry: imported.industryKey,
        casesByIndustry: {
          ...prev.casesByIndustry,
          [imported.industryKey]: imported,
        },
      }));
      showToast(`Загружен черновик: ${imported.caseTitle.trim() || imported.caseId}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Некорректный JSON-файл';
      showToast(msg, 'error');
    }
  };

  const currentIndustryLabel =
    activeAudit.industryKey === 'custom'
      ? activeAudit.customIndustryName.trim() || 'Другая отрасль'
      : INDUSTRY_OPTIONS.find((o) => o.key === activeAudit.industryKey)
          ?.label ?? '';

  const fontStep = workspace.fontScale;
  const fontPreset = FONT_SCALE_PRESETS[fontStep] ?? FONT_SCALE_PRESETS[0];

  const renderFontScaleControl = (isMobile: boolean) => {
    const minH = isMobile ? 'min-h-[38px]' : 'min-h-[34px]';
    return (
      <div
        className="inline-flex items-center p-0.5 bg-[#E5E2DC] rounded-lg shrink-0"
        role="group"
        aria-label="Размер шрифта"
      >
        <button
          type="button"
          disabled={fontStep <= -3}
          onClick={() =>
            setWorkspace((prev) => ({
              ...prev,
              fontScale: Math.max(-3, prev.fontScale - 1) as FontScaleStep,
            }))
          }
          title={
            fontStep <= -3
              ? 'Минимальный размер шрифта (шаг −3: 9px)'
              : `Уменьшить шрифт (сейчас ${fontPreset.body}, шаг ${formatFontStep(
                  fontStep
                )})`
          }
          aria-label="Уменьшить шрифт"
          className={`${minH} min-w-[30px] px-2 py-1 text-[13px] font-semibold rounded-md transition-colors text-[#0F1113] hover:bg-white/65 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent tabular-nums`}
        >
          −
        </button>

        <button
          type="button"
          onClick={() =>
            setWorkspace((prev) => ({
              ...prev,
              fontScale: 0,
            }))
          }
          aria-pressed={fontStep === 0}
          aria-label="Сбросить размер шрифта к базовому"
          title={
            fontStep === 0
              ? 'Базовый размер шрифта (шаг 0: текст 12px · карточки 14px · секции 16px)'
              : `Сбросить к базовому размеру (сейчас шаг ${formatFontStep(
                  fontStep
                )}: текст ${fontPreset.body} · карточки ${fontPreset.h2} · секции ${fontPreset.h1})`
          }
          className={`${minH} min-w-[34px] px-2.5 py-1 text-[12px] font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums inline-flex items-center justify-center ${
            fontStep === 0
              ? 'bg-[#181A1D] text-white'
              : 'bg-white/80 text-[#0F1113] hover:bg-white'
          }`}
        >
          <span>A</span>
          {fontStep !== 0 && (
            <span className="ml-1 text-[10px] font-semibold text-[#855C12]">
              {formatFontStep(fontStep)}
            </span>
          )}
        </button>

        <button
          type="button"
          disabled={fontStep >= 3}
          onClick={() =>
            setWorkspace((prev) => ({
              ...prev,
              fontScale: Math.min(3, prev.fontScale + 1) as FontScaleStep,
            }))
          }
          title={
            fontStep >= 3
              ? 'Максимальный размер шрифта (шаг +3: 18px)'
              : `Увеличить шрифт (сейчас ${fontPreset.body}, шаг ${formatFontStep(
                  fontStep
                )})`
          }
          aria-label="Увеличить шрифт"
          className={`${minH} min-w-[30px] px-2 py-1 text-[13px] font-semibold rounded-md transition-colors text-[#0F1113] hover:bg-white/65 disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent tabular-nums`}
        >
          +
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F6F4EF] text-[#0F1113] overflow-x-clip">
      {/* Mobile & Tablet Sidebar Backdrop (< 1024px) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/45 lg:hidden no-print transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar (308px on PC, slide-over drawer < 1024px) */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-[304px] lg:w-[308px] max-w-[90vw] shrink-0 overflow-y-auto ibs-sidebar-textured text-white flex flex-col justify-between transition-transform duration-200 ease-out ${
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div>
          {/* Brand lockup (no card/border behind logo) */}
          <div className="relative pt-[18px] pb-4 px-[18px] border-b border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden absolute top-2.5 right-2.5 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-[#8B9299] hover:text-white hover:bg-white/10 transition-colors"
              aria-label="Закрыть меню"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src="/assets/ibs-logo.png"
              alt="Intelligent Business Systems"
              className="w-[205px] max-w-full h-auto block select-none"
            />
            <div className="mt-[13px]">
              <div className="text-[15px] font-semibold tracking-tight text-white leading-snug">
                IBS Process Audit
              </div>
              <div className="text-[11.5px] font-normal text-[#C89B3C] mt-0.5 leading-snug">
                Аудит потерь и оптимизация процессов
              </div>
            </div>
          </div>

          {/* Section Navigation */}
          <nav className="p-3 space-y-1" aria-label="Разделы аудита">
            {NAV_ITEMS.map(({ id, num, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-[13px] transition-colors border ${
                    isActive
                      ? 'ibs-sidebar-glass text-white font-medium'
                      : 'border-transparent text-[#C8CDD3] hover:text-white hover:bg-[#1A1D21]/65'
                  }`}
                >
                  {num ? (
                    <span className="text-[12px] font-semibold text-[#C89B3C] tabular-nums w-5 shrink-0">
                      {num}
                    </span>
                  ) : null}
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      !num ? 'text-[#C89B3C]' : 'opacity-85'
                    }`}
                  />
                  <span className="leading-snug ibs-sidebar-nav-text">{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom sidebar status & custom switch */}
        <div className="px-3.5 py-4 border-t border-white/[0.08] space-y-3">
          <div className="rounded-lg ibs-sidebar-glass border p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#C8CDD3]">
              <span>Готовность к автоматизации</span>
              <span className="font-semibold text-white tabular-nums">
                {metrics.readinessIndex} / 100
              </span>
            </div>
            <div className="h-1.5 w-full bg-[#2A2E34] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#C89B3C] transition-all duration-200"
                style={{ width: `${metrics.readinessIndex}%` }}
              />
            </div>
            <div className="text-[11px] text-[#D1D5DB] leading-snug">
              {metrics.statusLabel}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              handleSelectIndustry('custom');
              setActiveTab('brief');
              setMobileMenuOpen(false);
            }}
            className="w-full min-h-[44px] lg:min-h-[38px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border ibs-sidebar-glass text-[12px] font-medium text-white hover:bg-[#272B30]/90 transition-colors whitespace-nowrap"
          >
            <PenLine className="w-3.5 h-3.5 text-[#C89B3C] shrink-0" />
            <span>Начать свою диагностику</span>
          </button>

          <div className="pt-2 border-t border-white/[0.08] ibs-dev-credit text-[#8B9299] leading-snug whitespace-nowrap">
            Разработчик:{' '}
            <a
              href="https://t.me/AllexMaster"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#C89B3C] hover:text-[#DDB356] hover:underline transition-colors"
            >
              Intelligent Business Systems® 2026
            </a>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Header (#FFFFFF, 1px solid #E5E2DC) */}
        <header className="no-print sticky top-0 z-30 bg-white border-b border-[#E5E2DC] px-3 sm:px-5 lg:px-7 py-2.5 lg:py-3">
          <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-2.5">
            {/* Row 1: Mobile (Burger + Logo/Title + Save/Export) | Tablet & PC (Burger on tablet + Breadcrumbs + Industry) */}
            <div className="flex items-center justify-between gap-2 min-w-0 lg:flex-1">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg border border-[#D5CFC5] text-[#0F1113] hover:bg-[#F6F4EF] shrink-0"
                  aria-label="Открыть навигацию"
                >
                  <Menu className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className="lg:hidden flex items-center gap-2 min-w-0 text-left shrink-0"
                >
                  <img
                    src="/assets/ibs-logo-dark.png"
                    alt="IBS"
                    className="h-7 w-auto shrink-0 object-contain select-none"
                  />
                  <span className="md:hidden text-xs font-semibold text-[#0F1113] truncate max-w-[108px]">
                    IBS Audit
                  </span>
                </button>

                {/* Breadcrumbs (tablet & desktop) */}
                <div className="hidden md:flex flex-wrap items-center gap-1.5 text-[12px] text-[#3A4046] min-w-0 mr-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('home')}
                    className="hover:text-[#0F1113] transition-colors shrink-0"
                  >
                    Главная
                  </button>
                  <span aria-hidden="true">/</span>
                  <span className="font-medium text-[#0F1113] leading-snug">
                    {activeTab === 'home'
                      ? 'Обзор возможностей'
                      : (() => {
                          const item = NAV_ITEMS.find((n) => n.id === activeTab);
                          return item ? `${item.num} ${item.label}`.trim() : '';
                        })()}
                  </span>
                </div>

                {/* Industry Select (tablet & desktop inside header) */}
                <div className="hidden md:flex items-center min-w-0 flex-1 lg:max-w-[290px]">
                  <label className="sr-only" htmlFor="industry-select">
                    Выбор отрасли и демо-кейса
                  </label>
                  <select
                    id="industry-select"
                    value={workspace.activeIndustry}
                    onChange={(e) =>
                      handleSelectIndustry(e.target.value as IndustryKey)
                    }
                    className="w-full min-h-[38px] rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 text-[12px] font-medium text-[#0F1113] focus:outline-none focus:border-[#181A1D]"
                  >
                    {INDUSTRY_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Smartphone-only quick actions in top sticky bar */}
              <div className="flex md:hidden items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleManualSave}
                  title="Сохранить локально"
                  aria-label="Сохранить локально"
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg bg-white border border-[#D5CFC5] text-[#0F1113] hover:bg-[#F6F4EF] transition-colors shrink-0"
                >
                  <Save className="w-4 h-4 shrink-0" />
                </button>

                <button
                  ref={mobileExportBtnRef}
                  type="button"
                  onClick={() => setExportMenuOpen((v) => !v)}
                  disabled={exportingFormat !== null}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] transition-colors whitespace-nowrap disabled:opacity-60 shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-[#C89B3C] shrink-0" />
                  <span>{exportingFormat ? '...' : 'Экспорт'}</span>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>

            {/* Row 2 (Tablet & Desktop controls; on mobile Export dropdown anchors cleanly from right) */}
            <div className="relative flex flex-wrap items-center justify-end gap-2 shrink-0">
              {/* Desktop/Tablet Controls */}
              <div className="hidden md:flex flex-wrap items-center gap-2">
                {/* Currency capsule (#E5E2DC with #181A1D active chip) */}
                <div
                  className="inline-flex items-center p-0.5 bg-[#E5E2DC] rounded-lg shrink-0"
                  role="group"
                  aria-label="Выбор валюты"
                >
                  {(
                    [
                      { code: 'KZT', label: 'KZT ₸' },
                      { code: 'RUB', label: 'RUB ₽' },
                      { code: 'USD', label: 'USD $' },
                    ] as { code: CurrencyCode; label: string }[]
                  ).map(({ code, label }) => {
                    const active = workspace.currency === code;
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() =>
                          setWorkspace((prev) => ({ ...prev, currency: code }))
                        }
                        className={`min-h-[34px] px-2.5 py-1 text-[12px] font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                          active
                            ? 'bg-[#181A1D] text-white'
                            : 'text-[#3A4046] hover:text-[#0F1113]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setRateModalOpen(true)}
                  title="Синхронизация курсов Нацбанка РК / ЦБ РФ и ручная настройка"
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium bg-white border rounded-lg hover:bg-[#F6F4EF] transition-colors whitespace-nowrap shrink-0 ${
                    workspace.exchangeRates.status === 'manual'
                      ? 'border-[#855C12] text-[#0F1113]'
                      : 'border-[#D5CFC5] text-[#0F1113]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#855C12] shrink-0" />
                  <span>Актуальный курс</span>
                </button>

                {/* Font size switcher capsule [ − | A | + ] */}
                {renderFontScaleControl(false)}

                <button
                  type="button"
                  onClick={handleResetCase}
                  title="Сбросить изменения к эталону"
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium bg-white border border-[#D5CFC5] text-[#0F1113] rounded-lg hover:bg-[#F6F4EF] transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">Сбросить</span>
                </button>

                <button
                  type="button"
                  onClick={handleManualSave}
                  title="Сохранить локально"
                  className="min-h-[36px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium bg-white border border-[#D5CFC5] text-[#0F1113] rounded-lg hover:bg-[#F6F4EF] transition-colors whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">Сохранить</span>
                </button>
              </div>

              {/* Export Dropdown wrapper (shared anchor for desktop/tablet button and mobile menu) */}
              <div className="relative" ref={exportMenuRef}>
                <button
                  type="button"
                  onClick={() => setExportMenuOpen((v) => !v)}
                  disabled={exportingFormat !== null}
                  className="hidden md:inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] transition-colors whitespace-nowrap disabled:opacity-60 shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-[#C89B3C] shrink-0" />
                  <span>
                    {exportingFormat
                      ? 'Формирую...'
                      : 'Экспорт в Office'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                </button>

                {exportMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-72 max-w-[calc(100vw-24px)] rounded-[10px] border border-[#E2DDD4] bg-white py-1.5 shadow-md z-50">
                    <button
                      type="button"
                      onClick={() => handleExportOffice('docx')}
                      className="w-full min-h-[44px] px-3.5 py-2 text-left text-xs hover:bg-[#F6F4EF] flex items-center gap-2.5 text-[#0F1113]"
                    >
                      <FileText className="w-4 h-4 text-[#181A1D] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium">Word (.docx)</div>
                        <div className="text-[11px] text-[#3A4046]">
                          Аналитический отчёт об оптимизации
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportOffice('xlsx')}
                      className="w-full min-h-[44px] px-3.5 py-2 text-left text-xs hover:bg-[#F6F4EF] flex items-center gap-2.5 text-[#0F1113]"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-[#047857] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium">Excel (.xlsx)</div>
                        <div className="text-[11px] text-[#3A4046]">
                          Финмодель потерь и экономии с формулами
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportOffice('pptx')}
                      className="w-full min-h-[44px] px-3.5 py-2 text-left text-xs hover:bg-[#F6F4EF] flex items-center gap-2.5 text-[#0F1113]"
                    >
                      <Presentation className="w-4 h-4 text-[#855C12] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium">PowerPoint (.pptx)</div>
                        <div className="text-[11px] text-[#3A4046]">
                          Презентация оптимизации (7 слайдов)
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportOffice('pdf')}
                      className="w-full min-h-[44px] px-3.5 py-2 text-left text-xs hover:bg-[#F6F4EF] flex items-center gap-2.5 text-[#0F1113]"
                    >
                      <FileDown className="w-4 h-4 text-[#B42318] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium">Отчёт в PDF (.pdf)</div>
                        <div className="text-[11px] text-[#3A4046]">
                          Готовый файл с кириллицей, датой и подписью разработчика
                        </div>
                      </div>
                    </button>

                    <div className="my-1 border-t border-[#E5E2DC]" />

                    <button
                      type="button"
                      onClick={() => handleExportOffice('print')}
                      className="w-full min-h-[42px] px-3.5 py-2 text-left text-xs hover:bg-[#F6F4EF] flex items-center gap-2.5 text-[#1F2429]"
                    >
                      <Printer className="w-4 h-4 text-[#3A4046] shrink-0" />
                      <span>Печать / Сохранить PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExportOffice('json')}
                      className="w-full min-h-[42px] px-3.5 py-2 text-left text-xs hover:bg-[#F6F4EF] flex items-center gap-2.5 text-[#1F2429]"
                    >
                      <Download className="w-4 h-4 text-[#3A4046] shrink-0" />
                      <span>Экспорт черновика (.json)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setExportMenuOpen(false);
                        jsonInputRef.current?.click();
                      }}
                      className="w-full min-h-[42px] px-3.5 py-2 text-left text-xs hover:bg-[#F6F4EF] flex items-center gap-2.5 text-[#1F2429]"
                    >
                      <Upload className="w-4 h-4 text-[#3A4046] shrink-0" />
                      <span>Импорт черновика (.json)</span>
                    </button>
                  </div>
                )}

                <input
                  ref={jsonInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportJsonFile}
                  className="hidden"
                />
              </div>
            </div>
          </div>
        </header>

        {/* Smartphone-only Filter Bar (< 768px) */}
        <div className="no-print md:hidden bg-[#FCFBFA] border-b border-[#E5E2DC] px-3 py-2.5 space-y-2">
          <div className="flex items-center gap-2 min-w-0">
            <label className="sr-only" htmlFor="industry-select-mobile">
              Выбор отрасли и демо-кейса
            </label>
            <select
              id="industry-select-mobile"
              value={workspace.activeIndustry}
              onChange={(e) =>
                handleSelectIndustry(e.target.value as IndustryKey)
              }
              className="flex-1 min-w-0 min-h-[40px] rounded-lg border border-[#D5CFC5] bg-white px-3 py-1.5 font-medium text-[#0F1113] focus:outline-none focus:border-[#181A1D]"
            >
              {INDUSTRY_OPTIONS.map((opt) => (
                <option key={opt.key} value={opt.key}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleResetCase}
              title="Сбросить изменения к эталону"
              aria-label="Сбросить изменения к эталону"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg bg-white border border-[#D5CFC5] text-[#0F1113] hover:bg-[#F6F4EF] transition-colors shrink-0"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Currency capsule */}
            <div
              className="inline-flex items-center p-0.5 bg-[#E5E2DC] rounded-lg shrink-0"
              role="group"
              aria-label="Выбор валюты"
            >
              {(
                [
                  { code: 'KZT', label: 'KZT ₸' },
                  { code: 'RUB', label: 'RUB ₽' },
                  { code: 'USD', label: 'USD $' },
                ] as { code: CurrencyCode; label: string }[]
              ).map(({ code, label }) => {
                const active = workspace.currency === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() =>
                      setWorkspace((prev) => ({ ...prev, currency: code }))
                    }
                    className={`min-h-[38px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                      active
                        ? 'bg-[#181A1D] text-white'
                        : 'text-[#3A4046] hover:text-[#0F1113]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setRateModalOpen(true)}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border rounded-lg hover:bg-[#F6F4EF] transition-colors whitespace-nowrap shrink-0 ${
                workspace.exchangeRates.status === 'manual'
                  ? 'border-[#855C12] text-[#0F1113]'
                  : 'border-[#D5CFC5] text-[#0F1113]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#855C12] shrink-0" />
              <span>Актуальный курс</span>
            </button>

            {/* Font size switcher capsule [ − | A | + ] */}
            {renderFontScaleControl(true)}
          </div>
        </div>

        {/* Print-only header */}
        <div className="ibs-scale-scope hidden print-only px-2 pb-4 mb-4 border-b border-[#D5CFC5]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <img
                src="/assets/ibs-logo-dark.png"
                alt="Intelligent Business Systems"
                className="h-9 w-auto object-contain mb-2"
              />
              <div className="fs-body font-semibold text-[#855C12]">
                IBS Process Audit · Аналитический отчёт об оптимизации процессов
              </div>
              <div className="fs-h1 font-bold text-[#0F1113]">
                {activeAudit.caseTitle.trim() || currentIndustryLabel}
              </div>
              <div className="fs-body text-[#3A4046] tabular-nums">
                {activeAudit.clientCompany.trim() || 'Компания не указана'} ·{' '}
                {currentIndustryLabel} · {activeAudit.auditDate} · ID:{' '}
                {activeAudit.caseId}
              </div>
            </div>
            <StatusPill
              status={metrics.status}
              label={metrics.statusLabel}
            />
          </div>
        </div>

        {/* Workspace Viewport */}
        <main className="ibs-scale-scope flex-1 px-3 py-3 sm:px-5 sm:py-5 lg:px-7 lg:py-6 xl:px-8 xl:py-7 max-w-[1440px] w-full mx-auto min-w-0 print-container">
          {activeTab === 'home' && (
            <HomeTab
              onStartNewAudit={() => {
                handleSelectIndustry('custom');
                setActiveTab('brief');
              }}
              onOpenDemoCase={() => {
                if (workspace.activeIndustry === 'custom') {
                  handleSelectIndustry('b2b_sales');
                }
                setActiveTab('overview');
              }}
            />
          )}

          {activeTab === 'overview' && (
            <OverviewTab
              audit={activeAudit}
              metrics={metrics}
              currency={workspace.currency}
              customRates={customRates}
              onNavigateTab={setActiveTab}
              onUpdateDecision={(field, value) =>
                updateActiveAudit((prev) => ({
                  ...prev,
                  executiveDecision: {
                    ...prev.executiveDecision,
                    [field]: value,
                  },
                }))
              }
            />
          )}

          {activeTab === 'brief' && (
            <BriefTab
              audit={activeAudit}
              completionPct={metrics.briefCompletionPct}
              filledCount={metrics.briefFilledCount}
              totalCount={metrics.briefTotalCount}
              onUpdateMeta={(field, value) =>
                updateActiveAudit((prev) => ({ ...prev, [field]: value }))
              }
              onUpdateQuestion={(id, value) =>
                updateActiveAudit((prev) => ({
                  ...prev,
                  briefQuestions: prev.briefQuestions.map((q) =>
                    q.id === id ? { ...q, value } : q
                  ),
                }))
              }
              onAddQuestion={(block: BriefBlock, label: string) =>
                updateActiveAudit((prev) => ({
                  ...prev,
                  briefQuestions: [
                    ...prev.briefQuestions,
                    {
                      id: `custom_q_${Date.now()}`,
                      block,
                      label,
                      type: 'textarea',
                      value: '',
                    },
                  ],
                }))
              }
              onDeleteQuestion={(id) =>
                updateActiveAudit((prev) => ({
                  ...prev,
                  briefQuestions: prev.briefQuestions.filter((q) => q.id !== id),
                }))
              }
              onFillDemo={() => {
                updateActiveAudit(fillBriefWithDemo);
                showToast('Подставлены демо-данные для выбранной отрасли');
              }}
              onClearBrief={() => {
                updateActiveAudit(clearBriefFields);
                showToast('Поля диагностики очищены до подсказок');
              }}
            />
          )}

          {activeTab === 'process' && (
            <ProcessTab
              steps={activeAudit.processSteps}
              metrics={metrics}
              volumePerMonth={activeAudit.roiInputs.volumePerMonth}
              hourlyRateKzt={activeAudit.roiInputs.hourlyRateKzt}
              currency={workspace.currency}
              customRates={customRates}
              fontScale={workspace.fontScale}
              syncProcessToRoi={syncProcessToRoi}
              onToggleSync={setSyncProcessToRoi}
              onUpdateStep={(id, patch) =>
                applyStepsUpdate((steps) =>
                  steps.map((s) => (s.id === id ? { ...s, ...patch } : s))
                )
              }
              onAddStep={(phase) =>
                applyStepsUpdate((steps) => {
                  const phaseSteps = steps.filter((s) => s.phase === phase);
                  const maxOrder = phaseSteps.reduce(
                    (max, s) => Math.max(max, s.order),
                    0
                  );
                  const newStep: ProcessStep = {
                    id: `step_${phase}_${Date.now()}`,
                    phase,
                    order: maxOrder + 1,
                    title:
                      phase === 'as_is'
                        ? 'Новый шаг текущего процесса'
                        : 'Новый шаг после оптимизации',
                    role:
                      phase === 'as_is'
                        ? 'Специалист'
                        : 'Сервис / Автоматизация',
                    minutes: phase === 'as_is' ? 4 : 1,
                    manualSharePct: phase === 'as_is' ? 100 : 0,
                    tag: phase === 'as_is' ? 'standard' : 'ai_point',
                    note: '',
                  };
                  return [...steps, newStep];
                })
              }
              onDeleteStep={(id) =>
                applyStepsUpdate((steps) => steps.filter((s) => s.id !== id))
              }
            />
          )}

          {activeTab === 'passport' && (
            <PassportTab
              passport={activeAudit.passport}
              onChange={(nextPassport: AgentPassport) =>
                updateActiveAudit((prev) => ({ ...prev, passport: nextPassport }))
              }
            />
          )}

          {activeTab === 'roi' && (
            <RoiTab
              roiInputs={activeAudit.roiInputs}
              readinessScores={activeAudit.readinessScores}
              metrics={metrics}
              currency={workspace.currency}
              customRates={customRates}
              exchangeRates={workspace.exchangeRates}
              onOpenRateModal={() => setRateModalOpen(true)}
              onUpdateRoi={(patch: Partial<RoiInputs>) =>
                updateActiveAudit((prev) => ({
                  ...prev,
                  roiInputs: { ...prev.roiInputs, ...patch },
                }))
              }
              onUpdateReadiness={(patch: Partial<ReadinessScores>) =>
                updateActiveAudit((prev) => ({
                  ...prev,
                  readinessScores: { ...prev.readinessScores, ...patch },
                }))
              }
            />
          )}

          {activeTab === 'risks' && (
            <RisksTab
              risks={activeAudit.risks}
              assumptions={activeAudit.assumptions}
              onUpdateRisk={(id, patch) =>
                updateActiveAudit((prev) => ({
                  ...prev,
                  risks: prev.risks.map((r) =>
                    r.id === id ? { ...r, ...patch } : r
                  ),
                }))
              }
              onAddRisk={() =>
                updateActiveAudit((prev) => {
                  const newRisk: RiskItem = {
                    id: `risk_${Date.now()}`,
                    title: 'Новый риск потерь или изменений',
                    category: 'Операционные потери',
                    probability: 3,
                    severity: 3,
                    mitigation: 'Укажите меру снижения риска',
                    owner: 'Владелец процесса',
                  };
                  return { ...prev, risks: [...prev.risks, newRisk] };
                })
              }
              onDeleteRisk={(id) =>
                updateActiveAudit((prev) => ({
                  ...prev,
                  risks: prev.risks.filter((r) => r.id !== id),
                }))
              }
              onUpdateAssumption={(id, patch) =>
                updateActiveAudit((prev) => ({
                  ...prev,
                  assumptions: prev.assumptions.map((a) =>
                    a.id === id ? { ...a, ...patch } : a
                  ),
                }))
              }
              onAddAssumption={() =>
                updateActiveAudit((prev) => {
                  const newItem: AssumptionItem = {
                    id: `assump_${Date.now()}`,
                    label: 'Новое допущение',
                    value: 'Значение',
                    comment: 'Обоснование',
                  };
                  return {
                    ...prev,
                    assumptions: [...prev.assumptions, newItem],
                  };
                })
              }
              onDeleteAssumption={(id) =>
                updateActiveAudit((prev) => ({
                  ...prev,
                  assumptions: prev.assumptions.filter((a) => a.id !== id),
                }))
              }
            />
          )}

          {activeTab === 'guide' && <GuideTab onNavigateTab={setActiveTab} />}
        </main>

        {/* Bottom-right workspace attribution */}
        <footer className="px-3 sm:px-5 lg:px-7 xl:px-8 pb-4 pt-1 max-w-[1440px] w-full mx-auto flex justify-end">
          <div className="ibs-dev-credit text-[#3A4046] whitespace-nowrap">
            Разработчик:{' '}
            <a
              href="https://t.me/AllexMaster"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#855C12] hover:text-[#6B490D] hover:underline transition-colors"
            >
              Intelligent Business Systems® 2026
            </a>
          </div>
        </footer>
      </div>

      <ExchangeRateModal
        open={rateModalOpen}
        rates={workspace.exchangeRates}
        syncing={syncingRates}
        onClose={() => setRateModalOpen(false)}
        onSyncOfficial={handleSyncOfficialRates}
        onApplyManual={handleApplyManualRates}
        onResetOfficial={handleResetToOfficialRates}
      />

      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          className={`no-print fixed bottom-4 right-3 sm:bottom-5 sm:right-5 z-50 max-w-[calc(100vw-24px)] rounded-lg border px-4 py-2.5 text-xs font-medium shadow-sm ${
            toast.tone === 'ok'
              ? 'bg-[#141619] border-[#3D4248] text-white'
              : 'bg-[#B42318] border-[#B42318] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
