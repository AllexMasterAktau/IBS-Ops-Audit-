export type CurrencyCode = 'KZT' | 'RUB' | 'USD';

export type FontScaleStep = -3 | -2 | -1 | 0 | 1 | 2 | 3;
export type FontScaleLevel = FontScaleStep;

export type AuditTabId =
  | 'home'
  | 'overview'
  | 'brief'
  | 'process'
  | 'passport'
  | 'roi'
  | 'risks'
  | 'guide';

export type IndustryKey =
  | 'b2b_sales'
  | 'logistics_ved'
  | 'service_support'
  | 'production_hse'
  | 'backoffice_hr'
  | 'anti_case_micro'
  | 'custom';

export type BriefBlock =
  | 'Контекст и объём'
  | 'Текущий процесс и боли'
  | 'Данные и ИТ-ландшафт'
  | 'Безопасность и ограничения';

export type BriefFieldType = 'text' | 'textarea' | 'select' | 'checkboxes' | 'number';

export interface BriefQuestion {
  id: string;
  block: BriefBlock;
  label: string;
  hint?: string;
  type: BriefFieldType;
  options?: string[];
  placeholder?: string;
  demoValue?: string | string[];
  value: string | string[];
}

export type StepTag = 'bottleneck' | 'ai_point' | 'human_control' | 'standard';

export interface ProcessStep {
  id: string;
  phase: 'as_is' | 'to_be';
  order: number;
  title: string;
  role: string;
  minutes: number;
  manualSharePct: number;
  tag: StepTag;
  note: string;
}

export interface IntegrationItem {
  id: string;
  name: string;
  systemType: string;
  ready: boolean;
  notes: string;
}

export interface SuccessCriterion {
  id: string;
  metric: string;
  target: string;
  verificationMethod: string;
}

export type OptimizationTierType = 'org_rules' | 'simple_auto' | 'targeted_ai';

export interface OptimizationRecommendation {
  id: string;
  tier: OptimizationTierType;
  tierLabel: string;
  recommended: boolean;
  title: string;
  goal: string;
  scope: string;
  owner: string;
  timeline: string;
  expectedEffect: string;
}

export interface AgentPassport {
  pilotName: string;
  goal: string;
  optimizationTiers?: OptimizationRecommendation[];
  inScope: string[];
  outOfScope: string[];
  inputFormats: string[];
  integrations: IntegrationItem[];
  outputFormat: string;
  humanInTheLoop: string;
  successCriteria: SuccessCriterion[];
}

export interface RoiInputs {
  volumePerMonth: number;
  minutesPerOperation: number;
  hourlyRateKzt: number;
  automationSharePct: number;
  pilotBudgetKzt: number;
  monthlySupportCostKzt: number;
}

export interface ReadinessScores {
  volume: number; // 0..5 (weight 25%)
  unstructuredData: number; // 0..5 (weight 20%)
  dataReadiness: number; // 0..5 (weight 20%)
  integrations: number; // 0..5 (weight 15%)
  security: number; // 0..5 (weight 20%)
}

export type RiskCategory =
  | 'Операционные потери'
  | 'Риски изменений'
  | 'Данные'
  | 'Галлюцинации'
  | 'Интеграция'
  | 'Персонал'
  | 'Комплаенс';

export interface RiskItem {
  id: string;
  title: string;
  category: RiskCategory;
  probability: number; // 1..5
  severity: number; // 1..5
  mitigation: string;
  owner: string;
}

export interface AssumptionItem {
  id: string;
  label: string;
  value: string;
  comment: string;
}

export interface ExecutiveDecision {
  recommendation: string;
  nextStep: string;
  owner: string;
  deadline: string;
  expectedEffect: string;
}

export interface AuditCaseState {
  caseId: string;
  industryKey: IndustryKey;
  customIndustryName: string;
  caseTitle: string;
  clientCompany: string;
  auditDate: string;
  briefQuestions: BriefQuestion[];
  processSteps: ProcessStep[];
  passport: AgentPassport;
  roiInputs: RoiInputs;
  readinessScores: ReadinessScores;
  risks: RiskItem[];
  assumptions: AssumptionItem[];
  executiveDecision: ExecutiveDecision;
}

export type QualificationStatus = 'green' | 'ochre' | 'red';

export interface ScenarioMetrics {
  label: string;
  automationPct: number;
  savedHoursPerMonth: number;
  netEffectPerMonthKzt: number;
  paybackMonths: number | null;
  roi12MonthsPct: number | null;
}

export interface MonthlyProjectionPoint {
  month: number;
  cumulativeNetKzt: number;
  cumulativeGrossKzt: number;
  budgetLineKzt: number;
}

export interface ComputedMetrics {
  currentHoursPerMonth: number;
  currentCostPerMonthKzt: number;
  savedHoursPerMonth: number;
  grossSavingsPerMonthKzt: number;
  netEffectPerMonthKzt: number;
  annualNetEffectKzt: number;
  paybackMonths: number | null;
  roi12MonthsPct: number | null;
  readinessIndex: number;
  status: QualificationStatus;
  statusLabel: string;
  totalAsIsMinutes: number;
  totalToBeMinutes: number;
  processDerivedAutomationPct: number;
  briefCompletionPct: number;
  briefFilledCount: number;
  briefTotalCount: number;
  scenarios: {
    pessimistic: ScenarioMetrics;
    base: ScenarioMetrics;
    optimistic: ScenarioMetrics;
  };
  monthlySeries: MonthlyProjectionPoint[];
}

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  label: string;
  /** How many units of currency per 1 KZT */
  rateFromKzt: number;
  decimals: number;
}

export type ExchangeRateStatus = 'synced' | 'cached' | 'manual';

export interface ExchangeRateOfficialBaseline {
  usdToKzt: number;
  usdToRub: number;
  rubToKzt: number;
  updatedAt: string;
  cbrSourceLabel: string;
  nbkSourceLabel: string;
}

export interface ExchangeRateState {
  usdToKzt: number;
  usdToRub: number;
  rubToKzt: number;
  status: ExchangeRateStatus;
  updatedAt: string;
  cbrSourceLabel: string;
  nbkSourceLabel: string;
  officialBaseline: ExchangeRateOfficialBaseline;
}
