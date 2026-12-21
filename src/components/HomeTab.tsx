import {
  Calculator,
  ClipboardList,
  FileText,
  GitBranch,
  Plus,
  ShieldCheck,
} from 'lucide-react';

interface HomeTabProps {
  onStartNewAudit: () => void;
  onOpenDemoCase: () => void;
}

const FEATURES = [
  {
    num: '01.',
    title: 'Диагностика рутины по отраслям',
    description:
      'Выберите отрасль компании (продажи, логистика, сервис, производство/HSE, бэк-офис или свой процесс) — анкета, шаги и расчёты потерь подстроятся автоматически.',
    Icon: ClipboardList,
  },
  {
    num: '02.',
    title: 'Расчёт потерь и потенциала экономии',
    description:
      'Честный индекс готовности к автоматизации (0–100): терминал покажет текущие потери в часах и деньгах, окупаемость улучшений и где ИИ не нужен.',
    Icon: Calculator,
  },
  {
    num: '03.',
    title: 'Карта потерь As-Is → To-Be и план действий',
    description:
      'Цепочка шагов с расчётом потерь на каждом этапе и рекомендации по трём уровням: регламент, простая автоматизация и точечный ИИ-помощник.',
    Icon: GitBranch,
  },
  {
    num: '04.',
    title: 'Выгрузка отчёта в Office и PDF',
    description:
      'В один клик формируется аналитический отчёт для руководства: Word (.docx), Excel (.xlsx с живыми формулами), PowerPoint (.pptx) и PDF.',
    Icon: FileText,
  },
];

export function HomeTab({ onStartNewAudit, onOpenDemoCase }: HomeTabProps) {
  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Hero Card */}
      <section className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-6 lg:p-7">
        <div className="text-xs font-medium text-[#9A6F1D]">
          IBS Process Audit · Аудит потерь и оптимизация процессов
        </div>

        <h1 className="mt-2 text-xl sm:text-2xl lg:text-[28px] font-semibold text-[#16181A] tracking-tight leading-tight max-w-3xl [text-wrap:balance]">
          Где компания теряет время и деньги — и как это оптимизировать
        </h1>

        <p className="mt-2.5 text-sm text-[#52575C] leading-relaxed max-w-4xl">
          IBS Process Audit помогает разобрать рутинные процессы внутри компании,
          посчитать реальные потери в часах и деньгах и сформировать готовый
          аналитический отчёт с рекомендациями по оптимизации.
        </p>

        <div className="mt-5 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={onStartNewAudit}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-[13px] font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Начать диагностику</span>
          </button>

          <button
            type="button"
            onClick={onOpenDemoCase}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-[13px] font-medium bg-white border border-[#D5CFC5] text-[#16181A] rounded-lg hover:bg-[#F6F4EF] transition-colors whitespace-nowrap"
          >
            <span>Открыть демо-отчёт</span>
          </button>
        </div>
      </section>

      {/* 2x2 Feature Cards Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
        {FEATURES.map(({ num, title, description, Icon }) => (
          <div
            key={num}
            className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 space-y-2"
          >
            <div className="flex items-center gap-2">
              <Icon className="w-4 h-4 text-[#9A6F1D] shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#16181A]">
                <span className="text-[#9A6F1D] tabular-nums mr-1.5">{num}</span>
                {title}
              </h2>
            </div>
            <p className="text-xs sm:text-[13px] text-[#52575C] leading-relaxed">
              {description}
            </p>
          </div>
        ))}
      </section>

      {/* Quick Start 3 Steps */}
      <section className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#16181A]">
          Быстрый старт: как провести аудит процесса за 3 шага
        </h2>

        <ol className="space-y-3 text-xs sm:text-[13px] text-[#52575C] leading-relaxed">
          <li className="flex items-baseline gap-2.5">
            <span className="font-semibold text-[#16181A] tabular-nums shrink-0">
              1.
            </span>
            <span>
              <strong className="text-[#16181A] font-semibold">
                Выберите отрасль.
              </strong>{' '}
              В верхней панели выберите профиль процесса вашей компании или откройте
              готовый отраслевой разбор для примера.
            </span>
          </li>
          <li className="flex items-baseline gap-2.5">
            <span className="font-semibold text-[#16181A] tabular-nums shrink-0">
              2.
            </span>
            <span>
              <strong className="text-[#16181A] font-semibold">
                Введите данные о рутинных процессах.
              </strong>{' '}
              Заполните анкету диагностики, уточните время шагов, объём операций и
              стоимость часа — потери и потенциал экономии пересчитаются мгновенно.
            </span>
          </li>
          <li className="flex items-baseline gap-2.5">
            <span className="font-semibold text-[#16181A] tabular-nums shrink-0">
              3.
            </span>
            <span>
              <strong className="text-[#16181A] font-semibold">
                Получите аналитический отчёт.
              </strong>{' '}
              Изучите пошаговый план оптимизации и матрицу рисков, затем выгрузите
              готовый отчёт в Word, Excel, PowerPoint или PDF.
            </span>
          </li>
        </ol>

        <div className="rounded-lg border border-[#E2DDD4] bg-[#FCFBFA] px-4 py-3 flex items-start gap-2.5 text-xs text-[#52575C] leading-relaxed">
          <ShieldCheck
            className="w-4 h-4 text-[#9A6F1D] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <strong className="text-[#16181A] font-semibold">
              Конфиденциальность и Local-First безопасность:
            </strong>{' '}
            все данные о процессах, зарплатах и показателях компании хранятся и
            обрабатываются локально в вашем браузере, не передаются на сторонние
            серверы и не уходят в общий доступ.
          </div>
        </div>
      </section>

      {/* Bottom Compact CTA Strip */}
      <section className="no-print bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div>
          <div className="text-sm font-semibold text-[#16181A]">
            Готовы найти, где компания теряет время и деньги на рутине?
          </div>
          <div className="text-xs text-[#52575C] mt-0.5">
            Перейдите к диагностике своего процесса или откройте готовый отраслевой
            демо-отчёт.
          </div>
        </div>
        <button
          type="button"
          onClick={onStartNewAudit}
          className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs sm:text-[13px] font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Начать диагностику</span>
        </button>
      </section>
    </div>
  );
}
