import { useState } from 'react';
import {
  Bot,
  Check,
  ClipboardList,
  Plus,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import {
  AgentPassport,
  IntegrationItem,
  OptimizationRecommendation,
  OptimizationTierType,
  SuccessCriterion,
} from '../types/audit';
import { AutoTextarea } from './AutoTextarea';

interface PassportTabProps {
  passport: AgentPassport;
  onChange: (next: AgentPassport) => void;
}

export const DEFAULT_OPTIMIZATION_TIERS: OptimizationRecommendation[] = [
  {
    id: 'tier_1',
    tier: 'org_rules',
    tierLabel: 'Уровень 1. Организационные меры и регламент',
    recommended: true,
    title: 'Стандартизация входных данных и единый регламент обработки',
    goal: 'Устранить потери на уточнениях и разночтениях за счёт единого шаблона заявки и правил маршрутизации.',
    scope: 'Внедрение чек-листа приёмки, единых справочников и матрицы ответственности внутри подразделения.',
    owner: 'Руководитель подразделения',
    timeline: '1–2 недели',
    expectedEffect: 'Снижение возвратов и переделок на 20–30% без затрат на разработку.',
  },
  {
    id: 'tier_2',
    tier: 'simple_auto',
    tierLabel: 'Уровень 2. Простая автоматизация, шаблоны и интеграции',
    recommended: true,
    title: 'Автоперенос реквизитов, шаблоны и обмен данными между системами',
    goal: 'Убрать ручное копирование между почтой, мессенджерами, таблицами и учётной системой (1С/CRM).',
    scope: 'Настройка готовых вебхуков, форм, автоподстановки прайсов и шаблонов документов по жёстким правилам.',
    owner: 'Внутренний ИТ-специалист / администратор систем',
    timeline: '2–3 недели',
    expectedEffect: 'Сокращение ручного ввода на 25–40% при минимальной стоимости поддержки.',
  },
  {
    id: 'tier_3',
    tier: 'targeted_ai',
    tierLabel: 'Уровень 3. Точечный ИИ-помощник (только где оправдано)',
    recommended: true,
    title: 'Распознавание неструктурированных текстов, PDF и подготовка черновиков',
    goal: 'Снять нагрузку с сотрудников на разборе произвольных писем, фото и таблиц с обязательной проверкой человеком.',
    scope: 'Только этапы с высоким потоком неструктурированных данных; финальное подтверждение остаётся за сотрудником.',
    owner: 'Руководитель проекта автоматизации',
    timeline: '4–6 недель',
    expectedEffect: 'Дополнительное сокращение трудоёмкости до целевого уровня To-Be при окупаемости в пределах горизонта.',
  },
];

const TIER_ICONS: Record<OptimizationTierType, typeof ClipboardList> = {
  org_rules: ClipboardList,
  simple_auto: Sliders,
  targeted_ai: Bot,
};

export function PassportTab({ passport, onChange }: PassportTabProps) {
  const [newInScope, setNewInScope] = useState('');
  const [newOutScope, setNewOutScope] = useState('');
  const [newInputFormat, setNewInputFormat] = useState('');

  const tiers =
    passport.optimizationTiers && passport.optimizationTiers.length > 0
      ? passport.optimizationTiers
      : DEFAULT_OPTIMIZATION_TIERS;

  const updateField = <K extends keyof AgentPassport>(
    key: K,
    val: AgentPassport[K]
  ) => {
    onChange({ ...passport, [key]: val });
  };

  const updateTier = (
    id: string,
    patch: Partial<OptimizationRecommendation>
  ) => {
    const nextTiers = tiers.map((t) => (t.id === id ? { ...t, ...patch } : t));
    updateField('optimizationTiers', nextTiers);
  };

  const addListItem = (
    key: 'inScope' | 'outOfScope' | 'inputFormats',
    value: string,
    clear: () => void
  ) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    updateField(key, [...passport[key], trimmed]);
    clear();
  };

  const removeListItem = (
    key: 'inScope' | 'outOfScope' | 'inputFormats',
    idx: number
  ) => {
    updateField(
      key,
      passport[key].filter((_, i) => i !== idx)
    );
  };

  const updateIntegration = (id: string, patch: Partial<IntegrationItem>) => {
    updateField(
      'integrations',
      passport.integrations.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      )
    );
  };

  const addIntegration = () => {
    const next: IntegrationItem = {
      id: `int_${Date.now()}`,
      name: 'Новая система',
      systemType: 'API / CRM',
      ready: false,
      notes: 'Уточнить доступность API',
    };
    updateField('integrations', [...passport.integrations, next]);
  };

  const removeIntegration = (id: string) => {
    updateField(
      'integrations',
      passport.integrations.filter((i) => i.id !== id)
    );
  };

  const updateCriterion = (id: string, patch: Partial<SuccessCriterion>) => {
    updateField(
      'successCriteria',
      passport.successCriteria.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const addCriterion = () => {
    const next: SuccessCriterion = {
      id: `sc_${Date.now()}`,
      metric: 'Новый показатель эффекта',
      target: '≥ 90%',
      verificationMethod: 'Замер по итогам внедрения',
    };
    updateField('successCriteria', [...passport.successCriteria, next]);
  };

  const removeCriterion = (id: string) => {
    updateField(
      'successCriteria',
      passport.successCriteria.filter((c) => c.id !== id)
    );
  };

  const readyIntegrationsCount = passport.integrations.filter((i) => i.ready).length;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="fs-h1 font-semibold text-[#0F1113] tracking-tight">
            04. План оптимизации
          </h1>
          <p className="text-xs text-[#3A4046] mt-1">
            Рекомендации по трём уровням: регламент, простая автоматизация и точечный ИИ (только где оправдано)
          </p>
        </div>
        <div className="text-xs text-[#3A4046] bg-white border border-[#E2DDD4] rounded-[10px] px-3.5 py-2 tabular-nums">
          Готовность интеграций:{' '}
          <strong className="text-[#0F1113]">
            {readyIntegrationsCount} / {passport.integrations.length}
          </strong>
        </div>
      </div>

      {/* 3-Level Optimization Plan */}
      <div className="space-y-4">
        {tiers.map((tier) => {
          const TierIcon = TIER_ICONS[tier.tier];
          return (
            <section
              key={tier.id}
              className={`border rounded-[10px] p-4 sm:p-5 space-y-3.5 print-break-inside-avoid ${
                tier.recommended
                  ? 'bg-white border-[#E2DDD4]'
                  : 'bg-[#FCFBFA] border-[#D5CFC5]'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-[#E5E2DC] pb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <TierIcon className="w-4 h-4 text-[#855C12] shrink-0" />
                  <span className="text-xs font-semibold text-[#855C12]">
                    {tier.tierLabel}
                  </span>
                </div>

                <label className="no-print inline-flex items-center gap-2 text-xs cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={tier.recommended}
                    onChange={(e) =>
                      updateTier(tier.id, { recommended: e.target.checked })
                    }
                    className="accent-[#181A1D] w-4 h-4 rounded"
                  />
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      tier.recommended
                        ? 'bg-[#047857]/10 text-[#047857] border-[#047857]/30'
                        : 'bg-[#E5E2DC] text-[#3A4046] border-[#D5CFC5]'
                    }`}
                  >
                    {tier.recommended ? 'Включено в план' : 'Не требуется / Отложено'}
                  </span>
                </label>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                <label className="block lg:col-span-2 min-w-0">
                  <span className="block text-xs font-medium text-[#3A4046] mb-1">
                    Мера / инициатива
                  </span>
                  <AutoTextarea
                    value={tier.title}
                    onChange={(e) => updateTier(tier.id, { title: e.target.value })}
                    className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-sm font-medium text-[#0F1113] focus:outline-none focus:border-[#181A1D]"
                  />
                </label>

                <label className="block min-w-0">
                  <span className="block text-xs font-medium text-[#3A4046] mb-1">
                    Цель
                  </span>
                  <AutoTextarea
                    minRows={2}
                    value={tier.goal}
                    onChange={(e) => updateTier(tier.id, { goal: e.target.value })}
                    className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-xs text-[#1F2429] focus:outline-none focus:border-[#181A1D]"
                  />
                </label>

                <label className="block min-w-0">
                  <span className="block text-xs font-medium text-[#3A4046] mb-1">
                    Границы применения
                  </span>
                  <AutoTextarea
                    minRows={2}
                    value={tier.scope}
                    onChange={(e) => updateTier(tier.id, { scope: e.target.value })}
                    className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-xs text-[#1F2429] focus:outline-none focus:border-[#181A1D]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block min-w-0">
                  <span className="block text-xs font-medium text-[#3A4046] mb-1">
                    Ответственный
                  </span>
                  <AutoTextarea
                    value={tier.owner}
                    onChange={(e) => updateTier(tier.id, { owner: e.target.value })}
                    className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 text-xs text-[#1F2429] focus:outline-none focus:border-[#181A1D]"
                  />
                </label>
                <label className="block min-w-0">
                  <span className="block text-xs font-medium text-[#3A4046] mb-1">
                    Ориентир по сроку
                  </span>
                  <AutoTextarea
                    value={tier.timeline}
                    onChange={(e) => updateTier(tier.id, { timeline: e.target.value })}
                    className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 text-xs text-[#0F1113] tabular-nums focus:outline-none focus:border-[#181A1D]"
                  />
                </label>
                <label className="block min-w-0">
                  <span className="block text-xs font-medium text-[#3A4046] mb-1">
                    Ожидаемый эффект
                  </span>
                  <AutoTextarea
                    value={tier.expectedEffect}
                    onChange={(e) =>
                      updateTier(tier.id, { expectedEffect: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 text-xs font-semibold text-[#047857] focus:outline-none focus:border-[#181A1D]"
                  />
                </label>
              </div>
            </section>
          );
        })}
      </div>

      {/* Name & Goal of Target Solution */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-4">
        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-[#855C12] mb-1.5">
            Целевое решение оптимизации (итоговый контур)
          </span>
          <AutoTextarea
            value={passport.pilotName}
            onChange={(e) => updateField('pilotName', e.target.value)}
            className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-sm font-medium text-[#0F1113] focus:outline-none focus:border-[#181A1D]"
          />
        </label>

        <label className="block min-w-0">
          <span className="block text-xs font-semibold text-[#855C12] mb-1.5">
            Ключевая цель оптимизации процесса
          </span>
          <AutoTextarea
            minRows={2}
            value={passport.goal}
            onChange={(e) => updateField('goal', e.target.value)}
            className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-sm text-[#1F2429] focus:outline-none focus:border-[#181A1D]"
          />
        </label>
      </div>

      {/* In Scope / Out of Scope */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* In Scope */}
        <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-2.5">
            <h2 className="text-sm font-semibold text-[#047857] flex items-center gap-1.5">
              <Check className="w-4 h-4 shrink-0" />
              <span>Что автоматизируется (In Scope)</span>
            </h2>
            <span className="text-xs text-[#3A4046] tabular-nums">
              {passport.inScope.length}
            </span>
          </div>

          <ul className="space-y-2">
            {passport.inScope.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start justify-between gap-2 text-xs text-[#1F2429] bg-[#FCFBFA] border border-[#EFECE5] rounded-md px-3 py-2"
              >
                <span className="leading-relaxed">{item}</span>
                <button
                  type="button"
                  onClick={() => removeListItem('inScope', idx)}
                  className="no-print min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center text-[#3A4046] hover:text-[#B42318] shrink-0"
                  title="Удалить пункт"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>

          <div className="no-print flex flex-col sm:flex-row flex-wrap gap-2 pt-1">
            <input
              type="text"
              value={newInScope}
              onChange={(e) => setNewInScope(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addListItem('inScope', newInScope, () => setNewInScope(''));
                }
              }}
              placeholder="Добавить операцию в контур оптимизации..."
              className="flex-1 min-w-0 sm:min-w-[180px] min-h-[40px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 text-xs text-[#1F2429] placeholder:text-[#646B73]/85"
            />
            <button
              type="button"
              onClick={() =>
                addListItem('inScope', newInScope, () => setNewInScope(''))
              }
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-3 py-1.5 bg-[#181A1D] text-white text-xs font-medium rounded-lg hover:bg-[#2B2F35] whitespace-nowrap"
            >
              Добавить
            </button>
          </div>
        </div>

        {/* Out of Scope */}
        <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-2.5">
            <h2 className="text-sm font-semibold text-[#B42318] flex items-center gap-1.5">
              <X className="w-4 h-4 shrink-0" />
              <span>Что остаётся под контролем людей (Out of Scope)</span>
            </h2>
            <span className="text-xs text-[#3A4046] tabular-nums">
              {passport.outOfScope.length}
            </span>
          </div>

          <ul className="space-y-2">
            {passport.outOfScope.map((item, idx) => (
              <li
                key={idx}
                className="flex items-start justify-between gap-2 text-xs text-[#1F2429] bg-[#FCFBFA] border border-[#EFECE5] rounded-md px-3 py-2"
              >
                <span className="leading-relaxed">{item}</span>
                <button
                  type="button"
                  onClick={() => removeListItem('outOfScope', idx)}
                  className="no-print min-w-[34px] min-h-[34px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center text-[#3A4046] hover:text-[#B42318] shrink-0"
                  title="Удалить ограничение"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>

          <div className="no-print flex flex-col sm:flex-row flex-wrap gap-2 pt-1">
            <input
              type="text"
              value={newOutScope}
              onChange={(e) => setNewOutScope(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addListItem('outOfScope', newOutScope, () => setNewOutScope(''));
                }
              }}
              placeholder="Добавить ограничение контура..."
              className="flex-1 min-w-0 sm:min-w-[180px] min-h-[40px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 text-xs text-[#1F2429] placeholder:text-[#646B73]/85"
            />
            <button
              type="button"
              onClick={() =>
                addListItem('outOfScope', newOutScope, () => setNewOutScope(''))
              }
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-3 py-1.5 bg-[#181A1D] text-white text-xs font-medium rounded-lg hover:bg-[#2B2F35] whitespace-nowrap"
            >
              Добавить
            </button>
          </div>
        </div>
      </div>

      {/* Input formats, Output format, Human-in-the-loop */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-4">
        <div>
          <span className="block text-xs font-semibold text-[#855C12] mb-2">
            Входные данные и поддерживаемые форматы
          </span>
          <div className="flex flex-wrap gap-2 mb-2.5">
            {passport.inputFormats.map((fmt, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 max-w-full rounded-md border border-[#D5CFC5] bg-[#F6F4EF] px-2.5 py-1 text-xs text-[#1F2429]"
              >
                <span className="break-words whitespace-normal">{fmt}</span>
                <button
                  type="button"
                  onClick={() => removeListItem('inputFormats', idx)}
                  className="no-print text-[#3A4046] hover:text-[#B42318] shrink-0"
                  aria-label={`Удалить формат ${fmt}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="no-print flex flex-col sm:flex-row flex-wrap gap-2 max-w-md">
            <input
              type="text"
              value={newInputFormat}
              onChange={(e) => setNewInputFormat(e.target.value)}
              placeholder="Добавить формат (например: Голосовые OGG)..."
              className="flex-1 min-w-0 sm:min-w-[180px] min-h-[40px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-1.5 text-xs text-[#1F2429] placeholder:text-[#646B73]/85"
            />
            <button
              type="button"
              onClick={() =>
                addListItem('inputFormats', newInputFormat, () =>
                  setNewInputFormat('')
                )
              }
              className="w-full sm:w-auto min-h-[42px] sm:min-h-0 px-3 py-1.5 bg-white border border-[#D5CFC5] text-xs font-medium text-[#0F1113] rounded-lg hover:bg-[#F6F4EF] whitespace-nowrap"
            >
              + Формат
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-[#E5E2DC]">
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-[#855C12] mb-1.5">
              Ожидаемый результат на выходе
            </span>
            <AutoTextarea
              minRows={2}
              value={passport.outputFormat}
              onChange={(e) => updateField('outputFormat', e.target.value)}
              className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-xs text-[#1F2429] focus:outline-none focus:border-[#181A1D]"
            />
          </label>
          <label className="block min-w-0">
            <span className="block text-xs font-semibold text-[#855C12] mb-1.5">
              Роль сотрудника и точка контроля (Human-in-the-loop)
            </span>
            <AutoTextarea
              minRows={2}
              value={passport.humanInTheLoop}
              onChange={(e) => updateField('humanInTheLoop', e.target.value)}
              className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-xs text-[#1F2429] focus:outline-none focus:border-[#181A1D]"
            />
          </label>
        </div>
      </div>

      {/* Integrations checklist */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DC] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F1113]">
              Системы компании и готовность интеграций
            </h2>
            <p className="text-xs text-[#3A4046]">
              Отметьте учётные системы, к которым уже есть доступ по API, экспорту или вебхукам
            </p>
          </div>
          <button
            type="button"
            onClick={addIntegration}
            className="no-print w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Добавить систему</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E2DC] text-[#3A4046]">
                <th className="py-2 pr-3 font-medium">Готово</th>
                <th className="py-2 pr-3 font-medium min-w-[160px]">Система</th>
                <th className="py-2 pr-3 font-medium min-w-[120px]">Класс</th>
                <th className="py-2 pr-3 font-medium min-w-[240px]">Техническое примечание</th>
                <th className="py-2 w-8 no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {passport.integrations.map((item) => (
                <tr key={item.id} className="align-top hover:bg-[#FCFBFA]">
                  <td className="py-2.5 pr-3">
                    <input
                      type="checkbox"
                      checked={item.ready}
                      onChange={(e) =>
                        updateIntegration(item.id, { ready: e.target.checked })
                      }
                      aria-label={`Готовность интеграции ${item.name}`}
                      className="accent-[#047857] w-4 h-4 cursor-pointer"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <AutoTextarea
                      value={item.name}
                      onChange={(e) =>
                        updateIntegration(item.id, { name: e.target.value })
                      }
                      className="w-full min-w-[160px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 font-medium text-[#0F1113]"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <AutoTextarea
                      value={item.systemType}
                      onChange={(e) =>
                        updateIntegration(item.id, { systemType: e.target.value })
                      }
                      className="w-full min-w-[120px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 text-[#1F2429]"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <AutoTextarea
                      value={item.notes}
                      onChange={(e) =>
                        updateIntegration(item.id, { notes: e.target.value })
                      }
                      className="w-full min-w-[240px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 text-[#1F2429]"
                    />
                  </td>
                  <td className="py-2 text-right no-print">
                    <button
                      type="button"
                      onClick={() => removeIntegration(item.id)}
                      className="text-[#3A4046] hover:text-[#B42318]"
                      title="Удалить систему"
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

      {/* Success criteria */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E2DC] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F1113]">
              Целевые метрики результата оптимизации
            </h2>
            <p className="text-xs text-[#3A4046]">
              Контрольные показатели для оценки успешности внедрённых улучшений
            </p>
          </div>
          <button
            type="button"
            onClick={addCriterion}
            className="no-print w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-[#D5CFC5] text-[#0F1113] rounded-lg hover:bg-[#F6F4EF] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Добавить метрику</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5E2DC] text-[#3A4046]">
                <th className="py-2 pr-3 font-medium min-w-[210px]">Метрика</th>
                <th className="py-2 pr-3 font-medium min-w-[160px]">Целевое значение</th>
                <th className="py-2 pr-3 font-medium min-w-[200px]">Способ проверки</th>
                <th className="py-2 w-8 no-print"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {passport.successCriteria.map((c) => (
                <tr key={c.id} className="align-top hover:bg-[#FCFBFA]">
                  <td className="py-2 pr-3">
                    <AutoTextarea
                      value={c.metric}
                      onChange={(e) =>
                        updateCriterion(c.id, { metric: e.target.value })
                      }
                      className="w-full min-w-[210px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 font-medium text-[#0F1113]"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <AutoTextarea
                      value={c.target}
                      onChange={(e) =>
                        updateCriterion(c.id, { target: e.target.value })
                      }
                      className="w-full min-w-[160px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 font-semibold text-[#047857] tabular-nums"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <AutoTextarea
                      value={c.verificationMethod}
                      onChange={(e) =>
                        updateCriterion(c.id, {
                          verificationMethod: e.target.value,
                        })
                      }
                      className="w-full min-w-[200px] rounded border border-transparent hover:border-[#D5CFC5] focus:border-[#181A1D] focus:outline-none bg-transparent px-1.5 py-1 text-[#1F2429]"
                    />
                  </td>
                  <td className="py-2 text-right no-print">
                    <button
                      type="button"
                      onClick={() => removeCriterion(c.id)}
                      className="text-[#3A4046] hover:text-[#B42318]"
                      title="Удалить метрику"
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
