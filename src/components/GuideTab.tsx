import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Coins,
  FileDown,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Layers,
  Lock,
  Presentation,
  Save,
  ShieldAlert,
  Type,
  XCircle,
} from 'lucide-react';
import { AuditTabId } from '../types/audit';

interface GuideTabProps {
  onNavigateTab: (tab: AuditTabId) => void;
}

const ROUTE_STEPS: {
  num: string;
  title: string;
  description: string;
  Icon: typeof BarChart3;
  targetTab?: AuditTabId;
  actionLabel?: string;
}[] = [
  {
    num: '1',
    title: 'Выберите отрасль и валюту вверху экрана.',
    description:
      'Выберите сферу, похожую на вашу (продажи, логистика, сервис, производство или офис). Если вашей сферы нет — выберите «Другая отрасль». Валюту (тенге, рубли или доллары) можно переключить в любой момент — все суммы пересчитаются сами.',
    Icon: Coins,
  },
  {
    num: '2',
    title: 'Посмотрите пример («01. Обзор и потери»).',
    description:
      'Чтобы быстрее освоиться, в терминал уже встроены готовые примеры из жизни. Здесь сразу видно главные цифры: сколько теряется сейчас, сколько можно сэкономить и за сколько месяцев окупятся изменения.',
    Icon: BarChart3,
    targetTab: 'overview',
    actionLabel: 'Открыть обзор',
  },
  {
    num: '3',
    title: 'Заполните анкету («02. Диагностика процесса»).',
    description:
      'Отвечайте своими словами о том, как у вас устроена работа. Полупрозрачный текст внутри полей — это просто подсказка-пример: нажмите на поле и сразу пишите свой ответ. Не знаете точную цифру — укажите примерно, позже можно поправить.',
    Icon: ClipboardList,
    targetTab: 'brief',
    actionLabel: 'Перейти к анкете',
  },
  {
    num: '4',
    title: 'Посмотрите, где теряется время («03. Карта потерь»).',
    description:
      'Сверху показан путь «как сейчас» — сколько минут уходит на каждый шаг и где работа тормозится. Снизу — «как станет» после наведения порядка. Любой шаг можно переименовать, поправить его время, добавить новый или удалить лишний.',
    Icon: GitBranch,
    targetTab: 'process',
    actionLabel: 'Открыть карту потерь',
  },
  {
    num: '5',
    title:
      'Изучите план улучшений («04. План оптимизации» и «05. Потери и экономия»).',
    description:
      'Терминал покажет, что стоит сделать в первую очередь, а в расчётах можно подвигать ползунки (например, сколько заявок приходит в месяц или сколько стоит час работы) и сразу увидеть, как меняется экономия.',
    Icon: Layers,
    targetTab: 'roi',
    actionLabel: 'Открыть расчёт экономии',
  },
  {
    num: '6',
    title:
      'Проверьте риски и скачайте отчёт («06. Риски и допущения» → «Экспорт в Office»).',
    description:
      'Перед запуском изменений проверьте, что может пойти не так и как подстраховаться. Затем нажмите кнопку выгрузки вверху экрана и скачайте готовый файл.',
    Icon: ShieldAlert,
    targetTab: 'risks',
    actionLabel: 'Перейти к рискам',
  },
];

const SCORE_LEVELS = [
  {
    range: '75–100 баллов',
    title: 'Зелёный — Можно смело улучшать и автоматизировать.',
    description:
      'Повторяющейся работы много, экономия заметная, вложения быстро вернутся.',
    Icon: CheckCircle2,
    boxClass: 'bg-[#047857]/[0.07] border-[#047857]/30',
    titleClass: 'text-[#047857]',
    badgeClass: 'bg-[#047857]/12 text-[#047857] border-[#047857]/30',
  },
  {
    range: '50–74 балла',
    title: 'Жёлтый / Охра — Сначала наведите порядок.',
    description:
      'Дорогие программы пока рано — сначала лучше упростить правила работы, сделать единые шаблоны и собрать данные в одном месте.',
    Icon: AlertTriangle,
    boxClass: 'bg-[#C89B3C]/[0.1] border-[#9A6F1D]/30',
    titleClass: 'text-[#9A6F1D]',
    badgeClass: 'bg-[#9A6F1D]/12 text-[#9A6F1D] border-[#9A6F1D]/30',
  },
  {
    range: '0–49 баллов',
    title: 'Красный — Тратиться на автоматизацию невыгодно.',
    description:
      'Объём работы пока небольшой или цена ошибки слишком высока. Дешевле и проще решить задачу обычным регламентом.',
    Icon: XCircle,
    boxClass: 'bg-[#B42318]/[0.07] border-[#B42318]/30',
    titleClass: 'text-[#B42318]',
    badgeClass: 'bg-[#B42318]/12 text-[#B42318] border-[#B42318]/30',
  },
];

const EXPORT_FILES = [
  {
    title: 'Word (.docx) — Полный отчёт.',
    description:
      'Подробный документ с ответами анкеты, схемой работы, расчётами и советами. Удобно читать, править и обсуждать на совещании.',
    Icon: FileText,
    iconColor: 'text-[#181A1D]',
  },
  {
    title: 'Excel (.xlsx) — Таблица с расчётами.',
    description:
      'Подойдёт бухгалтеру или финансисту: все формулы уже внутри, можно менять цифры и сразу видеть новый итог.',
    Icon: FileSpreadsheet,
    iconColor: 'text-[#047857]',
  },
  {
    title: 'PowerPoint (.pptx) — Короткая презентация.',
    description:
      'Несколько аккуратных слайдов с главным выводом — удобно показать директору или собственнику за 5 минут.',
    Icon: Presentation,
    iconColor: 'text-[#9A6F1D]',
  },
  {
    title: 'PDF (.pdf) — Готовый файл для отправки.',
    description:
      'Чистая версия, которая одинаково выглядит на любом телефоне и компьютере и не «поедет» при печати.',
    Icon: FileDown,
    iconColor: 'text-[#B42318]',
  },
];

const HELPFUL_TIPS = [
  {
    title: 'Размер текста:',
    text: 'если мелко или вы показываете экран на телевизоре — переключите A / A+ / A++ в верхней панели.',
    Icon: Type,
  },
  {
    title: 'Курс валют:',
    text: 'нажмите «Актуальный курс», чтобы подтянуть свежий курс или вписать свой вручную.',
    Icon: Coins,
  },
  {
    title: 'Всё сохраняется само:',
    text: 'если случайно закрыть вкладку, ваши введённые данные не пропадут — при возвращении они останутся на месте.',
    Icon: Save,
  },
  {
    title: 'Безопасность ваших данных:',
    text: 'все цифры и ответы хранятся только на вашем компьютере или телефоне. Никто со стороны не видит, что вы вводите.',
    Icon: Lock,
  },
];

export function GuideTab({ onNavigateTab }: GuideTabProps) {
  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Page Header */}
      <div className="min-w-0">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6F1D]">
          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>07. Руководство пользователя</span>
        </div>
        <h1 className="mt-1 text-lg sm:text-2xl font-semibold text-[#16181A] tracking-tight">
          Как пользоваться терминалом
        </h1>
        <p className="mt-1.5 text-xs sm:text-sm text-[#52575C] leading-relaxed max-w-4xl">
          Короткое и простое руководство — без сложных слов. Поможет за 10 минут
          понять, где ваша компания теряет время и деньги, и получить готовый план
          улучшений.
        </p>
      </div>

      {/* Card 1: Purpose */}
      <section className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 lg:p-6 space-y-3 print-break-inside-avoid">
        <h2 className="text-base font-semibold text-[#16181A]">
          <span className="text-[#9A6F1D] tabular-nums mr-1.5">01.</span>
          Для чего этот терминал и какие задачи решает
        </h2>
        <p className="text-xs sm:text-sm text-[#52575C] leading-relaxed">
          В каждой компании сотрудники тратят часы на однотипную работу:
          перепечатывают заявки из мессенджеров, сверяют накладные, ищут товары в
          таблицах, вручную собирают отчёты.
        </p>
        <div className="rounded-lg border border-[#EFECE5] bg-[#FCFBFA] p-3.5 sm:p-4 space-y-2">
          <div className="text-xs sm:text-sm text-[#16181A]">
            Этот терминал помогает{' '}
            <strong className="font-semibold">
              увидеть реальную картину в цифрах
            </strong>
            :
          </div>
          <ul className="space-y-1.5 text-xs sm:text-sm text-[#52575C] leading-relaxed list-disc pl-5">
            <li>на каких именно шагах теряется больше всего времени и денег;</li>
            <li>сколько это обходится компании каждый месяц и за год;</li>
            <li>
              что лучше сделать в первую очередь — поменять порядок работы,
              настроить простые шаблоны или подключить умного помощника;
            </li>
            <li>когда улучшения окупятся и есть ли в них вообще смысл.</li>
          </ul>
        </div>
        <p className="text-xs sm:text-sm text-[#16181A] leading-relaxed">
          В конце вы получаете{' '}
          <strong className="font-semibold">готовый отчёт</strong>, который можно
          сразу показать руководителю, бухгалтеру или коллегам.
        </p>
      </section>

      {/* Card 2: Step-by-step route */}
      <section className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 lg:p-6 space-y-4">
        <div className="border-b border-[#E5E2DC] pb-3">
          <h2 className="text-base font-semibold text-[#16181A]">
            <span className="text-[#9A6F1D] tabular-nums mr-1.5">02.</span>
            Как работать шаг за шагом (простой маршрут)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {ROUTE_STEPS.map(
            ({ num, title, description, Icon, targetTab, actionLabel }) => (
              <div
                key={num}
                className="rounded-lg border border-[#E2DDD4] bg-[#FCFBFA] p-4 flex flex-col justify-between gap-3 print-break-inside-avoid"
              >
                <div className="space-y-2">
                  <div className="flex items-start gap-2.5">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#181A1D] text-[#C89B3C] text-xs font-semibold tabular-nums shrink-0 mt-0.5">
                      {num}
                    </span>
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <Icon
                        className="w-4 h-4 text-[#9A6F1D] shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-[#16181A] leading-snug">
                        {title}
                      </h3>
                    </div>
                  </div>
                  <p className="text-xs sm:text-[13px] text-[#52575C] leading-relaxed pl-8">
                    {description}
                  </p>
                </div>

                {targetTab && actionLabel && (
                  <div className="no-print pl-8 pt-1">
                    <button
                      type="button"
                      onClick={() => onNavigateTab(targetTab)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A6F1D] hover:text-[#7C5814] hover:underline transition-colors"
                    >
                      <span>{actionLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </section>

      {/* Card 3: Color ratings */}
      <section className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 lg:p-6 space-y-4 print-break-inside-avoid">
        <div className="border-b border-[#E5E2DC] pb-3">
          <h2 className="text-base font-semibold text-[#16181A]">
            <span className="text-[#9A6F1D] tabular-nums mr-1.5">03.</span>
            Что означают цвета оценки
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
          {SCORE_LEVELS.map(
            ({
              range,
              title,
              description,
              Icon,
              boxClass,
              titleClass,
              badgeClass,
            }) => (
              <div
                key={range}
                className={`rounded-lg border p-4 space-y-2 ${boxClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${badgeClass}`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{range}</span>
                  </span>
                </div>
                <h3 className={`text-sm font-semibold leading-snug ${titleClass}`}>
                  {title}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#16181A]/85 leading-relaxed">
                  {description}
                </p>
              </div>
            )
          )}
        </div>
      </section>

      {/* Card 4: Which file to download (2x2) */}
      <section className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 lg:p-6 space-y-4 print-break-inside-avoid">
        <div className="border-b border-[#E5E2DC] pb-3">
          <h2 className="text-base font-semibold text-[#16181A]">
            <span className="text-[#9A6F1D] tabular-nums mr-1.5">04.</span>
            Какой файл скачать и кому его показать
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {EXPORT_FILES.map(({ title, description, Icon, iconColor }) => (
            <div
              key={title}
              className="rounded-lg border border-[#E2DDD4] bg-[#FCFBFA] p-4 space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <Icon
                  className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`}
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-[#16181A] leading-snug">
                  {title}
                </h3>
              </div>
              <p className="text-xs sm:text-[13px] text-[#52575C] leading-relaxed pl-6">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Card 5: Tips & Data Safety */}
      <section className="bg-white border border-[#E2DDD4] rounded-[10px] p-4 sm:p-5 lg:p-6 space-y-4 print-break-inside-avoid">
        <div className="border-b border-[#E5E2DC] pb-3">
          <h2 className="text-base font-semibold text-[#16181A]">
            <span className="text-[#9A6F1D] tabular-nums mr-1.5">05.</span>
            Удобные мелочи и безопасность
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {HELPFUL_TIPS.map(({ title, text, Icon }) => (
            <div
              key={title}
              className="rounded-lg border border-[#EFECE5] bg-[#FCFBFA] p-3.5 flex items-start gap-2.5"
            >
              <Icon
                className="w-4 h-4 text-[#9A6F1D] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="text-xs sm:text-[13px] text-[#52575C] leading-relaxed">
                <strong className="font-semibold text-[#16181A]">{title}</strong>{' '}
                {text}
              </div>
            </div>
          ))}
        </div>

        <div className="no-print pt-1 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateTab('brief')}
            className="w-full sm:w-auto min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#181A1D] text-white rounded-lg hover:bg-[#2B2F35] transition-colors whitespace-nowrap"
          >
            <span>Перейти к диагностике</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#C89B3C]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('overview')}
            className="w-full sm:w-auto min-h-[42px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-white border border-[#D5CFC5] text-[#16181A] rounded-lg hover:bg-[#F6F4EF] transition-colors whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5 text-[#9A6F1D]" />
            <span>Посмотреть пример расчёта</span>
          </button>
        </div>
      </section>
    </div>
  );
}
