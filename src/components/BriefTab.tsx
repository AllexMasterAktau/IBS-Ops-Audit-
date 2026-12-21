import { useState } from 'react';
import { ClipboardCheck, Eraser, Plus, Trash2 } from 'lucide-react';
import { getBriefMetaPlaceholders } from '../data/presets';
import { AuditCaseState, BriefBlock, BriefQuestion } from '../types/audit';
import { AutoTextarea } from './AutoTextarea';

interface BriefTabProps {
  audit: AuditCaseState;
  completionPct: number;
  filledCount: number;
  totalCount: number;
  onUpdateMeta: (
    field: 'clientCompany' | 'caseTitle' | 'auditDate' | 'customIndustryName',
    value: string
  ) => void;
  onUpdateQuestion: (id: string, value: string | string[]) => void;
  onAddQuestion: (block: BriefBlock, label: string) => void;
  onDeleteQuestion: (id: string) => void;
  onFillDemo: () => void;
  onClearBrief: () => void;
}

const BLOCKS: BriefBlock[] = [
  'Контекст и объём',
  'Текущий процесс и боли',
  'Данные и ИТ-ландшафт',
  'Безопасность и ограничения',
];

export function BriefTab({
  audit,
  completionPct,
  filledCount,
  totalCount,
  onUpdateMeta,
  onUpdateQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onFillDemo,
  onClearBrief,
}: BriefTabProps) {
  const [activeBlock, setActiveBlock] = useState<BriefBlock | 'Все'>('Все');
  const [newQuestionBlock, setNewQuestionBlock] =
    useState<BriefBlock>('Контекст и объём');
  const [newQuestionLabel, setNewQuestionLabel] = useState('');

  const metaPlaceholders = getBriefMetaPlaceholders(audit.industryKey);

  const visibleBlocks =
    activeBlock === 'Все' ? BLOCKS : BLOCKS.filter((b) => b === activeBlock);

  const toggleCheckboxOption = (q: BriefQuestion, option: string) => {
    const current = Array.isArray(q.value) ? q.value : [];
    const next = current.includes(option)
      ? current.filter((item) => item !== option)
      : [...current, option];
    onUpdateQuestion(q.id, next);
  };

  const handleAddCustomQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newQuestionLabel.trim();
    if (!trimmed) return;
    onAddQuestion(newQuestionBlock, trimmed);
    setNewQuestionLabel('');
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-[#16181A] tracking-tight">
            02. Диагностика процесса
          </h1>
          <p className="text-xs text-[#52575C] mt-1">
            Анкета о рутинных операциях, узких местах, ошибках, системах и данных (сохраняется локально)
          </p>
        </div>

        {/* Quick actions + Completion progress */}
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onFillDemo}
              title="Заполнить поля диагностики реалистичным примером для выбранной отрасли"
              className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#D5CFC5] text-[#16181A] rounded-lg hover:bg-[#FCFBFA] transition-colors whitespace-nowrap"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-[#9A6F1D] shrink-0" />
              <span>Подставить пример</span>
            </button>
            <button
              type="button"
              onClick={onClearBrief}
              title="Очистить все введённые ответы и вернуть подсказки"
              className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-[#D5CFC5] text-[#16181A] rounded-lg hover:bg-[#FCFBFA] transition-colors whitespace-nowrap"
            >
              <Eraser className="w-3.5 h-3.5 text-[#52575C] shrink-0" />
              <span>Очистить поля</span>
            </button>
          </div>

          <div className="bg-white border border-[#E2DDD4] rounded-[10px] px-4 py-2.5 sm:min-w-[230px]">
            <div className="flex items-center justify-between gap-3 text-xs mb-1.5 tabular-nums">
              <span className="text-[#52575C]">Заполненность диагностики</span>
              <span className="font-semibold text-[#16181A]">
                {filledCount} / {totalCount} ({completionPct}%)
              </span>
            </div>
            <div className="h-2 w-full bg-[#E5E2DC] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#C89B3C] transition-all duration-200"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Case metadata card */}
      <div className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-[#9A6F1D] mb-3">
          Профиль диагностируемого процесса
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
          <label className="block min-w-0">
            <span className="block text-xs font-medium text-[#52575C] mb-1">
              Компания / Подразделение
            </span>
            <AutoTextarea
              value={audit.clientCompany}
              placeholder={metaPlaceholders.clientCompany}
              onChange={(e) => onUpdateMeta('clientCompany', e.target.value)}
              className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-base sm:text-sm text-[#16181A] placeholder:text-[#52575C]/55 placeholder:italic placeholder:font-normal focus:outline-none focus:border-[#181A1D]"
            />
          </label>
          <label className="block min-w-0">
            <span className="block text-xs font-medium text-[#52575C] mb-1">
              Название рутинного процесса
            </span>
            <AutoTextarea
              value={audit.caseTitle}
              placeholder={metaPlaceholders.caseTitle}
              onChange={(e) => onUpdateMeta('caseTitle', e.target.value)}
              className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-base sm:text-sm text-[#16181A] placeholder:text-[#52575C]/55 placeholder:italic placeholder:font-normal focus:outline-none focus:border-[#181A1D]"
            />
          </label>
          <label className="block min-w-0">
            <span className="block text-xs font-medium text-[#52575C] mb-1">
              Дата диагностики
            </span>
            <input
              type="date"
              value={audit.auditDate}
              onChange={(e) => onUpdateMeta('auditDate', e.target.value)}
              className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-base sm:text-sm text-[#16181A] tabular-nums focus:outline-none focus:border-[#181A1D]"
            />
          </label>
        </div>

        {audit.industryKey === 'custom' && (
          <div className="mt-4 pt-4 border-t border-[#E5E2DC]">
            <label className="block max-w-md min-w-0">
              <span className="block text-xs font-medium text-[#52575C] mb-1">
                Название вашей отрасли
              </span>
              <AutoTextarea
                value={audit.customIndustryName}
                onChange={(e) => onUpdateMeta('customIndustryName', e.target.value)}
                placeholder={metaPlaceholders.customIndustryName}
                className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-base sm:text-sm text-[#16181A] placeholder:text-[#52575C]/55 placeholder:italic placeholder:font-normal focus:outline-none focus:border-[#181A1D]"
              />
            </label>
          </div>
        )}
      </div>

      {/* Block filter */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#E5E2DC] rounded-lg w-full sm:w-fit max-w-full no-print">
        {(['Все', ...BLOCKS] as const).map((block) => (
          <button
            key={block}
            type="button"
            onClick={() => setActiveBlock(block)}
            className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors text-left leading-snug ${
              activeBlock === block
                ? 'bg-[#181A1D] text-white'
                : 'text-[#52575C] hover:text-[#16181A]'
            }`}
          >
            {block}
          </button>
        ))}
      </div>

      {/* Questionnaire blocks */}
      <div className="space-y-4 sm:space-y-5">
        {visibleBlocks.map((blockName) => {
          const questions = audit.briefQuestions.filter(
            (q) => q.block === blockName
          );
          if (questions.length === 0) return null;

          return (
            <section
              key={blockName}
              className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-4 print-break-inside-avoid"
            >
              <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-3">
                <h2 className="text-sm font-semibold text-[#9A6F1D]">{blockName}</h2>
                <span className="text-xs text-[#52575C] tabular-nums">
                  Вопросов: {questions.length}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5">
                {questions.map((q, idx) => {
                  const isWide = q.type === 'textarea' || q.type === 'checkboxes';
                  return (
                    <div
                      key={q.id}
                      className={`pb-4 lg:pb-0 border-b lg:border-b-0 border-[#EFECE5] last:border-b-0 last:pb-0 min-w-0 ${
                        isWide ? 'lg:col-span-2' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <label
                          htmlFor={`brief-${q.id}`}
                          className="text-sm font-medium text-[#16181A]"
                        >
                          <span className="text-[#9A6F1D] tabular-nums mr-1.5">
                            {idx + 1}.
                          </span>
                          {q.label}
                        </label>
                        {q.id.startsWith('custom_q_') && (
                          <button
                            type="button"
                            onClick={() => onDeleteQuestion(q.id)}
                            title="Удалить дополнительный вопрос"
                            className="no-print min-w-[36px] min-h-[36px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center p-1 text-[#52575C] hover:text-[#B42318] transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>

                      {q.type === 'text' && (
                        <AutoTextarea
                          id={`brief-${q.id}`}
                          value={typeof q.value === 'string' ? q.value : ''}
                          placeholder={q.placeholder ?? 'Введите ответ...'}
                          onChange={(e) => onUpdateQuestion(q.id, e.target.value)}
                          className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-base sm:text-sm text-[#16181A] placeholder:text-[#52575C]/55 placeholder:italic placeholder:font-normal focus:outline-none focus:border-[#181A1D]"
                        />
                      )}

                      {q.type === 'number' && (
                        <input
                          id={`brief-${q.id}`}
                          type="number"
                          min={0}
                          value={typeof q.value === 'string' ? q.value : ''}
                          placeholder={q.placeholder ?? '0'}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '' || Number(val) >= 0) {
                              onUpdateQuestion(q.id, val);
                            }
                          }}
                          className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-base sm:text-sm text-[#16181A] placeholder:text-[#52575C]/55 placeholder:italic placeholder:font-normal tabular-nums focus:outline-none focus:border-[#181A1D]"
                        />
                      )}

                      {q.type === 'textarea' && (
                        <AutoTextarea
                          id={`brief-${q.id}`}
                          minRows={2}
                          value={typeof q.value === 'string' ? q.value : ''}
                          placeholder={q.placeholder ?? 'Опишите детали...'}
                          onChange={(e) => onUpdateQuestion(q.id, e.target.value)}
                          className="w-full rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-base sm:text-sm text-[#16181A] placeholder:text-[#52575C]/55 placeholder:italic placeholder:font-normal focus:outline-none focus:border-[#181A1D]"
                        />
                      )}

                      {q.type === 'select' && (
                        <select
                          id={`brief-${q.id}`}
                          value={typeof q.value === 'string' ? q.value : ''}
                          onChange={(e) => onUpdateQuestion(q.id, e.target.value)}
                          className={`w-full min-h-[42px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-base sm:text-sm focus:outline-none focus:border-[#181A1D] ${
                            q.value ? 'text-[#16181A]' : 'text-[#52575C]/75'
                          }`}
                        >
                          <option value="">Выберите вариант...</option>
                          {(q.options ?? []).map((opt) => (
                            <option key={opt} value={opt} className="text-[#16181A]">
                              {opt}
                            </option>
                          ))}
                        </select>
                      )}

                      {q.type === 'checkboxes' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {(q.options ?? []).map((opt) => {
                            const checked =
                              Array.isArray(q.value) && q.value.includes(opt);
                            return (
                              <label
                                key={opt}
                                className={`min-h-[44px] sm:min-h-0 flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'border-[#181A1D] bg-[#F6F4EF] text-[#16181A] font-medium'
                                    : 'border-[#E2DDD4] bg-[#FCFBFA] text-[#52575C] hover:border-[#D5CFC5]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleCheckboxOption(q, opt)}
                                  className="accent-[#181A1D] w-4 h-4 rounded shrink-0"
                                />
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Add custom question */}
      <form
        onSubmit={handleAddCustomQuestion}
        className="no-print bg-white border border-[#E2DDD4] rounded-[10px] p-4 flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3"
      >
        <label className="block min-w-0 w-full sm:w-auto sm:min-w-[200px]">
          <span className="block text-xs font-medium text-[#52575C] mb-1">
            Раздел диагностики
          </span>
          <select
            value={newQuestionBlock}
            onChange={(e) => setNewQuestionBlock(e.target.value as BriefBlock)}
            className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-base sm:text-xs text-[#16181A]"
          >
            {BLOCKS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </label>
        <label className="block flex-1 min-w-0 sm:min-w-[240px]">
          <span className="block text-xs font-medium text-[#52575C] mb-1">
            Добавить свой вопрос в диагностику
          </span>
          <AutoTextarea
            value={newQuestionLabel}
            onChange={(e) => setNewQuestionLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                const trimmed = newQuestionLabel.trim();
                if (!trimmed) return;
                onAddQuestion(newQuestionBlock, trimmed);
                setNewQuestionLabel('');
              }
            }}
            placeholder="Например: Есть ли сезонность нагрузки по месяцам?"
            className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-[#D5CFC5] bg-[#FCFBFA] px-3 py-2 text-base sm:text-xs text-[#16181A] placeholder:text-[#52575C]/55 placeholder:italic placeholder:font-normal focus:outline-none focus:border-[#181A1D]"
          />
        </label>
        <button
          type="submit"
          className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Добавить вопрос</span>
        </button>
      </form>
    </div>
  );
}
